# Multi-institute data isolation

## What this migration adds

`database/003_tenant_isolation.sql` creates the first authenticated tenant boundary:

- `classpilot.organizations`: one institute/workspace.
- `classpilot.organization_memberships`: Supabase Auth user-to-institute membership and role.
- `classpilot.organization_workspaces`: a separate JSONB workspace document per institute.
- Row Level Security (RLS) on all three tables, including forced RLS.
- `classpilot.create_organization(name)`: atomically creates an institute, its first owner membership, and an empty workspace for the currently authenticated Supabase user.

The workspace policy checks membership using the verified Supabase Auth identity (`auth.uid()`). A client cannot create or promote memberships directly; membership insertion is reserved for trusted server-side invitation flows to be added later.

## Apply

1. Take a Supabase database backup first.
2. Open Supabase SQL Editor for the correct ClassPilot project.
3. Run `database/003_tenant_isolation.sql`.
4. Verify the three tables exist in the `classpilot` schema and RLS is enabled.
5. Do not disable RLS or expose the Supabase service-role/secret key to a browser.

## Important: application cutover is not included yet

The running app still reads and writes the legacy `classpilot.workspace_documents` row with ID `default` through the server's direct PostgreSQL connection. This migration intentionally leaves that row and table unchanged so the currently deployed single-workspace app is not broken.

**Do not onboard another institute or treat the app as multi-tenant after applying this SQL alone.** The next implementation step must add Supabase Auth session handling, require an authenticated user on every private route and server action, resolve the user's organization membership on the server, and replace the legacy store with organization-scoped queries using a non-privileged authenticated database context. Webhooks must resolve the organization by the receiving institute's own WhatsApp phone-number ID rather than using a global test number.

The existing legacy workspace data is not copied automatically. It must be assigned to the first authorized organization during the controlled cutover; never let an arbitrary signed-up user claim it.

## Security verification before launch

Test with two separate Supabase Auth users and two organizations:

- User A can read and update only organization A.
- User B can read and update only organization B.
- A cannot select, update, insert into, or delete B's workspace row, even when A knows B's UUID.
- A cannot add themselves to B or promote their own role.
- Unauthenticated requests cannot read any tenant table.
- Server actions and webhook processing cannot fall back to the legacy default workspace.

The SQL migration is a schema foundation, not a production-ready authentication rollout. Complete the application cutover and security tests before onboarding customers.
