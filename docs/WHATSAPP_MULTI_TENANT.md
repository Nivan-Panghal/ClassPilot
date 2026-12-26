# Multi-institute WhatsApp operations

## Connection model

Each institute connects its own WhatsApp Business Account (WABA) and phone number from Workspace → WhatsApp setup (also available under Integrations). An institute owner or admin supplies the WABA ID, phone-number ID and a Meta access token. ClassPilot verifies that the token belongs to the configured Meta app, checks the WhatsApp management and messaging scopes, and confirms that the phone number belongs to the WABA.

This is a manual-token onboarding flow. Meta Embedded Signup and automatic token renewal are not implemented. Use a dedicated Meta system-user token with only the required WhatsApp permissions, and reconnect the number when the token expires or is revoked.

## Credential security

- Tokens are encrypted in the application using AES-256-GCM before being written to Supabase.
- The 32-byte key is stored only in the hosting provider's server-side environment as `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`.
- Never use a `NEXT_PUBLIC_` prefix, commit the key, or log tokens.
- Keep a secure recovery copy. Losing the key makes stored tokens unrecoverable.
- The credential table has RLS enabled and forced, no policies for normal users, and no grants to `anon` or `authenticated`. Only server-side service-role RPCs access credentials.
- The settings UI never returns or displays saved access tokens.

## Operations

- **Connection health:** an owner/admin can run Check health to call Meta using the saved token. ClassPilot reports whether Meta can read the phone-number profile and, when returned by Meta, its quality rating. This is an on-demand check, not continuous monitoring.
- **Inbound routing:** signed webhook events are routed by phone-number ID and accepted only when the WABA ID also matches the stored mapping.
- **Outbound replies:** messages are sent from the active institute connection associated with the conversation. Inbound conversations store their phone-number ID, so multiple numbers within one institute remain separated.
- **Delivery receipts:** webhook updates are reflected as sent, delivered, read or failed states in the inbox. Status events that arrive before the outbound message is saved are temporarily retained in the workspace document and reconciled when the send is recorded.
- **Service window:** free-form replies are limited to WhatsApp's 24-hour customer service window. Approved template sending is not yet implemented.

## Required server configuration

- `META_APP_ID` and `META_APP_SECRET`: ClassPilot Meta Developer App credentials; server-only.
- `META_GRAPH_API_VERSION`: configured Graph API version.
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`: long random value shared with the Meta webhook configuration.
- `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`: base64-encoded random 32-byte key; server-only.
- Supabase URL and server-side service credentials used by the protected RPCs.

The secret API key is sent only in the `apikey` header; it is not a JWT. Where the database RPC checks `auth.role() = 'service_role'`, verify the selected Supabase key type works with the deployed Supabase gateway. The legacy service-role JWT is the known-compatible fallback if a new secret API key does not provide the expected role claim.

## Database

The credential vault and routing functions are defined in:
- `database/007_whatsapp_credential_vault.sql`
- `database/008_whatsapp_webhook_routing.sql`

Apply these migrations in order after the tenant foundation migrations. Stage 5 introduces no additional migration.

## Before production onboarding

- Verify that owners, admins, agents and unauthenticated users cannot read credentials or call service-only RPCs.
- Verify that a phone-number ID cannot be reassigned to another organization.
- Verify ciphertext differs from plaintext and tampering fails authentication.
- Verify webhook routing requires both the mapped phone-number ID and matching WABA ID.
- Verify outbound sends use the connection belonging to the active organization and correct conversation number.
- Verify token revocation/disconnection prevents future sends.
- Test two organizations and attempt cross-tenant reads, writes, webhook delivery and sends.
- Configure lawful opt-in/consent capture, approved templates, retention and support processes before production-scale outreach.
