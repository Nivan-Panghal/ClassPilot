# Environment setup

Install Node.js 22.14 or newer, then run \`npm ci\` and \`npm run dev\`. Without a database URL the app uses local SQLite.

## Connect a development PostgreSQL database

1. In your Supabase SQL Editor, run \`database/002_workspace_documents.sql\`.
2. Copy the Supabase Session pooler connection string from the project dashboard.
3. Set it as \`DATABASE_URL\` in your local \`.env.local\`. Keep it private.
4. Restart the app.

The current document store holds one workspace and has no account signup or multi-institute access. Use fictional data only.

## WhatsApp development webhook

The development-only webhook requires these server-side variables:

- \`META_APP_ID\`
- \`META_APP_SECRET\`
- \`META_GRAPH_API_VERSION\`
- \`WHATSAPP_WEBHOOK_VERIFY_TOKEN\`
- \`WHATSAPP_TEST_WABA_ID\`
- \`WHATSAPP_TEST_PHONE_NUMBER_ID\`
- \`WHATSAPP_TEST_ACCESS_TOKEN\`
- \`WHATSAPP_TEST_RECIPIENT_PHONE\`

Never expose these values in client-side code. Keep the local \`.env.local\` out of Git. The webhook verify token is a random secret you choose and configure identically in the hosting environment and Meta dashboard.

For Render, configure the same required variables in the Web Service's Environment settings. Also configure \`DATABASE_URL\` to a persistent PostgreSQL database and apply \`database/002_workspace_documents.sql\` before receiving events. Follow \`docs/WHATSAPP_INTEGRATION.md\` and \`docs/DEPLOYMENT.md\`.

The test access token is temporary. Regenerate it in Meta API Setup when it expires. Do not put secrets in documentation, commit messages, screenshots or support requests.

## Other services

The OpenAI API is not connected in this development webhook slice. Supabase Auth, multi-tenant RLS and customer Embedded Signup remain planned work.

Use fictional data while development and review are incomplete.
