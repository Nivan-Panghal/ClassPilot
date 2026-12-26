# Automated audit retention

Audit retention runs automatically as part of the existing authenticated follow-up cron worker. No second scheduler is required.

## Required server environment

- `CRON_SECRET`: at least 32 characters; the Render cron request sends it as `Authorization: Bearer <secret>`.
- `SUPABASE_SECRET_KEY`: the modern server-only Supabase secret API key (`sb_secret_...`). It maps to the `service_role` Postgres role and is sent in the `apikey` header only.
- `NEXT_PUBLIC_SUPABASE_URL` (or server-only `SUPABASE_URL`).

The legacy `SUPABASE_SERVICE_ROLE_KEY` JWT remains an optional compatibility fallback only. New deployments should use `SUPABASE_SECRET_KEY`; do not put either key in a `NEXT_PUBLIC_*` variable.

## Database migration

Apply `database/010_automated_audit_retention.sql` after migration 009. It creates a SECURITY DEFINER function restricted to the Supabase `service_role`. The Supabase API gateway maps a modern secret API key to that role. Each run processes organization workspaces, applies each institute's 90/180/365-day policy (180 days by default), removes only expired `auditEvents`, and writes a system audit event only when it actually removes old events.

## Automatic execution

Every successful authenticated call to `GET /api/cron/follow-ups` also runs audit retention. Keep the existing Render Cron Job (or trusted scheduler) invoking that endpoint on its normal schedule. The response includes a `retention` object with `organizations_processed` and `events_removed`; if retention fails, follow-up processing still completes and the response reports a retryable retention error.

An independently callable `GET /api/cron/retention` endpoint is also available for an authorized manual run using the same `Authorization: Bearer <CRON_SECRET>` header.

The job never deletes leads, tasks, conversations, messages, knowledge sources, WhatsApp connections or other workspace records.
