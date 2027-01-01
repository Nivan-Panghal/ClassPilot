# KursoFlow

KursoFlow (repository and internal name: ClassPilot) is a multi-institute admissions workspace for education and training providers. It brings website enquiries, leads, conversations, follow-ups, institute knowledge, staff access and WhatsApp operations into one tenant-aware product.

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
npm run test:smoke
```

## Current capabilities

- Email/password and Google sign-in, institute accounts, tenant-scoped workspaces and membership-based organization switching.
- Staff invitations and role-aware team administration.
- Admissions leads, profiles, activity history, pipeline, programs and follow-up tasks.
- Per-institute WhatsApp connection storage and webhook routing.
- AI reply drafts and a reviewed Knowledge Hub with website and text/Markdown/CSV ingestion.
- Institute-specific public enquiry forms and website embed widgets.
- Workspace overview, reports and CSV export.
- Scheduled follow-up reminders, "Lead created" rules, audit history and workspace export.
- Manual billing administration with 7-day trial records (see [billing](docs/BILLING.md); not enforced).

Details: [features and user flows](docs/FEATURES_AND_FLOWS.md) and [known issues](docs/KNOWN_ISSUES.md).

## Database

Read [the migration inventory](docs/MIGRATIONS.md) before applying SQL. Do not execute scripts solely by sorting their filenames; two historical feature migrations share the `006_` prefix.

## Documentation

- [Features and user flows](docs/FEATURES_AND_FLOWS.md), [known issues](docs/KNOWN_ISSUES.md)
- [System architecture](docs/SYSTEM_ARCHITECTURE.md), [database design](docs/DATABASE_DESIGN.md), [AI](docs/AI_ARCHITECTURE.md)
- [Environment setup](docs/ENVIRONMENT_SETUP.md), [deployment](docs/DEPLOYMENT.md), [operations](docs/PRODUCTION_OPERATIONS.md)
- [Security](docs/SECURITY.md), [threat model](docs/THREAT_MODEL.md)

## Production readiness

Use [the launch checklist](docs/LAUNCH_CHECKLIST.md) before production onboarding. The product remains under active development. A green CI run verifies automated code checks, not live Meta delivery, production email, backups, monitoring, billing or end-to-end behavior against a real institute account. Complete the full product test and operational review before onboarding real institutes or storing live student data.
