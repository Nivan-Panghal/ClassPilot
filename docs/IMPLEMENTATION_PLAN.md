# Implementation plan

## Phase 0 — Foundation

Completed the initial Next.js foundation, design system, local persistence and product documentation.

## Phase 1 — Institute setup

First-run institute creation, profile editing and a resumable checklist are available. An optional PostgreSQL development store is implemented using SQL file 002. Live Supabase verification, account signup, invitations and multi-institute membership remain outstanding.

New institute setup defaults to India Standard Time without asking for a time zone. Calendar display and due-date counts use India dates.

## Phase 2 — CRM

Local programs, leads, pipeline views, CSV import/export and tasks are available. Configurable stages, detailed activity history and comprehensive duplicate review remain outstanding.

## Phase 3 — Website communication

The local enquiry form creates a lead and conversation. A test widget opens the form. Live multi-institute widget configuration and messaging remain outstanding.

## Phase 4 — WhatsApp development webhook

Implemented in the development branch:
- Signed GET webhook verification.
- POST HMAC-SHA256 signature verification over the raw body.
- Strict WABA and phone number ID filtering against configured development values.
- Incoming message and status parsing.
- Duplicate-event protection.
- Persistence into the existing workspace document store.
- WhatsApp lead/conversation creation for incoming test messages.
- Health endpoint for deployment monitoring.

Still outstanding: live Meta callback verification, test WABA subscription, real incoming test event confirmation, outbound Graph API sending from ClassPilot, delivery UI, durable queue workers and multi-tenant customer integrations.

## Phase 5 — AI and knowledge

FAQ editing and a deterministic development matcher are available. Provider generation, document ingestion, embeddings and controlled automation remain outstanding. Next planned step is a real server-side AI provider with human-reviewed replies, followed by organization-scoped retrieval after tenant identity is implemented.

## Phase 6 — Automation and analytics

Overview metrics use persisted local data. Rules are drafts. Durable execution, reporting and operational monitoring remain outstanding.

## Phase 7 — Product completion

Complete account settings, organization management, data export and deletion, and platform operations.

## Phase 8 — Release readiness

Complete end-to-end verification, deployment preparation, external provider testing and independent review before onboarding real institutes.
