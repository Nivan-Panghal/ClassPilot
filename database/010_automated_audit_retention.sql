-- 010_automated_audit_retention.sql
-- Server-side, tenant-wide audit retention cleanup for the daily cron worker.
begin;
create or replace function public.classpilot_prune_audit_history()
returns table(organizations_processed integer, events_removed bigint)
language plpgsql security definer set search_path = ''
as $$
declare
  workspace_row record;
  retention_days integer;
  old_events jsonb;
  kept_events jsonb;
  removed_count bigint;
  total_removed bigint := 0;
  processed_count integer := 0;
  cleanup_event jsonb;
begin
  if coalesce((select auth.role()),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  for workspace_row in
    select w.organization_id,w.payload from classpilot.organization_workspaces w
    order by w.organization_id for update
  loop
    old_events := workspace_row.payload->'auditEvents';
    if old_events is null or jsonb_typeof(old_events) <> 'array' then continue; end if;
    retention_days := case
      when workspace_row.payload #>> '{retentionPolicy,auditDays}' in ('90','180','365')
        then (workspace_row.payload #>> '{retentionPolicy,auditDays}')::integer
      else 180 end;
    select
      coalesce(jsonb_agg(event order by event->>'created') filter (where (event->>'created')::timestamptz >= now()-make_interval(days=>retention_days)),'[]'::jsonb),
      count(*) filter (where (event->>'created')::timestamptz < now()-make_interval(days=>retention_days))
    into kept_events,removed_count
    from jsonb_array_elements(old_events) as items(event);
    if removed_count > 0 then
    cleanup_event := jsonb_build_object(
      'id',gen_random_uuid()::text,'actor','ClassPilot automated retention','role','system',
      'action','retention.cleanup','entity','audit-history','recordId',workspace_row.organization_id::text,
      'summary',format('Automatically removed %s expired audit events using the %s-day retention policy.',removed_count,retention_days),
      'created',now()
    );
    update classpilot.organization_workspaces
      set payload=jsonb_set(workspace_row.payload,'{auditEvents}',kept_events || jsonb_build_array(cleanup_event),true),
      updated_at=now()
    where organization_id=workspace_row.organization_id;
    end if;
    total_removed:=total_removed+removed_count;
    processed_count:=processed_count+1;
  end loop;
  return query select processed_count,total_removed;
end;
$$;
revoke all on function public.classpilot_prune_audit_history() from public,anon,authenticated;
grant execute on function public.classpilot_prune_audit_history() to service_role;
commit;
