# ClassPilot source-level security audit — December 2026

## Scope

Reviewed the current `main` implementation of authentication/session handling, tenant workspace access, server actions, team membership RPCs, WhatsApp credential storage and webhook routing, public enquiry submission, scheduled follow-up processing, and the existing automated tests.

This is a source-level review plus automated route tests. It is not a penetration test, production configuration review, or proof that every live integration is secure.

## Controls observed

- Interactive sessions are held in HTTP-only cookies. Tenant context is resolved from the authenticated Supabase user and a membership-backed organization list; the active-organization cookie is only a preference and is matched against that list.
- Workspace reads and writes use organization-scoped RPCs. The write RPC explicitly checks membership and enforces agent/manager field restrictions before updating the workspace.
- Team invitation, role-change, removal, and directory RPCs check organization membership and owner/admin permissions in the database.
- WhatsApp webhook POST requests verify Meta's HMAC signature against the raw body before parsing or tenant routing. Events are routed by the stored phone-number ID and require the WABA ID to match the stored mapping. The request body is capped.
- WhatsApp access tokens are encrypted with AES-256-GCM before storage. The credential table and service-only RPCs are not granted to anonymous or authenticated roles.
- Public enquiries validate origin, fetch metadata, request size, and input shape; use a honeypot and an HMAC-derived rate-limit key.
- Scheduled worker routes require a bearer secret with a minimum length and compare it in constant time.

## Automated coverage added in this audit

- Public enquiry API: origin and cross-site rejection, schema validation, honeypot handling, HMAC rate-limit key shape, rate limiting, and missing rate-limit configuration.
- Follow-up cron API: missing/incorrect/weak bearer credentials, authorized processing, retry behaviour after workspace failure, and claim failure.

Existing tests also cover WhatsApp signature verification, webhook tenant routing and WABA mismatch, credential encryption/tamper detection, delivery-status ordering, and supporting reliability logic.

## Deeper server-action review

- Tenant-backed workspace mutations resolve the active organization from the authenticated session and pass through the database RPC that re-checks membership and role-specific mutable fields. This includes server actions whose UI controls may be hidden by role; the database remains the enforcement boundary.
- Website knowledge imports pin HTTPS requests to resolved public IPs, reject non-public DNS answers, keep crawling on the original origin, and cap page count, response bytes, and extracted text. Redirects are not followed by the importer.
- Found and fixed a Supabase key compatibility defect in team invitations: the invite action previously sent modern opaque `sb_secret_` keys as both `apikey` and `Authorization: Bearer`. It now uses the shared admin-header builder, which sends opaque keys only as `apikey` and preserves legacy service-role JWT support. Existing header unit tests cover both key formats.

## Important residual risks and validation limits

1. The database tenant tests previously run against the configured Supabase project verified cross-organization workspace read denial and write rejection for the two test users. They did not exercise every RPC, server action, or table.
2. The route tests mock external Supabase and Meta boundaries. They validate application decisions and request handling, not live provider behaviour or production secrets/configuration.
3. The legacy operational tables and `workspace_documents` need a separate runtime-usage and migration review before any grants, policies, or schema changes are made. Do not grant broad table access as a shortcut.
4. Webhook idempotency currently uses event history stored inside the workspace payload. It protects ordinary retries but is not a database-level unique constraint; concurrent duplicate deliveries should be assessed under production load.
5. Public enquiry rate limiting depends on the hosting platform's forwarded-client-IP behaviour and the configured `PUBLIC_ENQUIRY_RATE_LIMIT_SECRET`. Verify that the platform overwrites or sanitizes the first `X-Forwarded-For` entry.
6. Role permissions should continue to be enforced by database RPCs, not only by hiding controls in the UI.

## Release gate

Run the repository CI checks (typecheck, lint, Vitest suite, and production build) on this branch. Before production launch, separately verify deployment secrets, Supabase migration inventory, Meta webhook configuration, and the public enquiry proxy/IP behaviour. No production secrets or customer data are required for the automated tests.
