-- Local-development application store.
-- Run after 001_domain_draft.sql. The relational draft remains unused by the app.
begin;
create schema if not exists classpilot;
create table if not exists classpilot.workspace_documents (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
commit;
