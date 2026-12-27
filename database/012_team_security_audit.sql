-- 012_team_security_audit.sql
-- Record team membership and invitation lifecycle changes in each tenant's audit history.
-- Apply after 003, 006_team_invitations_and_membership.sql and 010_automated_audit_retention.sql.

begin;

create or replace function classpilot.append_team_audit_event(
  target_organization uuid,
  event_action text,
  event_entity text,
  event_record_id text,
  event_summary text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_payload jsonb;
  events jsonb;
  actor_email text;
  actor_role text;
  event_record jsonb;
begin
  select email::text into actor_email
  from auth.users
  where id = (select auth.uid());

  select role into actor_role
  from classpilot.organization_memberships
  where organization_id = target_organization
    and user_id = (select auth.uid());

  event_record := jsonb_build_object(
    'id', gen_random_uuid()::text,
    'actor', coalesce(actor_email, 'System'),
    'role', coalesce(actor_role, 'system'),
    'action', event_action,
    'entity', event_entity,
    'recordId', event_record_id,
    'summary', event_summary,
    'created', now()
  );

  update classpilot.organization_workspaces
  set payload = jsonb_set(
    payload,
    '{auditEvents}',
    (
      select coalesce(jsonb_agg(item order by ordinal desc), '[]'::jsonb)
      from (
        select value as item, ordinal
        from jsonb_array_elements(
          (case when jsonb_typeof(payload->'auditEvents') = 'array'
            then payload->'auditEvents' else '[]'::jsonb end) || jsonb_build_array(event_record)
        ) with ordinality as audit(value, ordinal)
        order by ordinal desc
        limit 2000
      ) as recent_events
    ),
    true
  ),
  updated_at = now()
  where organization_id = target_organization;
end;
$$;

create or replace function classpilot.audit_team_membership_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  organization_id uuid;
  member_id uuid;
  old_role text;
  new_role text;
  action_name text;
  summary_text text;
begin
  if tg_op = 'DELETE' then
    organization_id := old.organization_id;
    member_id := old.user_id;
    old_role := old.role;
    action_name := 'team.member_removed';
    summary_text := format('Removed a team member with the %s role.', old_role);
  elsif tg_op = 'INSERT' then
    organization_id := new.organization_id;
    member_id := new.user_id;
    new_role := new.role;
    action_name := 'team.member_added';
    summary_text := format('Added a team member with the %s role.', new_role);
  else
    organization_id := new.organization_id;
    member_id := new.user_id;
    old_role := old.role;
    new_role := new.role;
    if old_role is not distinct from new_role then
      return new;
    end if;
    action_name := 'team.role_changed';
    summary_text := format('Changed a team member role from %s to %s.', old_role, new_role);
  end if;

  perform classpilot.append_team_audit_event(
    organization_id, action_name, 'team-member', member_id::text, summary_text
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists classpilot_audit_member_insert on classpilot.organization_memberships;
create trigger classpilot_audit_member_insert
after insert on classpilot.organization_memberships
for each row execute function classpilot.audit_team_membership_change();

drop trigger if exists classpilot_audit_member_role on classpilot.organization_memberships;
create trigger classpilot_audit_member_role
after update of role on classpilot.organization_memberships
for each row execute function classpilot.audit_team_membership_change();

drop trigger if exists classpilot_audit_member_delete on classpilot.organization_memberships;
create trigger classpilot_audit_member_delete
after delete on classpilot.organization_memberships
for each row execute function classpilot.audit_team_membership_change();

create or replace function classpilot.audit_team_invitation_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
  summary_text text;
begin
  if tg_op = 'INSERT' then
    action_name := 'team.invitation_created';
    summary_text := format('Created a %s invitation for %s.', new.role, new.email);
  elsif new.revoked_at is distinct from old.revoked_at and new.revoked_at is not null then
    action_name := 'team.invitation_revoked';
    summary_text := format('Revoked the invitation for %s.', new.email);
  elsif new.accepted_at is distinct from old.accepted_at and new.accepted_at is not null then
    action_name := 'team.invitation_accepted';
    summary_text := format('Invitation accepted for %s.', new.email);
  else
    return new;
  end if;

  perform classpilot.append_team_audit_event(
    new.organization_id, action_name, 'team-invitation', new.id::text, summary_text
  );
  return new;
end;
$$;

drop trigger if exists classpilot_audit_invitation_insert on classpilot.organization_invitations;
create trigger classpilot_audit_invitation_insert
after insert on classpilot.organization_invitations
for each row execute function classpilot.audit_team_invitation_change();

drop trigger if exists classpilot_audit_invitation_update on classpilot.organization_invitations;
create trigger classpilot_audit_invitation_update
after update of revoked_at, accepted_at on classpilot.organization_invitations
for each row execute function classpilot.audit_team_invitation_change();

revoke all on function classpilot.append_team_audit_event(uuid,text,text,text,text) from public, anon, authenticated;
revoke all on function classpilot.audit_team_membership_change() from public, anon, authenticated;
revoke all on function classpilot.audit_team_invitation_change() from public, anon, authenticated;

commit;
