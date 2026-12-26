# Implementation roadmap

This roadmap reflects the current repository, not the original single-workspace prototype.

## Foundation and multi-institute access — completed

- Supabase Auth-backed accounts and tenant-scoped workspace reads/writes.
- Organization memberships, role-aware access and organization switching.
- Staff invitations and workspace administration.
- Public enquiry links and institute-specific website embed forms.

## Admissions CRM and AI knowledge — completed foundation

- Leads, profiles, pipeline stages, activity timeline, programs and follow-up tasks.
- Per-institute Knowledge Hub with document uploads, website imports, review and approval.
- Cloudflare Workers AI reply drafts grounded in institute information; drafts remain staff-reviewed.

## Follow-up engine and analytics — implemented

- Durable tenant-scoped follow-up jobs, scheduled processing, bounded retries and notifications.
- Conversion, source and team analytics dashboards.

## WhatsApp operations — implemented foundation

- Per-institute WhatsApp credentials, encrypted storage, webhook routing and multi-number support.
- Outbound messaging, delivery states and connection health checks.
- Manual Meta credential onboarding remains the current path; Embedded Signup and Meta production app review are outstanding.

## Operational controls — implemented

- Workspace JSON export excluding separately stored WhatsApp credentials.
- Audit history and 90/180/365-day retention settings.
- Automatic audit cleanup through the existing follow-up cron worker.

## Stage 7 — Product completion and regression hardening — in progress

- Expand automated coverage for authentication boundaries, cron authorization, Supabase admin-key handling, tenant isolation and critical admissions workflows.
- Remove stale prototype-era documentation and verify environment/migration instructions.
- Close any remaining gaps found by regression tests before the final product-wide test.

## Stage 8 — Brand and responsive redesign

- Finalize ClassPilot naming/brand assets and premium visual system.
- Redesign landing, onboarding and workspace screens with responsive/accessibility polish.

## Stage 9 — Production readiness

- Security and tenant-isolation review, backups and restore drill.
- Monitoring, alerting, performance and reliability checks.
- Billing/plan enforcement and legal/privacy review.
- Meta app review, production WhatsApp onboarding and final live end-to-end verification.
