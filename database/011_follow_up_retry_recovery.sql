-- 011_follow_up_retry_recovery.sql
-- Recover jobs abandoned on their final attempt and allow an open task to be re-queued.
begin;

create or replace function public.classpilot_schedule_follow_up(target_organization uuid,target_task_id text,target_due_at timestamptz)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 if not classpilot.has_organization_role(target_organization,array['owner','admin','manager']) then raise exception 'Manager access required' using errcode='42501'; end if;
 if target_task_id is null or char_length(target_task_id) not between 1 and 128 or target_due_at is null or target_due_at < now()-interval '1 day' or target_due_at > now()+interval '2 years' then raise exception 'Invalid follow-up schedule' using errcode='22023'; end if;
 insert into classpilot.follow_up_jobs(organization_id,task_id,due_at,run_at,status,attempts,locked_at,last_error)
 values(target_organization,target_task_id,target_due_at,target_due_at,'pending',0,null,null)
 on conflict(organization_id,task_id) do update
 set due_at=excluded.due_at,run_at=excluded.run_at,status='pending',attempts=0,locked_at=null,last_error=null,updated_at=now();
 return true;
end; $$;

create or replace function public.classpilot_claim_follow_up_jobs(batch_size integer default 25)
returns table(id uuid,organization_id uuid,task_id text,due_at timestamptz,attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
 if coalesce((select auth.role()),'') <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;

 -- A worker may disappear during its fifth attempt. Do not leave that lock
 -- permanently running: mark it terminal before selecting the next batch.
 update classpilot.follow_up_jobs
 set status='failed',locked_at=null,last_error=coalesce(last_error,'Worker stopped during final attempt'),updated_at=now()
 where status='running' and attempts>=5 and locked_at < now()-interval '10 minutes';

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

revoke all on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) from public,anon;
revoke all on function public.classpilot_claim_follow_up_jobs(integer) from public,anon,authenticated;
grant execute on function public.classpilot_schedule_follow_up(uuid,text,timestamptz) to authenticated;
grant execute on function public.classpilot_claim_follow_up_jobs(integer) to service_role;

commit;
