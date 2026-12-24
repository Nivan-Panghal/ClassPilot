-- 003_tenant_isolation.sql
-- Tenant foundation for Supabase Auth-backed multi-institute workspaces.
-- This migration deliberately leaves classpilot.workspace_documents untouched:
-- the current application still uses the legacy single-workspace store. Runtime
-- cutover must happen together with authenticated organization selection.

begin;

create schema if not exists classpilot;

create table if not exists classpilot.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table classpilot.organizations
  add column if not exists updated_at timestamptz not null default now();

create table if not exists classpilot.organization_memberships (
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','manager','agent')),
  created_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);

create index if not exists organization_memberships_user_idx
  on classpilot.organization_memberships(user_id,created_at);

create table if not exists classpilot.organization_workspaces (
  organization_id uuid primary key references classpilot.organizations(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  constraint organization_workspace_payload_object check (jsonb_typeof(payload)='object')
);

-- A SECURITY DEFINER helper avoids recursive membership-table RLS checks.
create or replace function classpilot.is_organization_member(target_organization uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from classpilot.organization_memberships membership
    where membership.organization_id = target_organization
      and membership.user_id = (select auth.uid())
  );
$$;

create or replace function classpilot.has_organization_role(target_organization uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from classpilot.organization_memberships membership
    where membership.organization_id = target_organization
      and membership.user_id = (select auth.uid())
      and membership.role = any(allowed_roles)
  );
$$;

alter table classpilot.organizations enable row level security;
alter table classpilot.organizations force row level security;
alter table classpilot.organization_memberships enable row level security;
alter table classpilot.organization_memberships force row level security;
alter table classpilot.organization_workspaces enable row level security;
alter table classpilot.organization_workspaces force row level security;

drop policy if exists organizations_member_select on classpilot.organizations;
create policy organizations_member_select
  on classpilot.organizations for select to authenticated
  using (classpilot.is_organization_member(id));

drop policy if exists organizations_admin_update on classpilot.organizations;
create policy organizations_admin_update
  on classpilot.organizations for update to authenticated
  using (classpilot.has_organization_role(id,array['owner','admin']))
  with check (classpilot.has_organization_role(id,array['owner','admin']));

drop policy if exists memberships_org_select on classpilot.organization_memberships;
create policy memberships_org_select
  on classpilot.organization_memberships for select to authenticated
  using (user_id=(select auth.uid()) or classpilot.is_organization_member(organization_id));

drop policy if exists organization_workspaces_member_access on classpilot.organization_workspaces;
drop policy if exists organization_workspaces_member_select on classpilot.organization_workspaces;
drop policy if exists organization_workspaces_member_insert on classpilot.organization_workspaces;
drop policy if exists organization_workspaces_member_update on classpilot.organization_workspaces;
drop policy if exists organization_workspaces_admin_delete on classpilot.organization_workspaces;

create policy organization_workspaces_member_select
  on classpilot.organization_workspaces for select to authenticated
  using (classpilot.is_organization_member(organization_id));

create policy organization_workspaces_member_insert
  on classpilot.organization_workspaces for insert to authenticated
  with check (classpilot.is_organization_member(organization_id));

create policy organization_workspaces_member_update
  on classpilot.organization_workspaces for update to authenticated
  using (classpilot.is_organization_member(organization_id))
  with check (classpilot.is_organization_member(organization_id));

create policy organization_workspaces_admin_delete
  on classpilot.organization_workspaces for delete to authenticated
  using (classpilot.has_organization_role(organization_id,array['owner','admin']));

-- Organization creation and initial owner membership happen atomically.
-- Clients cannot directly insert memberships or create owner roles.
create or replace function classpilot.create_organization(organization_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_organization_id uuid;
  clean_name text := btrim(organization_name);
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if clean_name is null or char_length(clean_name) < 2 or char_length(clean_name) > 120 then
    raise exception 'Organization name must be between 2 and 120 characters' using errcode = '22023';
  end if;

  insert into classpilot.organizations(name)
  values (clean_name)
  returning id into new_organization_id;

  insert into classpilot.organization_memberships(organization_id,user_id,role)
  values (new_organization_id,(select auth.uid()),'owner');

  insert into classpilot.organization_workspaces(organization_id,payload)
  values (
    new_organization_id,
    jsonb_build_object(
      'org',jsonb_build_object(
        'name',clean_name,
        'type','Training institute',
        'description','','location','','email','','website',
        '','timezone','Asia/Kolkata','language','English',
        'assistantName','Admissions Assistant'
      ),
      'leads','[]'::jsonb,
      'programs','[]'::jsonb,
      'tasks','[]'::jsonb,
      'knowledge','[]'::jsonb,
      'team','[]'::jsonb,
      'conversations','[]'::jsonb,
      'messages','[]'::jsonb,
      'activities','[]'::jsonb,
      'rules','[]'::jsonb
    )
  );

  return new_organization_id;
end;
$$;

revoke all on function classpilot.is_organization_member(uuid) from public;
revoke all on function classpilot.has_organization_role(uuid,text[]) from public;
revoke all on function classpilot.create_organization(text) from public;
grant usage on schema classpilot to authenticated;
grant select,update on classpilot.organizations to authenticated;
grant select on classpilot.organization_memberships to authenticated;
grant select,insert,update,delete on classpilot.organization_workspaces to authenticated;
grant execute on function classpilot.is_organization_member(uuid) to authenticated;
grant execute on function classpilot.has_organization_role(uuid,text[]) to authenticated;
grant execute on function classpilot.create_organization(text) to authenticated;

commit;
