# System architecture

KursoFlow is a Next.js App Router application. Internal names (package, database functions, schema, cookies prefixed `cp_`) still use the earlier name, ClassPilot.

## Components

- **Pages and components** (`src/app`, `src/components`): server components load the tenant workspace; client components render it.
- **Server actions** (`src/app/*actions.ts`): validate input, check the session and role, and persist changes.
- **Route handlers:** `/auth/google`, `/auth/callback`, `/api/public/enquiries`, `/api/webhooks/whatsapp`, `/api/cron/follow-ups`, `/api/cron/retention`, `/api/health`.
- **Proxy** (`src/proxy.ts`): refreshes Supabase sessions.
- **Supabase:** Auth, plus Postgres reached through PostgREST RPCs and, for billing, tables.
- **External services:** Meta WhatsApp Cloud API and Cloudflare Workers AI.
- **Hosting:** Render ([deployment](DEPLOYMENT.md)).

## Data access

Each institute has one JSON workspace document. `src/lib/store.ts` reads it and writes it back with an `updated_at` check, retrying on conflict. Signed-in requests use the user's token; the webhook and follow-up worker use service-role RPCs. See [database design](DATABASE_DESIGN.md).
