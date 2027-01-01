# Security controls and review status

KursoFlow uses authenticated Supabase sessions and resolves the active institute from the signed-in user's memberships. The active-organization cookie is only a preference: server-side membership lookup determines the effective organization and role.

## Current controls

- Tenant workspace reads and writes are scoped to the authenticated membership and protected by row-level security and checked RPCs.
- Workspace writes enforce role-specific mutable fields in the database, not only in the UI.
- Team administration RPCs check the caller's membership and role, protect the owner account, and prevent admins from changing or removing other administrators.
- Invitation acceptance is granted only after Supabase Auth confirms the invited email. Pending invitations expire after seven days and can be revoked.
- Team invitation and membership lifecycle changes are recorded in the tenant audit history by database triggers. The history is capped at the most recent 2,000 events per workspace and remains subject to the configured retention policy.
- Billing actions require a signed-in email listed in `KURSOFLOW_BILLING_ADMIN_EMAILS`; billing tables are granted only to `service_role`.
- Google sign-in uses the PKCE flow with a short-lived HTTP-only verifier cookie.
- WhatsApp credentials are stored encrypted per institute; webhook routing is server-side.
- Knowledge Hub import, review and deletion server actions require an authenticated owner, admin or manager; agent and unauthenticated calls are rejected before content processing.
- Server-only credentials must remain in the deployment environment and must never be exposed to browser code.

## Operational review still required

This is an implementation inventory, not an independent security certification. Before production use with real student data, complete an independent review of Supabase RLS and grants, Auth email/redirect configuration, deployment secrets, backup/restore, logging, rate limits, and provider webhook settings. Test the full invitation and role matrix in a non-production environment.


## Session and action boundary notes

- Sign-in and sign-up validate email/password inputs before calling Supabase Auth; institute creation validates the name and requires an authenticated session.
- Team invitations, member role changes/removal and invitation revocation require owner/admin roles, with database RPC authorization remaining authoritative.
- WhatsApp connection management requires owner/admin membership; connection IDs and payloads are validated before provider/storage calls.
- A temporary Supabase refresh failure (429/5xx) does not clear the user's cookies; invalid refresh credentials do.
