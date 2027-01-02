# Environment setup

Use Node.js 22.14 or newer.

## Local development

```sh
npm ci
npm run dev
```

The deployed application uses Supabase Auth and tenant-scoped Postgres workspaces. It does not use the old single-workspace SQLite/document-store setup as its production data source.

## Supabase

Set these values in the local `.env.local` and in the Render Web Service environment:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public/publishable API key used with Supabase Auth |
| `SUPABASE_SECRET_KEY` | Server-only secret API key for privileged database RPCs and scheduled jobs |

The secret key must remain server-side. Never prefix it with `NEXT_PUBLIC_`, expose it to browser code, commit it, or paste it into support messages. Supabase's modern `sb_secret_...` key replaces the legacy `service_role` JWT for server-side access. The app retains a legacy environment-variable fallback for migration compatibility, but new deployments should configure `SUPABASE_SECRET_KEY`.

## Sign-in providers

Email and password work with Supabase Auth's email provider. For Google sign-in, enable the Google provider in Supabase Authentication and add `<app origin>/auth/callback` to the allowed redirect URLs (also for local development).

## Other server-side services

Configure only the integrations enabled for your deployment:

- `AI_PROVIDER=cloudflare`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and optional `CLOUDFLARE_AI_MODEL` for AI reply drafts.
- `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`: base64-encoded random 32-byte key used to encrypt each institute's WhatsApp access token.
- `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_API_VERSION` and `WHATSAPP_WEBHOOK_VERIFY_TOKEN` for Meta webhook verification and WhatsApp operations.
- `CRON_SECRET`: at least 32 random characters. The scheduled request must send `Authorization: Bearer <CRON_SECRET>`.
- `PUBLIC_ENQUIRY_RATE_LIMIT_SECRET`: server-only secret used to protect public enquiry submissions.
- `NEXT_PUBLIC_APP_URL`: canonical public app URL. Used for Google sign-in redirects, invitation links and the public enquiry origin check.
- `KURSOFLOW_BILLING_ADMIN_EMAILS`: comma-separated emails allowed to use `/admin/billing`.

Keep every secret in the host's secret/environment settings. Do not share secret values in chat, screenshots, issue trackers or source control.

## WhatsApp setup

Each institute connects its own WhatsApp Business account and phone number from Workspace → Connections. The app encrypts the supplied access token before storing it. The older `WHATSAPP_TEST_*` variables are retained only for the pinned development webhook compatibility path; they are not the per-institute connection configuration.

Meta app review, advanced permissions and Embedded Signup are separate Meta onboarding requirements. The current manual connection flow does not remove those requirements for production onboarding.

## Database migrations

Read [the migration inventory](MIGRATIONS.md) before applying SQL. Apply migrations only after checking their prerequisites and whether the objects already exist. The durable follow-up worker requires migration 009. Automatic audit retention requires migration 010 after 009. Billing requires migration 013. Migration 014 is needed for agent and manager saves and for the billing page.

## Quality checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:smoke
```

CI runs these checks for pull requests. A passing CI run does not replace the final live end-to-end verification against a configured institute and Meta account.


### Product name in authentication emails

Sign-up and team-invitation requests include the shared product name as user metadata (product_name). If customizing Supabase Auth email templates, use that metadata value for the product label rather than hard-coding a second name. The sender address, sender domain and email template design are still configured in the Supabase email provider; they are not changed by the app code.
