# Multi-institute WhatsApp connections

## Security model

Each institute connection is stored in `classpilot.whatsapp_connections`, keyed by the Meta phone-number ID. The WABA ID is retained and checked alongside it when processing webhook events. A phone-number ID can belong to only one institute.

Access tokens are encrypted in the application using AES-256-GCM before being written to Supabase. The 32-byte encryption key is stored only in the hosting provider's server-side environment as `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`. It must never use a `NEXT_PUBLIC_` prefix, enter source control, or be logged. Generate a fresh key for the production environment and store a secure recovery copy in an approved secrets manager. Losing the key makes stored tokens unrecoverable.

The database table has RLS enabled and forced, no policies for normal users, and no grants to `anon` or `authenticated`. Only service-role RPCs can create, read or disconnect connections. Application routes must authenticate the institute membership and owner/admin role before invoking any service-role operation. The secret API key must be sent only in the `apikey` header; it is not a JWT.

## Migration

1. Back up the Supabase database.
2. Apply `database/007_whatsapp_credential_vault.sql` after migrations 003–006.
3. Set `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY` in Render to a base64-encoded 32-byte random value.
4. Keep the existing test integration unchanged until the multi-institute webhook and outbound paths have passed isolation tests.

## Current scope

This migration and the server-only AES-256-GCM utility establish the credential vault. They do not yet connect Meta Embedded Signup, add the settings UI, route inbound webhooks by phone-number ID, or send outbound messages from stored credentials. Those are separate steps and must be implemented before onboarding customer numbers.

## Required verification before production

- Authenticated users, including owners and admins, cannot read the credential table or call service-only RPCs.
- A connection cannot be reassigned to a different organization by upserting the same phone-number ID.
- Ciphertext differs from the plaintext token and tampering fails authentication.
- Webhook routing requires both the mapped phone-number ID and matching WABA ID.
- Outbound sending verifies the active organization owns the connection and checks the WhatsApp 24-hour service window/template rules.
- Token revocation/disconnection prevents future sends; logs never include tokens, message bodies or phone numbers.
- Test two organizations and attempt cross-tenant reads, writes, webhook delivery and sends.
