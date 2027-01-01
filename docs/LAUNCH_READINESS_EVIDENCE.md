# Launch readiness evidence and remaining verification

Updated: 2027-01-01 (175 tests in 31 files passed locally; build, lint and typecheck were not re-run for this documentation update). Google sign-in has route tests; billing has action tests only, and its migration does not run (see [known issues](KNOWN_ISSUES.md)).

This document separates checks that can be proven from repository/CI evidence from checks that require access to the deployed service, provider accounts, or the product owner's approval. A passing build is not production certification.

## Automated code coverage

| Area | Existing evidence | Remaining work |
| --- | --- | --- |
| Public enquiry API | Origin/fetch-metadata validation, schema checks, honeypot, HMAC rate-limit key, configuration and throttling tests | Verify deployed proxy/IP-header behaviour and abuse signals |
| Follow-up worker | Bearer auth, weak-secret rejection, job processing, retry and claim-failure tests | Verify scheduled production invocations and alert on missed runs |
| WhatsApp webhook | Meta signature validation, WABA/phone mapping, unknown-number handling and development bridge tests | Live provider delivery and duplicate/concurrent event verification |
| Audit retention worker | Route tests and shared bearer-auth helper | Verify scheduled production runs |
| Server actions | Workspace, team, Knowledge Hub and WhatsApp action regression suites cover unauthenticated and insufficient-role denial; auth actions validate credentials and institute creation input | Continue coverage as new server actions are introduced; verify live role journeys in final acceptance |
| Tenant isolation | SQL impersonation checks previously confirmed both test institutes could read only their own workspace and cross-tenant writes were rejected | Expand evidence to every privileged RPC and production deployment |
| AI | Provider unit tests and structured-output validation | Verify deployed credentials/model access, latency, failure handling and data-processing terms |

## Security boundaries reviewed

- Workspace reads and writes require an authenticated Supabase session and active organization membership.
- The active-organization cookie is only a preference; tenant selection is resolved against the caller's current membership list.
- Workspace mutations use the database RPC, which checks membership and enforces agent/manager field restrictions.
- Team role and invitation mutations call database RPCs; authorization must remain enforced in those RPCs, not only in UI visibility.
- WhatsApp webhook requests verify the raw-body Meta HMAC before parsing events and route by stored phone-number ID with WABA matching.
- WhatsApp access tokens are encrypted using AES-256-GCM before storage.
- Public website knowledge imports pin DNS resolution and reject non-public destinations; redirects are not followed by the pinned HTTPS request.
- Cron routes use a minimum-length bearer secret and constant-time comparison.

## Session reliability

- The request proxy refreshes Supabase sessions before access-token expiry.
- Invalid refresh credentials clear the local session; rate limits and transient 5xx responses preserve the existing cookies so a temporary Supabase outage does not automatically sign users out.
- Regression tests cover successful rotation, invalid refresh credentials, transient HTTP failures and valid-session pass-through.

## CI improvements

- Vitest uses one `.mts` ESM configuration with the `server-only` test alias, avoiding duplicate config selection and the native-loader warning caused by the former `.ts` file.
- CI runs the production server smoke suite after building, checking the public welcome and key workspace/enquiry routes.

## Production evidence still required

1. **Live WhatsApp:** use an authorized Meta test business/number; verify inbound, outbound, status callbacks, 24-hour-window handling, token expiry/revocation and per-institute routing. Do not use real student data for this rehearsal.
2. **Live AI:** verify the configured provider/model with a non-sensitive test enquiry; record success, timeout/error behaviour and latency. Confirm the provider's data-processing terms before real student information is sent.
3. **Backup/restore:** confirm Supabase backup/PITR entitlement and retention in the project dashboard; create an isolated restore target and rehearse restoring database plus any separately stored assets. Record recovery time and recovery point.
4. **Monitoring:** configure application error monitoring and alerts for elevated 5xx, failed cron runs, webhook failures, provider errors and database saturation. Confirm an alert reaches the designated adult account owner/operator.
5. **End-to-end acceptance:** after code and provider checks, run the complete product journey with synthetic records across two institutes and all four roles. Record pass/fail evidence; do not treat mocked route tests as live E2E.
6. **Legal/commercial:** have the account owner review and publish Terms, Privacy Policy, student/minor data handling disclosures, support contact, pricing, billing, refund/cancellation and applicable-market compliance before accepting customers or payments.

## Release gate

Do not onboard real institutes or store live student data until the production evidence above has been recorded and the product owner has accepted the residual risks. No secret values or real student records belong in this document or CI logs.
