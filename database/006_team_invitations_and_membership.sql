-- 006_team_invitations_and_membership.sql
-- Secure invitations, member administration and multi-institute membership.
begin;

create table if not exists classpilot.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','manager','agent')),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz
);
create unique index if not exists organization_invites_pending_email_idx
  on classpilot.organization_invitations(organization_id, lower(email))
  where accepted_at is null and revoked_at is null;
create index if not exists organization_invites_email_idx
  on classpilot.organization_invitations(lower(email), expires_at);

alter table classpilot.organization_invitations enable row level security;
alter table classpilot.organization_invitations force row level security;
revoke all on classpilot.organization_invitations from public, anon, authenticated;

create or replace function public.classpilot_create_invitation(target_organization uuid, invite_email text, invite_role text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid; clean_email text := lower(btrim(invite_email));
begin
  if (select auth.uid()) is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not classpilot.has_organization_role(target_organization,array['owner','admin']) then
    raise exception 'Only institute owners and admins can invite staff' using errcode='42501';
  end if;
  if clean_email is null or length(clean_email)>254 or clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address' using errcode='22023';
  end if;
  if invite_role not in ('admin','manager','agent') then raise exception 'Invalid invitation role' using errcode='22023'; end if;
  if invite_role='admin' and not classpilot.has_organization_role(target_organization,array['owner']) then
    raise exception 'Only the institute owner can invite administrators' using errcode='42501';
  end if;
  if exists(select 1 from classpilot.organization_memberships m join auth.users u on u.id=m.user_id
    where m.organization_id=target_organization and lower(u.email)=clean_email) then
    raise exception 'This person is already a member' using errcode='23505';
  end if;
  update classpilot.organization_invitations set revoked_at=now()
    where organization_id=target_organization and lower(email)=clean_email
      and accepted_at is null and revoked_at is null;
  insert into classpilot.organization_invitations(organization_id,email,role,invited_by)
    values(target_organization,clean_email,invite_role,(select auth.uid())) returning id into new_id;
  return new_id;
end;
$$;

-- Supabase Auth creates the invited user before the email link is redeemed.
-- Grant membership only after Auth confirms the invited email address.
create or replace function classpilot.accept_pending_organization_invitation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare invitation record;
begin
  if new.email_confirmed_at is null or old.email_confirmed_at is not null then return new; end if;
  for invitation in
    select * from classpilot.organization_invitations
     where lower(email)=lower(new.email) and accepted_at is null and revoked_at is null
       and expires_at>now()
     order by created_at asc
     for update
  loop
    insert into classpilot.organization_memberships(organization_id,user_id,role)
      values(invitation.organization_id,new.id,invitation.role)
      on conflict(organization_id,user_id) do nothing;
    update classpilot.organization_invitations set accepted_at=now() where id=invitation.id;
  end loop;
  return new;
end;
$$;
drop trigger if exists classpilot_accept_org_invite on auth.users;
create trigger classpilot_accept_org_invite after update of email_confirmed_at on auth.users
for each row execute function classpilot.accept_pending_organization_invitation();

create or replace function public.classpilot_team_directory(target_organization uuid)
returns table(user_id uuid, email text, display_name text, role text, joined_at timestamptz,
 invitation_id uuid, invitation_email text, invitation_role text, invitation_expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not classpilot.is_organization_member(target_organization) then
    raise exception 'Institute membership required' using errcode='42501';
  end if;
  return query
    select m.user_id, u.email::text, coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),split_part(u.email,'@',1))::text,
      m.role, m.created_at, null::uuid, null::text, null::text, null::timestamptz
    from classpilot.organization_memberships m join auth.users u on u.id=m.user_id
    where m.organization_id=target_organization
    union all
    select null::uuid, null::text, null::text, null::text, null::timestamptz,
      i.id, i.email, i.role, i.expires_at
    from classpilot.organization_invitations i
    where i.organization_id=target_organization and i.accepted_at is null and i.revoked_at is null and i.expires_at>now()
    order by joined_at nulls last, invitation_expires_at nulls last;
end;
$$;

create or replace function public.classpilot_change_member_role(target_organization uuid, target_user uuid, new_role text)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor_role text; target_role text;
begin
  select role into actor_role from classpilot.organization_memberships
   where organization_id=target_organization and user_id=(select auth.uid());
  if actor_role is null or actor_role not in ('owner','admin') then raise exception 'Owner or admin role required' using errcode='42501'; end if;
  if new_role not in ('admin','manager','agent') then raise exception 'Invalid role' using errcode='22023'; end if;
  select role into target_role from classpilot.organization_memberships
   where organization_id=target_organization and user_id=target_user for update;
  if target_role is null then raise exception 'Member not found'; end if;
  if target_role='owner' then raise exception 'The institute owner role cannot be changed'; end if;
  if actor_role='admin' and (target_role='admin' or new_role='admin') then raise exception 'Only the owner can change administrator roles' using errcode='42501'; end if;
  update classpilot.organization_memberships set role=new_role
   where organization_id=target_organization and user_id=target_user;
end;
$$;

create or replace function public.classpilot_remove_member(target_organization uuid, target_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor_role text; target_role text;
begin
  select role into actor_role from classpilot.organization_memberships
   where organization_id=target_organization and user_id=(select auth.uid());
  if actor_role is null or actor_role not in ('owner','admin') then raise exception 'Owner or admin role required' using errcode='42501'; end if;
  if target_user=(select auth.uid()) then raise exception 'You cannot remove yourself'; end if;
  select role into target_role from classpilot.organization_memberships
   where organization_id=target_organization and user_id=target_user for update;
  if target_role is null then raise exception 'Member not found'; end if;
  if target_role='owner' then raise exception 'The institute owner cannot be removed'; end if;
  if actor_role='admin' and target_role='admin' then raise exception 'Only the owner can remove an administrator' using errcode='42501'; end if;
  delete from classpilot.organization_memberships where organization_id=target_organization and user_id=target_user;
end;
$$;

create or replace function public.classpilot_revoke_invitation(target_organization uuid, target_invitation uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor_role text;
begin
  select role into actor_role from classpilot.organization_memberships
   where organization_id=target_organization and user_id=(select auth.uid());
  if actor_role is null or actor_role not in ('owner','admin') then raise exception 'Owner or admin role required' using errcode='42501'; end if;
  update classpilot.organization_invitations set revoked_at=now()
   where id=target_invitation and organization_id=target_organization and accepted_at is null and revoked_at is null;
  if not found then raise exception 'Invitation not found or already used'; end if;
end;
$$;

revoke all on function public.classpilot_create_invitation(uuid,text,text) from public,anon;
revoke all on function public.classpilot_team_directory(uuid) from public,anon;
revoke all on function public.classpilot_change_member_role(uuid,uuid,text) from public,anon;
revoke all on function public.classpilot_remove_member(uuid,uuid) from public,anon;
revoke all on function public.classpilot_revoke_invitation(uuid,uuid) from public,anon;
grant execute on function public.classpilot_create_invitation(uuid,text,text) to authenticated;
grant execute on function public.classpilot_team_directory(uuid) to authenticated;
grant execute on function public.classpilot_change_member_role(uuid,uuid,text) to authenticated;
grant execute on function public.classpilot_remove_member(uuid,uuid) to authenticated;
grant execute on function public.classpilot_revoke_invitation(uuid,uuid) to authenticated;
commit;
