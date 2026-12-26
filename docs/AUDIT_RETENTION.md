# Automated audit retention

The application exposes `GET /api/cron/retention` for a daily scheduled call.

## Required server environment

- `CRON_SECRET`: at least 32 characters; send it as `Authorization: Bearer <secret>`.
- `SUPABASE_SERVICE_ROLE_KEY`: legacy service-role JWT required by the database function's `auth.role() = 'service_role'` check. Keep it server-side only.
- `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`).

Do not use the opaque `SUPABASE_SECRET_KEY` in place of the service-role JWT for this RPC: opaque secret API keys do not set the JWT service_role claim.

## Database migration

Apply `database/010_automated_audit_retention.sql` after migration 009. It creates a SECURITY DEFINER function restricted to the Supabase service role. The function locks and processes each organization workspace, applies that institute's 90/180/365-day policy (180 days by default), removes only expired `auditEvents`, and writes a system audit event for the cleanup.

## Scheduler

Configure a daily Render Cron Job (or another trusted scheduler) to send:

```http
GET https://<your-render-service>/api/cron/retention
Authorization: Bearer <CRON_SECRET>
```

Run it once daily during a quiet period. A successful response reports the number of organization workspaces processed and audit events removed. A missing/incorrect secret returns 401. Database or configuration failures return 503; check server logs and retry the scheduled run.

This job never deletes leads, tasks, conversations, messages, knowledge sources, WhatsApp connections or other workspace records.
