# WhatsApp integration status

## Development test integration

The app now includes a development-only Meta webhook endpoint at \`/api/webhooks/whatsapp\`.

The endpoint:
- Verifies Meta's GET webhook challenge using \`WHATSAPP_WEBHOOK_VERIFY_TOKEN\`.
- Verifies POST signatures using the original request body and \`META_APP_SECRET\`.
- Accepts events only for the configured \`WHATSAPP_TEST_WABA_ID\` and \`WHATSAPP_TEST_PHONE_NUMBER_ID\`.
- Parses incoming messages and message status updates.
- Deduplicates provider events and messages.
- Persists accepted events and incoming messages in the existing workspace document store.
- Creates or reuses a WhatsApp lead and conversation for incoming test messages.

This is an internal single-workspace development integration. It is not customer onboarding, multi-tenant messaging, or production credential management.

## Required server environment

- \`META_APP_ID\`: ClassPilot Meta Developer App ID.
- \`META_APP_SECRET\`: Meta App Secret, server-only.
- \`META_GRAPH_API_VERSION\`: Graph API version for future outbound API calls.
- \`WHATSAPP_WEBHOOK_VERIFY_TOKEN\`: long random secret chosen by the operator and entered identically in Meta's webhook settings.
- \`WHATSAPP_TEST_WABA_ID\`: the explicitly authorized Meta test WABA ID.
- \`WHATSAPP_TEST_PHONE_NUMBER_ID\`: the test phone number ID from the Meta API Setup screen.
- \`WHATSAPP_TEST_ACCESS_TOKEN\`: temporary test access token, server-only.
- \`WHATSAPP_TEST_RECIPIENT_PHONE\`: verified test recipient in international format; never log it.

The route also accepts the earlier \`META_WEBHOOK_VERIFY_TOKEN\`, \`WHATSAPP_DEV_WABA_ID\`, and \`WHATSAPP_DEV_PHONE_NUMBER_ID\` names as compatibility fallbacks.

## Meta setup

1. Deploy the app to a public HTTPS host.
2. Set the server environment variables privately in the hosting provider.
3. Configure the Meta callback as \`https://<deployed-host>/api/webhooks/whatsapp\`.
4. Enter the exact same \`WHATSAPP_WEBHOOK_VERIFY_TOKEN\` value in Meta.
5. Verify and save the callback.
6. Subscribe the app to the test WABA using Meta's supported \`/{WABA-ID}/subscribed_apps\` endpoint. This is an explicit operator action and is not run automatically by the app.
7. Subscribe to the \`messages\` webhook field.
8. Use Meta's dashboard-generated test events to verify POST signature handling and event parsing.

The founder previously reported that an outgoing test message was sent successfully in Meta API Setup. This repository integration has not yet performed a live Graph API send.

## Persistence and acknowledgement

The endpoint writes accepted events into the existing workspace store before responding. On Render, configure \`DATABASE_URL\` to a persistent PostgreSQL database and apply \`database/002_workspace_documents.sql\`. Production mode rejects webhook ingestion if \`DATABASE_URL\` is absent because Render's local filesystem is not durable.

This first development slice processes events synchronously inside the database transaction. A separate durable job queue and retry worker are still required before production-scale messaging.

## Known limitations

- Meta app is in Development mode. App review, advanced permissions, publication state and Meta's current test-mode restrictions affect which webhook events Meta delivers.
- The app is still single-workspace and has no authenticated organization membership system.
- This endpoint is restricted to one configured test WABA and one configured test phone number.
- Per-customer Embedded Signup, token lifecycle, encrypted per-organization credentials, outbound messaging, templates, consent and multi-tenant routing remain outstanding.
- The WhatsApp setup screen continues to display customer connection as unavailable; this internal test webhook does not mark an institute's production channel as connected.
