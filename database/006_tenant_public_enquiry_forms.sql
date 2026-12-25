-- 006_tenant_public_enquiry_forms.sql
-- Public enquiry links are organization-scoped. Public callers never receive workspace data.
-- Apply after migrations 003_tenant_isolation.sql and 004_tenant_runtime_rpc.sql.

begin;

create table if not exists classpilot.public_enquiry_rate_limits (
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  last_seen_at timestamptz not null default now(),
  primary key (organization_id, key_hash)
);
create index if not exists public_enquiry_rate_limits_last_seen_idx
  on classpilot.public_enquiry_rate_limits(last_seen_at);
alter table classpilot.public_enquiry_rate_limits enable row level security;
alter table classpilot.public_enquiry_rate_limits force row level security;
revoke all on classpilot.public_enquiry_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on classpilot.public_enquiry_rate_limits to service_role;

create or replace function public.classpilot_public_institute_info(target_organization uuid)
returns table(organization_id uuid, organization_name text, programs text[])
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  return query
    select organization.id,
           organization.name,
           array(
             select program.value->>'name'
             from jsonb_array_elements(
               case
                 when jsonb_typeof(workspace.payload->'programs') = 'array'
                   then workspace.payload->'programs'
                 else '[]'::jsonb
               end
             ) as program(value)
             where nullif(btrim(program.value->>'name'), '') is not null
             order by program.value->>'name'
             limit 50
           )
    from classpilot.organizations as organization
    join classpilot.organization_workspaces as workspace
      on workspace.organization_id = organization.id
    where organization.id = target_organization;
end;
$$;

create or replace function public.classpilot_submit_public_enquiry(
  target_organization uuid,
  rate_limit_key text,
  lead_name text,
  lead_email text,
  lead_program text,
  lead_message text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_payload jsonb;
  new_leads jsonb;
  new_conversations jsonb;
  new_messages jsonb;
  new_activities jsonb;
  lead_id uuid := gen_random_uuid();
  conversation_id uuid := gen_random_uuid();
  created_at timestamptz := now();
  clean_name text := btrim(coalesce(lead_name, ''));
  clean_email text := btrim(coalesce(lead_email, ''));
  clean_program text := btrim(coalesce(lead_program, ''));
  clean_message text := btrim(coalesce(lead_message, ''));
  current_request_count integer;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  if rate_limit_key is null or rate_limit_key !~ '^[0-9a-f]{64}$'
     or char_length(clean_name) not between 1 and 120
     or char_length(clean_email) not between 5 and 254
     or clean_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
     or char_length(clean_program) > 160
     or char_length(clean_message) > 2000 then
    raise exception 'Invalid public enquiry' using errcode = '22023';
  end if;

  perform 1
  from classpilot.organizations as organization
  join classpilot.organization_workspaces as workspace
    on workspace.organization_id = organization.id
  where organization.id = target_organization;

  if not found then
    return 'not_found';
  end if;

  insert into classpilot.public_enquiry_rate_limits as limits
    (organization_id, key_hash, window_started_at, request_count, last_seen_at)
  values
    (target_organization, rate_limit_key, created_at, 1, created_at)
  on conflict (organization_id, key_hash) do update
    set request_count = case
          when limits.window_started_at <= created_at - interval '1 minute' then 1
          else limits.request_count + 1
        end,
        window_started_at = case
          when limits.window_started_at <= created_at - interval '1 minute' then created_at
          else limits.window_started_at
        end,
        last_seen_at = created_at
  returning request_count into current_request_count;

  if current_request_count > 5 then
    return 'rate_limited';
  end if;

  delete from classpilot.public_enquiry_rate_limits
  where last_seen_at < created_at - interval '30 days';

  -- Lock the workspace only after rate limiting, so rejected spam cannot
  -- hold up legitimate staff updates to the same organization.
  select workspace.payload
    into current_payload
  from classpilot.organization_workspaces as workspace
  where workspace.organization_id = target_organization
  for update;

  if not found then
    return 'not_found';
  end if;

  new_leads := jsonb_build_array(jsonb_build_object(
    'id', lead_id::text, 'name', clean_name, 'email', clean_email, 'phone', '',
    'program', clean_program, 'source', 'Website', 'stage', 'New',
    'assigned', '', 'notes', clean_message, 'created', created_at::text
  )) || case
    when jsonb_typeof(current_payload->'leads') = 'array' then current_payload->'leads'
    else '[]'::jsonb
  end;

  new_conversations := jsonb_build_array(jsonb_build_object(
    'id', conversation_id::text, 'name', clean_name, 'channel', 'Website',
    'status', 'Open', 'lead', lead_id::text, 'updated', created_at::text
  )) || case
    when jsonb_typeof(current_payload->'conversations') = 'array' then current_payload->'conversations'
    else '[]'::jsonb
  end;

  new_messages := case
    when clean_message = '' then
      case when jsonb_typeof(current_payload->'messages') = 'array' then current_payload->'messages' else '[]'::jsonb end
    else
      (case when jsonb_typeof(current_payload->'messages') = 'array' then current_payload->'messages' else '[]'::jsonb end)
      || jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid()::text, 'conversation', conversation_id::text,
        'body', clean_message, 'sender', 'Visitor', 'created', created_at::text
      ))
  end;

  new_activities := jsonb_build_array(jsonb_build_object(
    'id', gen_random_uuid()::text, 'lead', lead_id::text, 'kind', 'created',
    'title', 'Website enquiry received',
    'detail', coalesce(nullif(clean_program, ''), 'General enquiry'),
    'created', created_at::text
  )) || case
    when jsonb_typeof(current_payload->'activities') = 'array' then current_payload->'activities'
    else '[]'::jsonb
  end;

  if clean_message <> '' then
    new_activities := jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text, 'lead', lead_id::text, 'kind', 'message',
      'title', 'Website message received',
      'detail', 'Student included a message with the enquiry.',
      'created', created_at::text
    )) || new_activities;
  end if;

  update classpilot.organization_workspaces
  set payload = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(current_payload, '{leads}', new_leads, true),
          '{conversations}', new_conversations, true
        ),
        '{messages}', new_messages, true
      ),
      '{activities}', new_activities, true
    ),
    updated_at = created_at
  where organization_id = target_organization;

  return 'accepted';
end;
$$;

revoke all on function public.classpilot_public_institute_info(uuid) from public, anon, authenticated;
revoke all on function public.classpilot_submit_public_enquiry(uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.classpilot_public_institute_info(uuid) to service_role;
grant execute on function public.classpilot_submit_public_enquiry(uuid,text,text,text,text,text) to service_role;

commit;
