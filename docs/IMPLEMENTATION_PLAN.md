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

## Product completion and regression hardening — implemented, ongoing

- Regression coverage for authentication boundaries, cron authorization, Supabase admin-key handling and server actions.
- Documentation brought in line with the code (2027-01-01). Open defects are in [known issues](KNOWN_ISSUES.md).

## Brand and responsive redesign — implemented

- Shared brand configuration (KursoFlow), dark-first design tokens, marketing page, sign-in pages and workspace redesign.
- Google sign-in and draft privacy and terms pages.

## Billing — manual foundation

- 7-day trial records, manual invoices and payment verification ([billing](BILLING.md)). Enforcement is not implemented; migration 013 needs a fix.

## Production readiness — outstanding

- Security and tenant-isolation review, backups and restore drill.
- Monitoring, alerting, performance and reliability checks.
- Plan enforcement and legal/privacy review.
- Meta app review, production WhatsApp onboarding and final live end-to-end verification.
