# Environment setup

Install Node.js 22.14 or newer, then run `npm ci` and `npm run dev`. Without a database URL the app uses local SQLite.

## Connect a development Supabase project

1. In the Supabase SQL Editor, run `database/002_workspace_documents.sql`. The app does not use the tables in the earlier relational draft yet.
2. In the project dashboard, open **Connect** and copy the Session pooler connection string. See the [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres).
3. Create `.env.local` in the project root and set `DATABASE_URL` to that connection string with the project database password filled in. Keep this file local and do not send its contents in chat.
4. Restart `npm run dev` and open http://localhost:3000. On a fresh database, the institute setup form opens. Enter institute details and add programs, FAQs and tasks.

The connection has not been verified against a live Supabase project. This development store holds one workspace and has no account signup or multi-institute access. Use fictional data only. The earlier SQL draft and this store are not a production migration.

## Other integrations

The other entries in `.env.example` are reserved for future work and are not consumed by the app. OpenAI and WhatsApp are not required for local setup.

## Founder accounts

- Supabase project for the future PostgreSQL and account infrastructure.
- OpenAI API project when real model calls are needed. Usage may incur charges.
- Meta Business portfolio and WhatsApp Business account for future WhatsApp integration. Each institute will need its own business connection. Meta review and permissions may be required.
- Hosting account for a future staging deployment.

Use fictional data while development and review are incomplete. Review privacy, consent, contracts and handling of student information with appropriate professional support before onboarding real institutes.
