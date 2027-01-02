-- 014_team_role_writes_and_billing_access.sql
-- Let agents and managers complete the saves the application performs for them,
-- and give server-side billing a way to list institutes without exposing the
-- classpilot schema to PostgREST.
-- Apply after 005, 009, 011 and 013.

begin;

create or replace function public.classpilot_update_workspace(
  target_organization uuid,
  expected_updated_at timestamptz,
  new_payload jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
  caller_email text;
  current_payload jsonb;
  current_updated_at timestamptz;
  old_events jsonb;
  new_events jsonb;
  added_count bigint;
  removed_count bigint;
  agent_mutable_keys text[] := array[
    'leads', 'tasks', 'conversations', 'messages', 'activities',
    'auditEvents', 'whatsappMessageStatuses'
  ];
  manager_mutable_keys text[] := array[
    'leads', 'tasks', 'conversations', 'messages', 'activities',
    'auditEvents', 'whatsappMessageStatuses',
    'programs', 'knowledge', 'knowledgeSources', 'rules'
  ];
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if jsonb_typeof(new_payload) is distinct from 'object' then
    raise exception 'Workspace payload must be a JSON object' using errcode = '22023';
  end if;

  -- SECURITY DEFINER bypasses table RLS, so membership and role are checked
  -- explicitly here before any data is read or changed.
  select membership.role
    into caller_role
  from classpilot.organization_memberships as membership
  where membership.organization_id = target_organization
    and membership.user_id = (select auth.uid())
  for share;

  if caller_role is null then
    raise exception 'Institute membership required' using errcode = '42501';
  end if;

  select workspace.payload, workspace.updated_at
    into current_payload, current_updated_at
  from classpilot.organization_workspaces as workspace
  where workspace.organization_id = target_organization
  for update;

  if not found then
    return false;
  end if;

  if current_updated_at is distinct from expected_updated_at then
    return false;
  end if;

  if caller_role = 'agent' then
    if (new_payload - agent_mutable_keys) is distinct from (current_payload - agent_mutable_keys) then
      raise exception 'Agent role cannot change institute settings, programmes, FAQs, team, or automation settings'
        using errcode = '42501';
    end if;
  elsif caller_role = 'manager' then
    if (new_payload - manager_mutable_keys) is distinct from (current_payload - manager_mutable_keys) then
      raise exception 'Manager role cannot change institute settings, team, or WhatsApp integration settings'
        using errcode = '42501';
    end if;
  elsif caller_role not in ('owner', 'admin') then
    raise exception 'Unsupported institute role' using errcode = '42501';
  end if;

  if caller_role in ('agent', 'manager') then
    -- Audit history is append-only for these roles.
    old_events := coalesce(current_payload -> 'auditEvents', '[]'::jsonb);
    new_events := coalesce(new_payload -> 'auditEvents', '[]'::jsonb);
    if jsonb_typeof(new_events) <> 'array' then
      raise exception 'Audit history must be a list' using errcode = '42501';
    end if;

    if new_events is distinct from old_events then
      select lower(account.email) into caller_email
      from auth.users as account where account.id = (select auth.uid());

      select count(*) into added_count from (
        select value from jsonb_array_elements(new_events)
        except all
        select value from jsonb_array_elements(old_events)
      ) as added;

      select count(*) into removed_count from (
        select value from jsonb_array_elements(old_events)
        except all
        select value from jsonb_array_elements(new_events)
      ) as removed;

      -- The application keeps at most 5000 events, dropping the oldest.
      if removed_count > 0
        and (jsonb_array_length(new_events) < 5000 or removed_count > added_count) then
        raise exception 'Audit history cannot be changed or removed' using errcode = '42501';
      end if;

      if exists (
        select 1 from (
          select value from jsonb_array_elements(new_events)
          except all
          select value from jsonb_array_elements(old_events)
        ) as added
        where added.value ->> 'role' is distinct from caller_role
          or lower(added.value ->> 'actor') is distinct from coalesce(caller_email, 'workspace member')
      ) then
        raise exception 'Audit events must describe the signed-in member' using errcode = '42501';
      end if;
    end if;

    -- Delivery statuses are written by the webhook. Members may only clear them.
    if jsonb_typeof(coalesce(new_payload -> 'whatsappMessageStatuses', '[]'::jsonb)) <> 'array'
      or exists (
        select value from jsonb_array_elements(coalesce(new_payload -> 'whatsappMessageStatuses', '[]'::jsonb))
        except all
        select value from jsonb_array_elements(coalesce(current_payload -> 'whatsappMessageStatuses', '[]'::jsonb))
      ) then
      raise exception 'WhatsApp delivery statuses cannot be added or edited' using errcode = '42501';
    end if;
  end if;

  update classpilot.organization_workspaces
  set payload = new_payload, updated_at = now()
  where organization_id = target_organization;

  return found;
end;
$$;

revoke all on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) from public, anon;
grant execute on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) to authenticated;

-- Every institute member may manage reminders. The functions run as their owner
-- so agents do not need direct write access to the queue table.
create or replace function public.classpilot_schedule_follow_up(target_organization uuid,target_task_id text,target_due_at timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
 if not classpilot.has_organization_role(target_organization,array['owner','admin','manager','agent']) then raise exception 'Institute membership required' using errcode='42501'; end if;
 if target_task_id is null or char_length(target_task_id) not between 1 and 128 or target_due_at is null or target_due_at < now()-interval '1 day' or target_due_at > now()+interval '2 years' then raise exception 'Invalid follow-up schedule' using errcode='22023'; end if;
 insert into classpilot.follow_up_jobs(organization_id,task_id,due_at,run_at,status,attempts,locked_at,last_error)
 values(target_organization,target_task_id,target_due_at,target_due_at,'pending',0,null,null)
 on conflict(organization_id,task_id) do update
 set due_at=excluded.due_at,run_at=excluded.run_at,status='pending',attempts=0,locked_at=null,last_error=null,updated_at=now();
 return true;
end; $$;

create or replace function public.classpilot_cancel_follow_up(target_organization uuid,target_task_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
 if not classpilot.has_organization_role(target_organization,array['owner','admin','manager','agent']) then raise exception 'Institute membership required' using errcode='42501'; end if;
 update classpilot.follow_up_jobs set status='cancelled',locked_at=null,updated_at=now()
 where organization_id=target_organization and task_id=target_task_id and status<>'completed';
 return true;
end; $$;

revoke all on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) from public,anon;
revoke all on function public.classpilot_cancel_follow_up(uuid,text) from public,anon;
grant execute on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) to authenticated;
grant execute on function public.classpilot_cancel_follow_up(uuid,text) to authenticated;

create or replace function public.kursoflow_list_organizations()
returns table(id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select organization.id, organization.name
  from classpilot.organizations as organization
  order by organization.created_at desc;
$$;

revoke all on function public.kursoflow_list_organizations() from public, anon, authenticated;
grant execute on function public.kursoflow_list_organizations() to service_role;

commit;

notify pgrst, 'reload schema';
