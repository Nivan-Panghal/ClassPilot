# ClassPilot security review — December 2026

## Scope reviewed

This pass reviewed the authenticated workspace server actions, team and WhatsApp administration actions, operational actions, tenant workspace RPC boundary, public enquiry route, WhatsApp webhook, scheduled workers, and session-refresh proxy. It also reviewed the related regression tests and the database role-enforcement migration.

## Controls confirmed in the repository

- Workspace reads and writes resolve an authenticated Supabase session and active organization membership. The active organization selection is checked against the user's authorized memberships.
- Workspace writes go through a security-definer RPC that checks membership and role in the database. Agents and managers have separate mutable-field allowlists; owner/admin-only settings are enforced independently.
- Team administration uses tenant-scoped RPCs and server-action role checks. The current regression suite covers unauthenticated and manager invitation attempts, invalid identifiers and role values, and owner-authorized changes.
- WhatsApp connection management is restricted to owners/admins before provider or privileged-storage requests. Stored access tokens are encrypted, and outbound messaging selects the connection mapped to the conversation's phone-number ID.
- The WhatsApp webhook validates Meta's HMAC signature before routing. It maps each phone-number ID to a stored organization and checks the WABA mapping before processing.
- Public enquiry submission checks the configured origin, fetch metadata, bounded request size, input schema and honeypot. Rate-limit identifiers are HMAC-derived rather than storing raw IP addresses.
- Follow-up and retention workers require a bearer secret. The session proxy preserves cookies on transient Supabase refresh failures and only clears them for refresh-credential rejection responses.
- Automated CI covers TypeScript, lint, unit/integration tests, production build and production-server smoke tests.

## Residual risks and production checks

These are not represented as completed by repository tests:

1. **Live provider verification:** CI mocks Supabase and Meta boundaries. Production WhatsApp connection, inbound/outbound messaging, delivery callbacks, token expiry/revocation and per-institute routing still need a controlled live test. AI provider latency, timeout and data-processing terms also need owner verification.
2. **Webhook concurrency/idempotency:** the application deduplicates ordinary provider replays, including message-ID replays after bounded event-history rollover. It does not provide a database-level unique constraint covering concurrent duplicate webhook deliveries. Load testing and, if warranted, a transactional idempotency ledger remain future work.
3. **Outbound send consistency:** a Meta send can succeed before the subsequent workspace update fails. The UI may then lack the sent-message record; retrying manually could send a second message. A durable outbound outbox/idempotency design would be needed to close this gap.
4. **AI usage controls:** authenticated access is required, but this review did not establish a durable per-organization AI usage quota or rate limiter. Add one before exposing the service broadly if provider spend needs a hard ceiling.
5. **Public enquiry IP trust:** rate limiting uses the first `X-Forwarded-For` entry, based on the current Render deployment assumption. Confirm the production edge overwrites/sanitizes this header before relying on it as a trustworthy client identifier.
6. **Tenant coverage:** the reviewed RPCs and action tests are not a proof that every table, route, action or future feature is tenant-safe. Continue enforcing tenant identity in database RPCs and add regression tests when new data surfaces are introduced.
7. **Backups and recovery:** verify Supabase backup/PITR entitlement, retention and an isolated restore rehearsal. Repository CI cannot prove production recoverability.
8. **Monitoring:** configure and test delivery of alerts for application 5xx, failed cron runs, webhook failures, provider errors and database saturation.
9. **Release acceptance and legal/commercial readiness:** final product-owner end-to-end acceptance, domain/TLS and provider setup, support details, pricing/billing terms, privacy/terms and student/minor-data disclosures remain external release gates.

## Release position

The repository has meaningful automated security and reliability coverage, but this review does **not** certify the live service as production-ready. Treat the residual risks and external checks above as explicit release gates. No database migration or new production secret is introduced by this review.
