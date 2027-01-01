# Multi-institute data isolation

## Database foundation

`database/003_tenant_isolation.sql` creates organizations, authenticated memberships, organization workspaces, RLS policies and the atomic organization-creation function.

## Runtime cutover

The app now uses Supabase Auth and authenticated organization membership. Run `database/004_tenant_runtime_rpc.sql` after taking a backup. The public-schema RPC wrappers keep the internal `classpilot` schema unexposed to PostgREST.

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server-only `SUPABASE_SECRET_KEY` in Render. Account creation (email/password or Google) is available at `/login`; a signed-in user creates an organization at `/start`.

The old `classpilot.workspace_documents/default` row is deliberately retained and is no longer read by the application. It has not been automatically assigned to a user. Do not delete it; a controlled migration requires verifying the intended owner first.

## Security checks before onboarding

Use two distinct Supabase Auth users and two organizations:

- Each user can read and update only their own organization workspace.
- Knowing another organization's UUID does not grant read, insert, update or delete access.
- Users cannot create or promote memberships directly.
- Unauthenticated requests cannot call tenant RPCs.
- All server actions use the authenticated tenant store.
- Webhook events reach only the institute mapped to the receiving number.

Per-institute WhatsApp credentials and number routing now exist (migrations 007 and 008). Verify them with two institutes before onboarding.

See `docs/TENANT_RUNTIME.md` for environment and rollout instructions.
