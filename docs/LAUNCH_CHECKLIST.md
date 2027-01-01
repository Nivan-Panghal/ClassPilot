# Production launch checklist

This checklist is the release gate for the first real institute. A merged pull request or green CI run is not, by itself, a production launch approval.

## 1. Code and deployment

- [ ] All intended product changes are merged to `main`.
- [ ] Latest `main` has passing TypeScript, lint, unit/integration, webhook, production-build and production-server smoke checks, including authentication, team, Knowledge Hub, WhatsApp and session-refresh regression suites.
- [ ] Render Web Service uses Node 22.14+, `npm ci && npm run build`, and `npm start`.
- [ ] Render health check points to `/api/health`.
- [ ] Production domain, HTTPS, canonical `NEXT_PUBLIC_APP_URL`, and Supabase Auth redirect URLs match.
- [ ] Production secrets exist only in the host's server-side environment settings; no secrets are committed or exposed through `NEXT_PUBLIC_*`.

## 2. Database and tenant security

- [ ] Review [migration inventory](MIGRATIONS.md) against the actual Supabase project before applying anything.
- [ ] Confirm migrations 003–010 and the feature-specific 006 migrations are installed where required.
- [ ] Confirm migration 011 is installed if durable follow-up jobs are enabled; it is tracked in this repository for repeatable recovery.
- [ ] Confirm migration 012 team security audit is installed if team audit events are enabled.
- [ ] Fix and apply migration 013 if billing is used, and resolve the high-priority items in [known issues](KNOWN_ISSUES.md).
- [ ] Confirm RLS, RPC grants and role checks in Supabase; verify one institute cannot read or change another institute's data.
- [ ] Confirm backup schedule and perform a restore rehearsal before storing real student data.

## 3. Integrations and background work

- [ ] Confirm AI provider credentials and model access; test safe draft generation and provider-failure behavior.
- [ ] Confirm Meta app configuration, webhook verification token, subscribed WABA/phone number and production permissions.
- [ ] Test per-institute WhatsApp routing and delivery/read status handling with authorized test accounts.
- [ ] Confirm WhatsApp credentials are encrypted and rotation/revocation procedures are documented.
- [ ] Confirm the follow-up Cron Job runs every five minutes with the correct `CRON_SECRET` and successful authenticated responses.
- [ ] Confirm audit retention runs through the follow-up worker and the configured retention period is appropriate.
- [ ] Confirm public enquiry rate limiting and spam/abuse monitoring.

## 4. Product end-to-end acceptance

- [ ] Create an institute, sign in, sign out and recover account access.
- [ ] Invite staff, accept an invitation, switch organizations and verify Owner/Admin/Manager/Agent permissions.
- [ ] Submit a public enquiry and verify it appears only in the correct institute.
- [ ] Import and export enquiries; verify duplicate handling and malformed-row feedback.
- [ ] Create and update courses, enquiry stages, ownership and follow-up tasks.
- [ ] Verify scheduled follow-up notifications and retry/recovery behavior.
- [ ] Review AI reply suggestions and qualification suggestions; verify staff approval is required before sending or saving.
- [ ] Connect an institute's own WhatsApp Business number and verify inbound/outbound message handling, webhook status updates and tenant separation.
- [ ] Verify Google sign-in, and billing invoice and payment verification.
- [ ] Verify analytics date ranges, report definitions and CSV export.
- [ ] Verify workspace export, audit history and retention settings.
- [ ] Test responsive layouts and empty/error/loading states on supported devices.

## 5. Operations and customer readiness

- [ ] Configure error monitoring and alert ownership; confirm sensitive payloads and credentials are not logged.
- [ ] Document incident response, database restore, key rotation, WhatsApp disconnect and account offboarding.
- [ ] Configure verified sender email, password reset and invitation email templates in Supabase Auth.
- [ ] Publish reviewed Terms, Privacy Policy, support contact and data-retention disclosures.
- [ ] Confirm pricing, billing, refund/cancellation process and support commitments before offering paid plans.
- [ ] Confirm product name, app domain and public marketing copy are consistent.
- [ ] Complete a privacy/security review appropriate for student and minor data, including applicable Indian law and any other target-market requirements.

## Launch decision

Do not onboard real institutes or store live student data until the database/security, backup/restore, provider integration, full end-to-end acceptance and operational items above have been verified by the product owner. Keep evidence of the checks and record any accepted limitations.
