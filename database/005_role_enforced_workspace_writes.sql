-- 005_role_enforced_workspace_writes.sql
-- Enforce workspace write permissions in the database, not only in the UI.
-- Apply after 003_tenant_isolation.sql and 004_tenant_runtime_rpc.sql.

begin;

-- Authenticated users must use the checked RPC for workspace mutations.
-- Reads remain available through the RLS-protected current-workspace RPC.
revoke insert, update, delete on classpilot.organization_workspaces from public, anon, authenticated;
grant select on classpilot.organization_workspaces to authenticated;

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
  current_payload jsonb;
  current_updated_at timestamptz;
  agent_mutable_keys text[] := array[
    'leads', 'tasks', 'conversations', 'messages', 'activities'
  ];
  manager_mutable_keys text[] := array[
    'leads', 'tasks', 'conversations', 'messages', 'activities',
    'programs', 'knowledge', 'rules'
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

  update classpilot.organization_workspaces
  set payload = new_payload, updated_at = now()
  where organization_id = target_organization;

  return found;
end;
$$;

revoke all on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) from public, anon;
grant execute on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) to authenticated;

commit;
