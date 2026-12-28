# Render deployment

ClassPilot is a Next.js server application. Deploy it as a Render Web Service, not a static site.

## Web Service

- Runtime: Node
- Node version: 22.14 or newer
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`

Configure the Supabase URL, publishable key and server-only `SUPABASE_SECRET_KEY` as described in [environment setup](ENVIRONMENT_SETUP.md). Also configure the required AI, WhatsApp encryption, Meta webhook and rate-limit variables for the features enabled in the deployment.

Never put `SUPABASE_SECRET_KEY`, Meta secrets, WhatsApp access tokens, `CRON_SECRET` or encryption keys in `NEXT_PUBLIC_*` variables or source control.

## Scheduled follow-ups and audit retention

Keep one trusted Render Cron Job (or equivalent scheduler) calling the follow-up endpoint every five minutes:

`GET https://<your-service-host>/api/cron/follow-ups`

Send the header:

`Authorization: Bearer <CRON_SECRET>`

Use the same secret configured on the Web Service; it must be at least 32 characters. The worker processes due follow-up jobs and automatically runs audit retention. No separate retention scheduler is required.

Apply `database/009_durable_follow_up_jobs.sql`, `database/010_automated_audit_retention.sql`, and `database/011_follow_up_retry_recovery.sql` after their prerequisites and only if the relevant objects/functions are not already installed. Migration 011 replaces scheduling/claim functions introduced by 009; it does not add a new environment variable. See [migration inventory](MIGRATIONS.md).

## WhatsApp webhook

Configure the Meta callback as:

`https://<your-service-host>/api/webhooks/whatsapp`

Set the same `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in Render and Meta. Subscribe the app to the relevant WABA and the `messages` webhook field. Each institute's WhatsApp connection is stored separately in its tenant workspace/credential vault.

The current onboarding flow uses manually supplied WABA, phone-number and access-token details. Embedded Signup, Meta app review and advanced permission approval are not included in this deployment setup.

## Release status

Automated CI covers TypeScript, lint, unit/integration tests, the webhook test suite and a production build. A green CI run does not prove live Meta delivery, scheduled-job execution, backup restoration, billing, monitoring or production isolation. Complete [the launch checklist](LAUNCH_CHECKLIST.md), then the final live end-to-end and operational review before onboarding real institutes or storing live student data.
