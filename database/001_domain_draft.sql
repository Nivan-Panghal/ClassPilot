-- PostgreSQL domain design draft. Not a deployable Supabase migration.
-- The current local application uses SQLite and does not read this schema.
begin;
create schema if not exists classpilot;
create table classpilot.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  institute_type text,
  description text,
  location text,
  contact_email text,
  website text,
  language text not null default 'English',
  timezone text not null default 'UTC',
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table classpilot.members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  account_id uuid,
  name text not null,
  email text not null,
  role text not null check (role in ('owner','admin','manager','agent')),
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,email)
);
create table classpilot.programs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  name text not null,
  description text,
  duration text,
  fee numeric(14,2),
  currency text,
  delivery_mode text,
  schedule jsonb not null default '{}',
  active boolean not null default true,
  unique (organization_id,id)
);
create table classpilot.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  name text not null,
  position integer not null,
  unique (organization_id,id),
  unique (organization_id,position)
);
create table classpilot.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  name text not null,
  email text,
  phone text,
  consent jsonb not null default '{}',
  unique (organization_id,id)
);
create table classpilot.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  contact_id uuid not null,
  program_id uuid,
  stage_id uuid,
  assigned_member_id uuid,
  source text,
  notes text,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,contact_id) references classpilot.contacts (organization_id,id),
  foreign key (organization_id,program_id) references classpilot.programs (organization_id,id),
  foreign key (organization_id,stage_id) references classpilot.pipeline_stages (organization_id,id),
  foreign key (organization_id,assigned_member_id) references classpilot.members (organization_id,id)
);
create index on classpilot.leads (organization_id,created_at desc);
create table classpilot.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  lead_id uuid not null,
  channel text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,lead_id) references classpilot.leads (organization_id,id)
);
create table classpilot.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  conversation_id uuid not null,
  body text not null,
  sender text not null,
  provider_id text,
  created_at timestamptz not null default now(),
  foreign key (organization_id,conversation_id) references classpilot.conversations (organization_id,id)
);
create index on classpilot.messages (organization_id,conversation_id,created_at);
create table classpilot.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  lead_id uuid,
  assigned_member_id uuid,
  title text not null,
  description text,
  due_at timestamptz,
  completed_at timestamptz,
  priority text,
  foreign key (organization_id,lead_id) references classpilot.leads (organization_id,id),
  foreign key (organization_id,assigned_member_id) references classpilot.members (organization_id,id)
);
create index on classpilot.tasks (organization_id,due_at);
create table classpilot.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  kind text not null,
  title text not null,
  content text,
  enabled boolean not null default true,
  processing_state text not null default 'pending',
  created_at timestamptz not null default now()
);
create table classpilot.automation_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  name text not null,
  trigger_type text not null,
  action_config jsonb not null default '{}',
  enabled boolean not null default false
);
create table classpilot.jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references classpilot.organizations on delete cascade,
  kind text not null,
  payload jsonb not null,
  state text not null default 'pending',
  available_at timestamptz not null default now(),
  attempts integer not null default 0
);
commit;
