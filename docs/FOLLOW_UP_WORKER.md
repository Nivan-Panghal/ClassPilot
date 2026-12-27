# Follow-up worker deployment

The follow-up queue is durable in Supabase. Tasks created or updated in the workspace are scheduled for 9:00 AM India Standard Time on their due date. Enabled **Lead created** rules can also create follow-up tasks automatically.

## Required server environment

- `CRON_SECRET`: generate a random secret of at least 32 characters. Keep it server-side only.
- Existing Supabase URL and server-side secret/service-role key used by the webhook admin RPCs.

## Database setup

Apply migrations in order. If migration 009 is already installed, also apply `database/011_follow_up_retry_recovery.sql`. Migration 011 safely replaces the existing scheduling and claim functions; it does not require a new environment variable.

## Render Cron Job

After applying the database migrations, create a Render Cron Job using the same repository and production environment as the web service:

- Build command: `npm ci && npm run build`
- Start command: not used for a cron job.
- Schedule: every 5 minutes.
- Command: `curl --fail --silent --show-error -H "Authorization: Bearer $CRON_SECRET" "$APP_BASE_URL/api/cron/follow-ups"`

Set `APP_BASE_URL` to the deployed ClassPilot origin. Keep `CRON_SECRET` and Supabase server keys private. The worker processes up to 25 due jobs per run, uses atomic database claiming, and retries transient failures with bounded backoff. Jobs abandoned during their final retry are marked failed on the next worker pass instead of remaining locked forever.

Reminders currently appear in the institute workspace notification bell. This stage does not send email or WhatsApp messages; outbound notifications require a separately configured provider and, for WhatsApp, approved templates/consent where applicable.
