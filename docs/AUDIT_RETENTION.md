# Automated audit retention

Audit retention runs automatically as part of the existing authenticated follow-up cron worker. No second scheduler is required.

## Required server environment

- `CRON_SECRET`: at least 32 characters; the existing follow-up worker sends it as `Authorization: Bearer <secret>`.
- `SUPABASE_SERVICE_ROLE_KEY`: legacy service-role JWT required by the database function's `auth.role() = 'service_role'` check. Keep it server-side only.
- `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`).

Do not use the opaque `SUPABASE_SECRET_KEY` in place of the service-role JWT for this RPC: opaque secret API keys do not set the JWT service_role claim.

## Database migration

Apply `database/010_automated_audit_retention.sql` after migration 009. It creates a SECURITY DEFINER function restricted to the Supabase service role. Each run locks and processes organization workspaces, applies each institute's 90/180/365-day policy (180 days by default), removes only expired `auditEvents`, and writes a system audit event only when it actually removes old events.

## Automatic execution

Every successful authenticated call to the existing `GET /api/cron/follow-ups` endpoint also runs audit retention. Keep the existing Render Cron Job (or trusted scheduler) invoking that endpoint on its normal schedule. The response includes a `retention` object with `organizations_processed` and `events_removed`; if retention fails, follow-up processing still completes and the response reports a retryable retention error.

An independently callable `GET /api/cron/retention` endpoint is also available for an authorized manual run using the same `Authorization: Bearer <CRON_SECRET>` header.

The job never deletes leads, tasks, conversations, messages, knowledge sources, WhatsApp connections or other workspace records.
