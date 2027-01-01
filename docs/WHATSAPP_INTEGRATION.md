# WhatsApp integration

## Current implementation

KursoFlow supports per-institute WhatsApp Business connections. Each institute connects its own WABA and phone number from Workspace → Connections. The setup form verifies the Meta access token and required scopes, verifies the phone number belongs to the WABA, then encrypts the token before storing it in the institute's credential vault.

The app includes:
- Signed Meta webhook verification and phone-number/WABA tenant routing.
- Inbound WhatsApp messages creating or updating institute leads and conversations.
- Outbound free-form replies using the institute's saved connection.
- The WhatsApp 24-hour customer service window check.
- On-demand connection health checks and optional quality-rating display.
- Sent, delivered, read and failed message states from Meta status webhooks.

## Server environment

- `META_APP_ID`: KursoFlow Meta Developer App ID.
- `META_APP_SECRET`: Meta App Secret, server-only.
- `META_GRAPH_API_VERSION`: Graph API version used for Meta requests.
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`: long random secret entered identically in Meta webhook settings.
- `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`: base64-encoded random 32-byte AES-256-GCM key, server-only.
- Supabase URL and server-side service credentials for protected connection and webhook RPCs.

Never expose access tokens, Meta app secrets, Supabase service credentials or the encryption key in browser code, `NEXT_PUBLIC_` variables, logs or source control.

The older `WHATSAPP_TEST_*` environment variables remain only as a narrowly pinned development webhook compatibility bridge. Outbound messaging now uses the active institute connection stored in Supabase.

## Meta webhook setup

1. Deploy the app to a public HTTPS host.
2. Configure the callback as `https://<deployed-host>/api/webhooks/whatsapp`.
3. Enter the same `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in Meta.
4. Verify and save the callback.
5. Subscribe the app to the institute's WABA by hand (the app does not do this) using Meta's supported `/{WABA-ID}/subscribed_apps` endpoint.
6. Subscribe to the `messages` webhook field.

## Onboarding limitations

- Connection onboarding currently uses a manually supplied Meta system-user access token, WABA ID and phone-number ID. Embedded Signup is not included.
- Tokens are not refreshed automatically; reconnect when a token expires or is revoked.
- Health checks are initiated by an owner/admin and are not continuous monitoring.
- Approved template sending, automated consent capture, campaign/bulk messaging and template management are not included.
- Free-form replies are blocked after the 24-hour customer service window.
- Meta app mode, app review and permission approval determine which real customer accounts can be connected.
- Live Meta delivery and cross-tenant isolation still require the final end-to-end production test.
