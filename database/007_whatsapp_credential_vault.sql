-- 007_whatsapp_credential_vault.sql
-- Server-only, per-organization WhatsApp credentials. Never expose this table or
-- its RPCs to anon/authenticated callers. Tokens are AES-256-GCM encrypted by
-- the application before being sent to this database.

begin;

create table if not exists classpilot.whatsapp_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  waba_id text not null check (waba_id ~ '^[0-9]{5,32}$'),
  phone_number_id text not null unique check (phone_number_id ~ '^[0-9]{5,32}$'),
  display_phone_number text not null default '' check (char_length(display_phone_number) <= 40),
  verified_name text not null default '' check (char_length(verified_name) <= 160),
  encrypted_access_token text not null check (char_length(encrypted_access_token) between 1 and 8192),
  token_nonce text not null check (token_nonce ~ '^[A-Za-z0-9_-]{16}$'),
  token_auth_tag text not null check (token_auth_tag ~ '^[A-Za-z0-9_-]{22}$'),
  encryption_key_version smallint not null check (encryption_key_version > 0),
  token_expires_at timestamptz,
  status text not null default 'active' check (status in ('active','disconnected','reauthorization_required')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, phone_number_id)
);

create index if not exists whatsapp_connections_organization_idx
  on classpilot.whatsapp_connections(organization_id, created_at);

alter table classpilot.whatsapp_connections enable row level security;
alter table classpilot.whatsapp_connections force row level security;
revoke all on classpilot.whatsapp_connections from public, anon, authenticated;
grant usage on schema classpilot to service_role;
grant select, insert, update, delete on classpilot.whatsapp_connections to service_role;

create or replace function public.classpilot_whatsapp_upsert_connection(
  target_organization uuid,
  target_waba_id text,
  target_phone_number_id text,
  target_display_phone_number text,
  target_verified_name text,
  target_encrypted_access_token text,
  target_token_nonce text,
  target_token_auth_tag text,
  target_encryption_key_version smallint,
  target_token_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if target_organization is null
     or target_waba_id !~ '^[0-9]{5,32}$'
     or target_phone_number_id !~ '^[0-9]{5,32}$'
     or target_encryption_key_version <= 0
     or target_token_nonce !~ '^[A-Za-z0-9_-]{16}$'
     or target_token_auth_tag !~ '^[A-Za-z0-9_-]{22}$'
     or char_length(target_encrypted_access_token) not between 1 and 8192 then
    raise exception 'Invalid WhatsApp connection data' using errcode = '22023';
  end if;
  insert into classpilot.whatsapp_connections as connection (
    organization_id,waba_id,phone_number_id,display_phone_number,verified_name,
    encrypted_access_token,token_nonce,token_auth_tag,encryption_key_version,
    token_expires_at,status,updated_at
  ) values (
    target_organization,target_waba_id,target_phone_number_id,
    coalesce(target_display_phone_number,''),coalesce(target_verified_name,''),
    target_encrypted_access_token,target_token_nonce,target_token_auth_tag,
    target_encryption_key_version,target_token_expires_at,'active',now()
  )
  on conflict (phone_number_id) do update set
    waba_id=excluded.waba_id,
    display_phone_number=excluded.display_phone_number,
    verified_name=excluded.verified_name,
    encrypted_access_token=excluded.encrypted_access_token,
    token_nonce=excluded.token_nonce,
    token_auth_tag=excluded.token_auth_tag,
    encryption_key_version=excluded.encryption_key_version,
    token_expires_at=excluded.token_expires_at,
    status='active',
    updated_at=now()
  where connection.organization_id=excluded.organization_id
  returning connection.id into saved_id;

  if saved_id is null then
    raise exception 'WhatsApp phone number is already linked to another institute' using errcode = '23505';
  end if;
  return saved_id;
end;
$$;

create or replace function public.classpilot_whatsapp_connection_by_phone_number_id(
  target_phone_number_id text
)
returns table(
  id uuid, organization_id uuid, waba_id text, phone_number_id text,
  display_phone_number text, verified_name text, encrypted_access_token text,
  token_nonce text, token_auth_tag text, encryption_key_version smallint,
  token_expires_at timestamptz, status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  return query
    select c.id,c.organization_id,c.waba_id,c.phone_number_id,
      c.display_phone_number,c.verified_name,c.encrypted_access_token,
      c.token_nonce,c.token_auth_tag,c.encryption_key_version,
      c.token_expires_at,c.status
    from classpilot.whatsapp_connections c
    where c.phone_number_id=target_phone_number_id and c.status='active';
end;
$$;

create or replace function public.classpilot_whatsapp_connections_for_organization(
  target_organization uuid
)
returns table(
  id uuid, organization_id uuid, waba_id text, phone_number_id text,
  display_phone_number text, verified_name text, encrypted_access_token text,
  token_nonce text, token_auth_tag text, encryption_key_version smallint,
  token_expires_at timestamptz, status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  return query
    select c.id,c.organization_id,c.waba_id,c.phone_number_id,
      c.display_phone_number,c.verified_name,c.encrypted_access_token,
      c.token_nonce,c.token_auth_tag,c.encryption_key_version,
      c.token_expires_at,c.status
    from classpilot.whatsapp_connections c
    where c.organization_id=target_organization
    order by c.created_at asc;
end;
$$;

create or replace function public.classpilot_whatsapp_disconnect(
  target_organization uuid,
  target_phone_number_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update classpilot.whatsapp_connections
    set status='disconnected', encrypted_access_token='revoked',
        token_nonce='AAAAAAAAAAAAAAAA', token_auth_tag='AAAAAAAAAAAAAAAAAAAAAA',
        token_expires_at=null, updated_at=now()
    where organization_id=target_organization
      and phone_number_id=target_phone_number_id;
  return found;
end;
$$;

revoke all on function public.classpilot_whatsapp_upsert_connection(uuid,text,text,text,text,text,text,text,smallint,timestamptz) from public,anon,authenticated;
revoke all on function public.classpilot_whatsapp_connection_by_phone_number_id(text) from public,anon,authenticated;
revoke all on function public.classpilot_whatsapp_connections_for_organization(uuid) from public,anon,authenticated;
revoke all on function public.classpilot_whatsapp_disconnect(uuid,text) from public,anon,authenticated;
grant execute on function public.classpilot_whatsapp_upsert_connection(uuid,text,text,text,text,text,text,text,smallint,timestamptz) to service_role;
grant execute on function public.classpilot_whatsapp_connection_by_phone_number_id(text) to service_role;
grant execute on function public.classpilot_whatsapp_connections_for_organization(uuid) to service_role;
grant execute on function public.classpilot_whatsapp_disconnect(uuid,text) to service_role;

commit;
