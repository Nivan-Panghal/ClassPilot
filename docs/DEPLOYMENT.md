# Deployment status

The current app is a single-workspace development application. Do not use it with real institute/student data or claim it is production-ready.

## Render staging

Use a Render Web Service, not a static site, because the application needs Next.js server routes.

- Runtime: Node
- Build command: \`npm ci && npm run build\`
- Start command: \`npm start\`
- Health check path: \`/api/health\`

Set a persistent PostgreSQL \`DATABASE_URL\` before enabling webhook ingestion. Apply \`database/002_workspace_documents.sql\` to the target database first. Do not rely on Render's ephemeral local filesystem for workspace or webhook state.

Set all Meta credentials through Render's Environment settings. Never commit \`.env.local\` or paste secrets into issue trackers.

After deployment, configure Meta's callback as:

\`https://<your-render-service>.onrender.com/api/webhooks/whatsapp\`

The domain is assigned by Render and must be copied from the actual service dashboard.

## Current release limitations

- No account authentication or multi-organization isolation.
- No production Supabase Auth/RLS implementation.
- WhatsApp integration currently supports only one configured development test WABA/phone number.
- Meta app review, advanced permissions and production onboarding remain outstanding.
- Run typecheck, lint, tests and production build before deployment. Use fictional data for staging.
