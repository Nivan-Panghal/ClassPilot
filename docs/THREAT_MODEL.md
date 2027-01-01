# KursoFlow threat model

## Assets

- Student and guardian enquiry details, conversations and admissions notes.
- Institute-specific course information, team membership and automation rules.
- WhatsApp credentials, webhook verification material and scheduled-job credentials.
- Audit history and workspace exports.

## Trust boundaries

- Browser to Next.js server actions and route handlers.
- Next.js server to Supabase Auth and PostgREST.
- Supabase authenticated role to tenant-scoped database functions and row-level security.
- Meta webhook requests to the server-side webhook verifier and tenant router.
- Scheduled workers to service-role-only database RPCs.

## Principal threats and controls

| Threat | Controls in the current implementation | Remaining verification |
| --- | --- | --- |
| Cross-institute data access | Membership-derived tenant context, RLS, organization-scoped RPCs and role-checked workspace writes | Automated two-tenant negative tests against every RPC and table |
| Forged organization selection | Active-organization cookie is checked against the authenticated membership list | Exercise stale, malformed and unauthorized cookie values |
| Privilege escalation | Database role checks on workspace and team RPCs; owner cannot be demoted or removed; admins cannot administer other admins | Verify every server action and direct PostgREST call against the full role matrix |
| Invitation abuse | Validated email/role, seven-day expiry, revocation, confirmed-email acceptance and owner-only admin invitations | Test expired, revoked, duplicate, changed-email and concurrent acceptance cases |
| Secret exposure | Server-only environment variables and encrypted institute WhatsApp credentials | Review deployment configuration, logs and build artifacts |
| Forged or replayed webhooks | Signature verification, event deduplication and per-phone tenant routing | Verify replay and malformed-signature behavior with provider fixtures |
| Unauthorized billing changes | Server-side administrator email allowlist; billing tables granted to `service_role` only | Review who is listed; test non-admin access |
| Audit tampering or omission | Team lifecycle audit events are appended in database triggers; retention cleanup is service-role-only | Review all other sensitive actions for audit coverage and test retention boundaries |

## Production gate

The controls above describe intended safeguards, not proof of a completed independent security assessment. Complete automated tenant-isolation and permission-matrix tests, provider configuration review, backup/restore verification and an independent security review before processing real institute or student data.
