# Institute-specific public enquiry forms

## How it works

Each institute has a public form at `/enquire/{organization-id}`. The organization UUID is a public routing identifier, not an authentication secret. The form exposes only the institute name and programme names. Submissions are resolved server-side to exactly that organization and create a lead plus a Website conversation in its workspace.

The Connections page also generates an institute-specific website widget snippet. The generated script includes the organization ID and opens the same public form in an iframe. Each institute must use its own generated snippet; the generic `/enquire` route is only an explanation page and is not a working destination for the widget.

## Security boundaries

- The browser never receives a Supabase secret/service-role key.
- Public institute lookup and submission RPCs are executable only by `service_role`; the app server calls them using the server-only key.
- The submission RPC verifies the organization exists and writes only to its workspace.
- The route requires the configured same-origin browser request, enforces an 8 KiB body limit, validates fields, includes a honeypot, and rate-limits each organization/IP pair to five submissions per minute.
- Only an HMAC of the proxy client IP is stored; raw IP addresses are not stored in the rate-limit table. On Render, the first `X-Forwarded-For` entry is used as the client address.
- The rate-limit HMAC secret is separate from the Supabase API key.
- The organization UUID in a form URL or embed snippet is not an access credential. The public endpoints return only public institute details and accept validated enquiry fields.

## Database migration note

The repository contains two historical scripts whose filenames begin with `006_`: `006_team_invitations_and_membership.sql` and `006_tenant_public_enquiry_forms.sql`. They are independent additions with different prerequisites, not interchangeable versions of one migration. The team migration follows `005_role_enforced_workspace_writes.sql`; the public enquiry migration follows tenant migrations `003` and `004`. Do not rename or blindly replay an already-applied script. See [MIGRATIONS.md](MIGRATIONS.md) for the migration inventory and rollout guidance.

## Rollout

1. Back up Supabase.
2. Confirm tenant migrations 003 and 004 have been applied.
3. Apply `database/006_tenant_public_enquiry_forms.sql` once if its rate-limit table and public enquiry RPCs are not already present. It is independent of the team-invitations migration.
4. Set `NEXT_PUBLIC_APP_URL` to the exact deployed HTTPS origin (for example, your Render service URL or verified custom domain). The API rejects requests from any other origin.
5. Set `PUBLIC_ENQUIRY_RATE_LIMIT_SECRET` in Render to a randomly generated secret of at least 32 characters. Keep it server-only and do not commit or share it.
6. Deploy the app, then copy the public form link or generate the website widget snippet from Workspace → Connections.
7. Add the generated snippet to the institute website, then submit one test enquiry and confirm it appears only in that institute's Enquiries and Messages.

The generated widget snippet is bound to one institute. If the institute changes, generate a new snippet from that institute's workspace.
