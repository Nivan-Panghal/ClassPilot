-- 013_kursoflow_manual_billing.sql
-- Platform-managed trial, invoice and manually verified UPI payment records.
-- Apply after the tenant foundation migrations.

begin;

create table if not exists public.kursoflow_subscriptions (
  organization_id uuid primary key references classpilot.organizations(id) on delete cascade,
  status text not null default 'trial' check (status in ('trial','active','expired','suspended')),
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  current_period_ends_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.kursoflow_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations(id) on delete cascade,
  invoice_number text not null unique,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  description text not null check (char_length(btrim(description)) between 3 and 500),
  status text not null default 'pending' check (status in ('pending','paid','void')),
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  paid_at timestamptz,
  payment_method text check (payment_method is null or payment_method in ('upi','bank_transfer','other')),
  payment_reference text,
  verified_by text,
  created_at timestamptz not null default now(),
  constraint kursoflow_invoice_payment_consistency check (
    (status = 'paid' and paid_at is not null and payment_method is not null and verified_by is not null)
    or (status <> 'paid' and paid_at is null and payment_method is null and verified_by is null)
  )
);

create index if not exists kursoflow_invoices_org_created_idx
  on public.kursoflow_invoices(organization_id, created_at desc);

alter table public.kursoflow_subscriptions enable row level security;
alter table public.kursoflow_invoices enable row level security;
revoke all on public.kursoflow_subscriptions from anon, authenticated;
revoke all on public.kursoflow_invoices from anon, authenticated;
grant select, insert, update, delete on public.kursoflow_subscriptions to service_role;
grant select, insert, update, delete on public.kursoflow_invoices to service_role;

create or replace function public.kursoflow_start_trial_for_new_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.kursoflow_subscriptions(organization_id, status, trial_started_at, trial_ends_at)
  values (new.id, 'trial', now(), now() + interval '7 days')
  on conflict (organization_id) do nothing;
  return new;
end;
$$;

drop trigger if exists kursoflow_new_org_trial on classpilot.organizations;
create trigger kursoflow_new_org_trial
after insert on classpilot.organizations
for each row execute function public.kursoflow_start_trial_for_new_organization();

insert into public.kursoflow_subscriptions(organization_id)
select id from classpilot.organizations
on conflict (organization_id) do nothing;

create or replace function public.kursoflow_mark_invoice_paid(
  target_invoice uuid,
  payment_method_value text,
  payment_reference_value text,
  verifier_value text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_org uuid;
begin
  if payment_method_value not in ('upi','bank_transfer','other') then
    raise exception 'Unsupported payment method' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(verifier_value,''))) < 3
    or char_length(btrim(coalesce(payment_reference_value,''))) < 3 then
    raise exception 'Payment reference and verifier are required' using errcode = '22023';
  end if;

  update public.kursoflow_invoices
  set status = 'paid',
      paid_at = now(),
      payment_method = payment_method_value,
      payment_reference = left(btrim(payment_reference_value),120),
      verified_by = left(btrim(verifier_value),160)
  where id = target_invoice and status = 'pending'
  returning organization_id into target_org;

  if target_org is null then
    raise exception 'Invoice not found or is not pending' using errcode = 'P0002';
  end if;

  insert into public.kursoflow_subscriptions(organization_id,status,current_period_ends_at,updated_at)
  values (target_org,'active',now() + interval '30 days',now())
  on conflict (organization_id) do update
  set status = 'active',
      current_period_ends_at = greatest(coalesce(public.kursoflow_subscriptions.current_period_ends_at,now()),now()) + interval '30 days',
      updated_at = now();
end;
$$;

revoke all on function public.kursoflow_start_trial_for_new_organization() from public, anon, authenticated;
revoke all on function public.kursoflow_mark_invoice_paid(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.kursoflow_mark_invoice_paid(uuid,text,text,text) to service_role;

commit;
