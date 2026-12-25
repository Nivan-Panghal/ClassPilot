# Tenant-aware runtime rollout

## What this release changes

The app uses Supabase Auth sessions and authenticated organization membership for private workspace access. Workspace reads and writes use public-schema RPC functions that run with the caller's privileges and retain the RLS policies in `classpilot`. Optimistic concurrency checks prevent silent last-write-wins updates.

The legacy `classpilot.workspace_documents/default` row is not read or written after this cutover. It remains in the database for controlled data recovery and migration.

## Required Supabase SQL

1. Take a database backup.
2. Confirm `database/003_tenant_isolation.sql` has already been applied.
3. Run `database/004_tenant_runtime_rpc.sql` in the Supabase SQL Editor.
4. Run `database/005_role_enforced_workspace_writes.sql` in the Supabase SQL Editor to enforce role-specific write permissions and revoke direct workspace-table mutations.
5. Confirm the internal `classpilot` schema remains unexposed to PostgREST; the RPC wrappers are in the default `public` schema.
6. Keep RLS enabled. Never expose the service-role/secret key in browser code.

## Render environment

Set:

- `NEXT_PUBLIC_SUPABASE_URL`: project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: project publishable/anon key.
- `SUPABASE_SECRET_KEY`: preferred server-only Supabase secret API key (`sb_secret_...`) for the signed WhatsApp webhook worker. Send it only as the `apikey` header; it is not a JWT and must never be sent as `Authorization: Bearer`.
- `SUPABASE_SERVICE_ROLE_KEY`: temporary legacy JWT fallback only. Remove it after confirming all server-side components use the new secret key.
- `WHATSAPP_TEST_ORGANIZATION_ID`: UUID of the one organization allowed to use the current development WhatsApp test number.

Keep `DATABASE_URL` temporarily for rollback/legacy data recovery. The tenant-aware application store no longer uses it.

## Account setup

Create an account at `/login`, confirm the email if Supabase requires it, sign in, then create the institute workspace at `/start`. The first user becomes the owner. Email/password is the initial method; Google OAuth and staff invitations are follow-up work.

Set the Supabase Auth Site URL to the deployed Render app URL and add that URL to the allowed redirect URLs. If email confirmation is enabled, the user confirms the address and then signs in manually.

## Existing workspace data

The legacy shared workspace is not automatically assigned to the first account. It remains untouched. Do not delete it.

If you want to preserve the existing test workspace, first sign in with the intended owner account and create the institute. Then verify that account's membership and organization UUID in Supabase. After taking a backup, an administrator can copy the legacy document into that exact organization:

```sql
-- Replace the UUID only after verifying the intended owner membership.
insert into classpilot.organization_workspaces (organization_id, payload)
select 'REPLACE-WITH-VERIFIED-ORGANIZATION-UUID'::uuid, payload
from classpilot.workspace_documents
where id = 'default'
on conflict (organization_id) do nothing;
```

Do not run this for an organization that is not verified as the owner of the legacy data. Do not delete the legacy row after copying until the new workspace has been checked.

## WhatsApp boundary

The development webhook requires Meta signature verification, the configured WABA/phone-number ID, `WHATSAPP_TEST_ORGANIZATION_ID`, and the server-only Supabase service-role/secret key. It writes only to that configured organization. This is a single-test-integration bridge, not production multi-institute routing. Do not onboard customer WhatsApp numbers until per-organization integration records and credentials are implemented.

## Verification before launch

Test with two distinct Supabase Auth users and two organizations:

- Each user can read and update only their own workspace.
- A user cannot access another organization's workspace by guessing its UUID.
- Unauthenticated RPC calls are denied.
- Users cannot add themselves to another organization or promote their role.
- Server actions and webhook processing cannot access the legacy default workspace.
- The configured test webhook writes only to its explicit organization.

## Workspace role permissions

Migration `005_role_enforced_workspace_writes.sql` enforces these limits in the database RPC. The browser UI is not the security boundary.

| Membership role | Workspace fields allowed to change |
|---|---|
| Agent | Leads, tasks, conversations, messages, activity timeline |
| Manager | Agent fields plus programmes, approved knowledge, automation rules |
| Admin / Owner | All workspace fields |

Direct authenticated INSERT/UPDATE/DELETE access to `classpilot.organization_workspaces` is revoked. Workspace writes must go through the role-checking RPC. Organization membership changes remain unavailable through direct client writes; invitations and membership administration need a separately authorized server-side flow.

Apply migration 005 only after 004. Test each role with separate Auth accounts before onboarding staff:

- Agent: a lead/task update succeeds; an institute profile, programme, FAQ, team, or automation-rule change is rejected.
- Manager: operational, programme, FAQ, and automation-rule changes succeed; institute profile, team, and WhatsApp-plan changes are rejected.
- Admin and owner: authorized workspace changes succeed.
- Every role: direct REST INSERT/UPDATE/DELETE against the workspace table is denied; another organization's workspace remains inaccessible.

Run these checks using each user's real Supabase session JWT, not the SQL Editor's elevated database session. The SQL-level checks are authoritative even if someone bypasses the UI and calls the RPC directly.
