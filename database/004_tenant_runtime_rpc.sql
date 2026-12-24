-- 004_tenant_runtime_rpc.sql
-- Public-schema wrappers keep the internal classpilot schema private from PostgREST.
-- User-facing RPCs run as invoker and retain RLS. Webhook admin RPCs are service-role only.

begin;

create or replace function public.classpilot_my_organizations()
returns table(organization_id uuid, organization_name text, role text)
language sql stable security invoker set search_path = ''
as $$
  select organization.id, organization.name, membership.role
  from classpilot.organization_memberships as membership
  join classpilot.organizations as organization on organization.id = membership.organization_id
  where membership.user_id = (select auth.uid())
  order by membership.created_at asc;
$$;

create or replace function public.classpilot_current_workspace(target_organization uuid)
returns table(organization_id uuid, payload jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select workspace.organization_id, workspace.payload, workspace.updated_at
  from classpilot.organization_workspaces as workspace
  join classpilot.organization_memberships as membership
    on membership.organization_id = workspace.organization_id
  where membership.user_id = (select auth.uid())
    and workspace.organization_id = target_organization;
$$;

create or replace function public.classpilot_update_workspace(
  target_organization uuid, expected_updated_at timestamptz, new_payload jsonb
)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
begin
  if jsonb_typeof(new_payload) <> 'object' then
    raise exception 'Workspace payload must be a JSON object' using errcode = '22023';
  end if;
  update classpilot.organization_workspaces
  set payload = new_payload, updated_at = now()
  where organization_id = target_organization
    and updated_at = expected_updated_at;
  return found;
end;
$$;

create or replace function public.classpilot_create_organization(organization_name text)
returns uuid
language sql security invoker set search_path = ''
as $$
  select classpilot.create_organization(organization_name);
$$;

-- These two narrowly-scoped RPCs let the signed Meta webhook write to the
-- configured organization without pretending to be an interactive user.
create or replace function public.classpilot_admin_read_workspace(target_organization uuid)
returns table(organization_id uuid, payload jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  return query
    select workspace.organization_id, workspace.payload, workspace.updated_at
    from classpilot.organization_workspaces as workspace
    where workspace.organization_id = target_organization;
end;
$$;

create or replace function public.classpilot_admin_update_workspace(
  target_organization uuid, expected_updated_at timestamptz, new_payload jsonb
)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if jsonb_typeof(new_payload) <> 'object' then
    raise exception 'Workspace payload must be a JSON object' using errcode = '22023';
  end if;
  update classpilot.organization_workspaces
  set payload = new_payload, updated_at = now()
  where organization_id = target_organization
    and updated_at = expected_updated_at;
  return found;
end;
$$;

revoke all on function public.classpilot_my_organizations() from public, anon;
revoke all on function public.classpilot_current_workspace(uuid) from public, anon;
revoke all on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) from public, anon;
revoke all on function public.classpilot_create_organization(text) from public, anon;
revoke all on function public.classpilot_admin_read_workspace(uuid) from public, anon, authenticated;
revoke all on function public.classpilot_admin_update_workspace(uuid,timestamptz,jsonb) from public, anon, authenticated;

grant execute on function public.classpilot_my_organizations() to authenticated;
grant execute on function public.classpilot_current_workspace(uuid) to authenticated;
grant execute on function public.classpilot_update_workspace(uuid,timestamptz,jsonb) to authenticated;
grant execute on function public.classpilot_create_organization(text) to authenticated;
grant execute on function public.classpilot_admin_read_workspace(uuid) to service_role;
grant execute on function public.classpilot_admin_update_workspace(uuid,timestamptz,jsonb) to service_role;

commit;
