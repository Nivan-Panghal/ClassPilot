-- 008_whatsapp_webhook_routing.sql
-- Minimal server-only lookup used by the signed Meta webhook. Does not return
-- encrypted credentials or any other connection metadata.

begin;

create or replace function public.classpilot_whatsapp_route_by_phone_number_id(
  target_phone_number_id text
)
returns table(organization_id uuid,waba_id text,phone_number_id text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if target_phone_number_id !~ '^[0-9]{5,32}$' then
    return;
  end if;
  return query
    select c.organization_id,c.waba_id,c.phone_number_id
    from classpilot.whatsapp_connections c
    where c.phone_number_id=target_phone_number_id
      and c.status='active'
    limit 1;
end;
$$;

revoke all on function public.classpilot_whatsapp_route_by_phone_number_id(text) from public,anon,authenticated;
grant execute on function public.classpilot_whatsapp_route_by_phone_number_id(text) to service_role;

commit;
