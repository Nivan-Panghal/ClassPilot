# Multi-institute data isolation

## Database foundation

`database/003_tenant_isolation.sql` creates organizations, authenticated memberships, organization workspaces, RLS policies and the atomic organization-creation function.

## Runtime cutover

The app now uses Supabase Auth and authenticated organization membership. Run `database/004_tenant_runtime_rpc.sql` after taking a backup. The public-schema RPC wrappers keep the internal `classpilot` schema unexposed to PostgREST.

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the server-only `SUPABASE_SECRET_KEY` in Render. Email/password account creation is available at `/login`; a signed-in user creates an organization at `/start`.

The old `classpilot.workspace_documents/default` row is deliberately retained and is no longer read by the application. It has not been automatically assigned to a user. Do not delete it; a controlled migration requires verifying the intended owner first.

## Security checks before onboarding

Use two distinct Supabase Auth users and two organizations:

- Each user can read and update only their own organization workspace.
- Knowing another organization's UUID does not grant read, insert, update or delete access.
- Users cannot create or promote memberships directly.
- Unauthenticated requests cannot call tenant RPCs.
- All server actions use the authenticated tenant store.
- The WhatsApp test webhook is bound to one explicit organization ID and validated receiving number.

The webhook's current test configuration is not production multi-institute routing. Do not onboard a second institute with WhatsApp until each organization has its own integration record, credentials and receiving-number mapping.

See `docs/TENANT_RUNTIME.md` for environment and rollout instructions.
