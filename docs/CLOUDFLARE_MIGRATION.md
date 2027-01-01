# KursoFlow Cloudflare Workers migration

This is a staged hosting migration. Render remains the production host until the Cloudflare preview and release checklist pass.

## Architecture

- Next.js 16 runs on Cloudflare Workers through the OpenNext Cloudflare adapter.
- Supabase remains the authentication, database, and tenant-data provider.
- Meta WhatsApp remains the messaging provider. Its webhook URL is unchanged until the production cutover.
- AI provider configuration remains external and is supplied through Worker secrets.
- Cloudflare Cron Triggers will replace the current Render scheduled invocation only at cutover.

## Prerequisites

1. Add `kurso.in` to the Cloudflare account and activate it.
2. Before changing GoDaddy nameservers, copy and verify all existing DNS records, including mail-related MX/TXT records and current Render records.
3. Keep the current Render service and its cron schedule active while building and testing the Cloudflare preview.
4. Do not place credentials in this repository.

## Install and build

Use Node.js 22.14 or newer. The adapter and Wrangler are installed in CI without changing the application's existing lockfile:

```bash
npm ci
npm install --no-save --package-lock=false @opennextjs/cloudflare@1.21.2 wrangler@4
npm run typecheck
npm run cf:build
npm run cf:preview
```

The preview runs the built Worker in Wrangler's local Workers runtime. It is not a production deployment.

## Worker secrets and variables

Configure the existing production values as encrypted Worker secrets in the Cloudflare dashboard or with Wrangler secrets. At minimum, inventory and configure every variable used by the application, including:

- `NEXT_PUBLIC_APP_URL` = `https://flow.kurso.in`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the currently used publishable/anon key variable)
- `SUPABASE_SECRET_KEY`
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
- `META_APP_SECRET`
- `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`
- `CRON_SECRET`
- Existing AI provider keys and any other variables documented in `.env.example`

Use Worker variables for non-secret configuration and encrypted secrets for credentials. Never copy secret values into Wrangler config, source files, GitHub commits, or chat.

## Cron migration

The custom Worker exposes a `scheduled()` handler that invokes the existing authenticated `/api/cron/follow-ups` route internally.

The Wrangler config deliberately has no active cron schedule yet. At the production cutover:

1. Confirm the Cloudflare Worker has the `CRON_SECRET` secret.
2. Add `"*/5 * * * *"` to `triggers.crons` in `wrangler.jsonc`.
3. Deploy the Worker and verify the Cron Trigger appears in Cloudflare.
4. Disable the existing Render cron schedule at the same cutover, not before.
5. Verify follow-up processing and audit-retention results in Worker logs.

Do not activate both Render and Cloudflare schedules at the same time. The cron expression runs every five minutes in UTC.

## Production cutover checklist

Do not change DNS or Meta webhook settings until all preview checks pass:

- Cloudflare build and Worker preview succeed.
- Login, logout, session refresh, Google OAuth and redirect cookies work.
- Workspace switching and owner/admin/manager/agent authorization work.
- Public enquiry submission and website embedding work.
- WhatsApp webhook GET verification and signed POST processing work.
- Outbound WhatsApp send and message-status updates work.
- WhatsApp credential encryption/decryption works in the Worker runtime.
- Knowledge Hub upload, extraction, retrieval and AI-assisted answers work, including PDF cases.
- Follow-up processing and audit-retention cleanup work through a local scheduled-event test.
- Production secrets are configured without exposing them.
- Cloudflare custom hostname and TLS are active.
- A rollback path to the still-running Render deployment is available.

## DNS and provider changes at cutover

1. Add `flow.kurso.in` as the Worker's custom domain in Cloudflare.
2. Verify the Worker serves the production application over HTTPS.
3. Update Supabase Auth Site URL and redirect URLs only if the callback origin changes. The intended application origin remains `https://flow.kurso.in`.
4. Update the Meta webhook callback only if the production hostname or route changes. The intended callback remains `https://flow.kurso.in/api/webhooks/whatsapp`.
5. Disable Render's scheduled cron after Cloudflare's schedule is verified.
6. Keep Render available for rollback until production acceptance is complete.

## Important runtime limits

Workers have a 128 MB memory limit per isolate. The Free plan has a 10 ms CPU limit per HTTP request and Cron Trigger. The Paid plan provides a 30-second default CPU limit, configurable up to five minutes for supported invocations. Measure CPU and memory on dashboard rendering, webhook processing, PDF extraction, and scheduled work before production. See the official [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [OpenNext adapter](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) documentation.
