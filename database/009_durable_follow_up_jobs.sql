-- 009_durable_follow_up_jobs.sql
-- Durable, tenant-scoped follow-up queue with atomic claiming and bounded retries.
begin;
create table if not exists classpilot.follow_up_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  task_id text not null,
  due_at timestamptz not null,
  run_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','running','completed','cancelled','failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,task_id)
);
create index if not exists follow_up_jobs_due_idx on classpilot.follow_up_jobs(status,run_at) where status in ('pending','running');
alter table classpilot.follow_up_jobs enable row level security;
alter table classpilot.follow_up_jobs force row level security;
drop policy if exists follow_up_jobs_member_select on classpilot.follow_up_jobs;
create policy follow_up_jobs_member_select on classpilot.follow_up_jobs for select to authenticated using (classpilot.is_organization_member(organization_id));
drop policy if exists follow_up_jobs_manager_write on classpilot.follow_up_jobs;
create policy follow_up_jobs_manager_write on classpilot.follow_up_jobs for all to authenticated
using (classpilot.has_organization_role(organization_id,array['owner','admin','manager']))
with check (classpilot.has_organization_role(organization_id,array['owner','admin','manager']));
grant usage on schema classpilot to authenticated,service_role;
grant select,insert,update,delete on classpilot.follow_up_jobs to authenticated;
grant all on classpilot.follow_up_jobs to service_role;

create or replace function public.classpilot_schedule_follow_up(target_organization uuid,target_task_id text,target_due_at timestamptz)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 if not classpilot.has_organization_role(target_organization,array['owner','admin','manager']) then raise exception 'Manager access required' using errcode='42501'; end if;
 if target_task_id is null or char_length(target_task_id) not between 1 and 128 or target_due_at is null or target_due_at < now()-interval '1 day' or target_due_at > now()+interval '2 years' then raise exception 'Invalid follow-up schedule' using errcode='22023'; end if;
 insert into classpilot.follow_up_jobs(organization_id,task_id,due_at,run_at,status,attempts,locked_at,last_error)
 values(target_organization,target_task_id,target_due_at,target_due_at,'pending',0,null,null)
 on conflict(organization_id,task_id) do update set due_at=excluded.due_at,run_at=excluded.run_at,status='pending',attempts=0,locked_at=null,last_error=null,updated_at=now()
 where classpilot.follow_up_jobs.status <> 'completed' or classpilot.follow_up_jobs.due_at <> excluded.due_at;
 return true;
end; $$;

create or replace function public.classpilot_cancel_follow_up(target_organization uuid,target_task_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 if not classpilot.has_organization_role(target_organization,array['owner','admin','manager']) then raise exception 'Manager access required' using errcode='42501'; end if;
 update classpilot.follow_up_jobs set status='cancelled',locked_at=null,updated_at=now()
 where organization_id=target_organization and task_id=target_task_id and status<>'completed';
 return true;
end; $$;

create or replace function public.classpilot_claim_follow_up_jobs(batch_size integer default 25)
returns table(id uuid,organization_id uuid,task_id text,due_at timestamptz,attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
 if coalesce((select auth.role()),'') <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 return query
 with candidates as (
  select job.id from classpilot.follow_up_jobs job
  where (job.status='pending' and job.run_at<=now()) or (job.status='running' and job.locked_at < now()-interval '10 minutes')
  order by job.run_at limit greatest(1,least(coalesce(batch_size,25),100)) for update skip locked
 ), claimed as (
  update classpilot.follow_up_jobs job set status='running',attempts=job.attempts+1,locked_at=now(),updated_at=now()
  from candidates where job.id=candidates.id and job.attempts<5
  returning job.id,job.organization_id,job.task_id,job.due_at,job.attempts
 ) select * from claimed;
end; $$;

create or replace function public.classpilot_finish_follow_up_job(target_job uuid,succeeded boolean,error_message text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
 if coalesce((select auth.role()),'') <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 update classpilot.follow_up_jobs
 set status=case when succeeded then 'completed' when attempts>=5 then 'failed' else 'pending' end,
 run_at=case when succeeded or attempts>=5 then run_at else now()+make_interval(mins=>least(60,(2^attempts)::integer)) end,
 locked_at=null,last_error=case when succeeded then null else left(coalesce(error_message,'Processing failed'),500) end,updated_at=now()
 where id=target_job and status='running';
 return found;
end; $$;

revoke all on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) from public,anon;
revoke all on function public.classpilot_cancel_follow_up(uuid,text) from public,anon;
revoke all on function public.classpilot_claim_follow_up_jobs(integer) from public,anon,authenticated;
revoke all on function public.classpilot_finish_follow_up_job(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) to authenticated;
grant execute on function public.classpilot_cancel_follow_up(uuid,text) to authenticated;
grant execute on function public.classpilot_claim_follow_up_jobs(integer) to service_role;
grant execute on function public.classpilot_finish_follow_up_job(uuid,boolean,text) to service_role;
commit;
