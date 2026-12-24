# Tenant-aware runtime rollout

## What this release changes

The app uses Supabase Auth sessions and authenticated organization membership for private workspace access. Workspace reads and writes use public-schema RPC functions that run with the caller's privileges and retain the RLS policies in `classpilot`. Optimistic concurrency checks prevent silent last-write-wins updates.

The legacy `classpilot.workspace_documents/default` row is not read or written after this cutover. It remains in the database for controlled data recovery and migration.

## Required Supabase SQL

1. Take a database backup.
2. Confirm `database/003_tenant_isolation.sql` has already been applied.
3. Run `database/004_tenant_runtime_rpc.sql` in the Supabase SQL Editor.
4. Keep the internal `classpilot` schema unexposed to PostgREST; the RPC wrappers are in the default `public` schema.
5. Keep RLS enabled. Do not grant client access to the service-role/secret key.

## Render environment

Set:

- `NEXT_PUBLIC_SUPABASE_URL`: project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: project publishable/anon key.
- `SUPABASE_SECRET_KEY`: server-only Supabase secret key for the signed WhatsApp webhook worker. If using the legacy service-role JWT, `SUPABASE_SERVICE_ROLE_KEY` is also accepted.
- `WHATSAPP_TEST_ORGANIZATION_ID`: UUID of the one organization allowed to use the current development WhatsApp test number.

Keep `DATABASE_URL` temporarily for rollback/legacy data recovery. The tenant-aware application store no longer uses it.

## Account setup

Create an account at `/login`, confirm the email if Supabase requires it, sign in, then create the institute workspace at `/start`. The first user becomes the owner. Email/password is the initial method; Google OAuth and staff invitations are follow-up work.

Set the Supabase Auth Site URL to the deployed Render app URL and add that URL to the allowed redirect URLs.

## Existing workspace data

The legacy shared workspace is not automatically assigned to the first account. It remains untouched. Do not delete it or onboard a second institute until the intended owner has been verified and the required data has been migrated deliberately.

## WhatsApp boundary

The development webhook requires Meta signature verification, the configured WABA/phone-number ID, `WHATSAPP_TEST_ORGANIZATION_ID`, and the server-only Supabase secret/service-role key. It writes only to that configured organization. This is a single-test-integration bridge, not production multi-institute routing. Do not onboard customer WhatsApp numbers until per-organization integration records and credentials are implemented.

## Verification before launch

Test with two distinct Supabase Auth users and two organizations:

- Each user can read and update only their own workspace.
- A user cannot access another organization's workspace by guessing its UUID.
- Unauthenticated RPC calls are denied.
- Users cannot add themselves to another organization or promote their role.
- Server actions and webhook processing cannot access the legacy default workspace.
- The configured test webhook writes only to its explicit organization.
