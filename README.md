# ClassPilot

ClassPilot is a multi-institute admissions workspace for education and training providers. It brings website enquiries, leads, conversations, follow-ups, institute knowledge, staff access and WhatsApp operations into one tenant-aware product.

## Run locally

Use Node.js 22.14 or newer and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. Authentication and tenant data require the Supabase configuration described in [environment setup](docs/ENVIRONMENT_SETUP.md).

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

## Current capabilities

- Institute accounts, tenant-scoped workspaces and membership-based organization switching.
- Staff invitations and role-aware team administration.
- Admissions leads, profiles, activity history, pipeline, programs and follow-up tasks.
- Per-institute WhatsApp connection storage and webhook routing.
- AI reply drafts and a reviewed Knowledge Hub with website and text/Markdown/CSV ingestion.
- Institute-specific public enquiry forms and website embed widgets.
- Workspace overview and analytics foundations.

## Database

Read [the migration inventory](docs/MIGRATIONS.md) before applying SQL. Do not execute scripts solely by sorting their filenames; two historical feature migrations share the `006_` prefix.

## Project status

The product is still under active development. A green CI run verifies automated code checks, not live Meta delivery, production email, backups, billing, monitoring or end-to-end behavior against a real institute account. Complete the remaining feature work, full redesign and production-readiness review before onboarding real institutes or storing live student data.
