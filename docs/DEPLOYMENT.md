# Render deployment

A Cloudflare Workers deployment is being prepared alongside Render: see [Cloudflare deployment](CLOUDFLARE_DEPLOYMENT.md).

KursoFlow is a Next.js server application. Deploy it as a Render Web Service, not a static site.

## Web Service

- Runtime: Node
- Node version: 22.14 or newer
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/api/health`

Configure the Supabase URL, publishable key and server-only `SUPABASE_SECRET_KEY` as described in [environment setup](ENVIRONMENT_SETUP.md). Also configure the required AI, WhatsApp encryption, Meta webhook and rate-limit variables for the features enabled in the deployment.

For billing administration, set `KURSOFLOW_BILLING_ADMIN_EMAILS` and see [billing](BILLING.md).

Never put `SUPABASE_SECRET_KEY`, Meta secrets, WhatsApp access tokens, `CRON_SECRET` or encryption keys in `NEXT_PUBLIC_*` variables or source control.

## Custom domain on Render

Use the final domain selected by the product owner; do not configure a provisional name.

1. Deploy the Web Service from the intended GitHub repository and production branch using the build/start commands above.
2. In the Render Dashboard, open the Web Service, go to **Settings → Custom Domains**, and add the exact hostname that will be the canonical app URL.
3. Render will display the DNS record type, name and target required for that service. Copy those exact values into the domain registrar's DNS panel. Do not reuse generic IP addresses or DNS targets from another Render service; the values shown for this service are authoritative.
4. Wait until Render reports the domain as verified and its TLS certificate is issued. Enable HTTPS redirection/Force HTTPS if offered for the service.
5. Set `NEXT_PUBLIC_APP_URL` in the Render Web Service environment to the canonical HTTPS origin (for example, `https://app.example.in`, replacing it with the domain actually selected), then redeploy.
6. In Supabase Authentication → URL Configuration, set the Site URL to that same canonical origin and add the exact production redirect URLs `https://<canonical-host>/login` and `https://<canonical-host>/auth/callback` (Google sign-in). Keep local/preview redirect URLs only where they are still needed.
7. Set the Meta WhatsApp webhook callback to `https://<canonical-host>/api/webhooks/whatsapp`; use the same verification token in Render and Meta.
8. Confirm the scheduled Render Cron Job calls `https://<canonical-host>/api/cron/follow-ups` every five minutes with the configured bearer secret.
9. Verify `https://<canonical-host>/api/health`, sign-in, sign-out, invitation links, public enquiry forms, webhook verification and redirects over HTTPS.

DNS propagation and certificate issuance are external-provider steps. A green build cannot verify them. Do not publish a domain or invite institutes until the actual hostname, DNS, HTTPS and Supabase redirect settings have been checked.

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


## Operations and recovery

Use the [production operations runbook](PRODUCTION_OPERATIONS.md) to configure monitoring, respond to incidents, rehearse backup restoration and verify live integrations. These activities require access to the actual Render, Supabase, Meta and AI provider accounts; they are not performed by a successful GitHub build.
