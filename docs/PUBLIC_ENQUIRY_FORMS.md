# Institute-specific public enquiry forms

## How it works

Each institute has a public form at `/enquire/{organization-id}`. The organization UUID is a public routing identifier, not an authentication secret. The form exposes only the institute name and programme names. Submissions are resolved server-side to exactly that organization and create a lead plus a Website conversation in its workspace.

## Security boundaries

- The browser never receives a Supabase secret/service-role key.
- Public institute lookup and submission RPCs are executable only by `service_role`; the app server calls them using the server-only key.
- The submission RPC verifies the organization exists and writes only to its workspace.
- The route requires a same-origin browser request, enforces an 8 KiB body limit, validates fields, includes a honeypot, and rate-limits each organization/IP pair to five submissions per minute.
- Only an HMAC of the proxy client IP is stored; raw IP addresses are not stored in the rate-limit table. On Render, the first `X-Forwarded-For` entry is used as the client address.
- The rate-limit HMAC secret is separate from the Supabase API key.

## Rollout

1. Back up Supabase.
2. Confirm migrations 003 and 004 have been applied.
3. Apply `database/006_tenant_public_enquiry_forms.sql`.
4. Set `NEXT_PUBLIC_APP_URL` to the exact deployed HTTPS origin (for example, your Render service URL or verified custom domain). The API rejects requests from any other origin.
5. Set `PUBLIC_ENQUIRY_RATE_LIMIT_SECRET` in Render to a randomly generated secret of at least 32 characters. Keep it server-only and do not commit or share it.
6. Deploy and copy the public form link from Workspace → Integrations.
7. Test one submission and confirm it appears only in that institute's Leads and Inbox.
7. Test invalid organization IDs, oversized requests, cross-origin requests, and more than five submissions from the same test IP within one minute.

The generic `/enquire` path only explains that an institute-specific link is required. Do not use it for customer traffic.
