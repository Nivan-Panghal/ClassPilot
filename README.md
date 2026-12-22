# ClassPilot

ClassPilot brings institute enquiries, programs, conversations and follow-ups into one workspace. The current implementation is a **local development workspace** with persistent SQLite sample data. It is not ready for real student data or public deployment.

## Run locally

Use Node.js 22.14 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Open http://localhost:3000 for institute setup, http://localhost:3000/welcome for the product page, or http://localhost:3000/enquire for the enquiry form after setup.

New workspaces start empty. By default changes persist in `.data/classpilot.sqlite`. Existing local databases are preserved. To use Supabase PostgreSQL for development, follow [environment setup](docs/ENVIRONMENT_SETUP.md).

## Checks

~~~sh
npm run typecheck
npm run lint
npm test
npm run build
~~~

## Current scope

The workspace includes an overview, searchable leads, list and pipeline views, CSV import/export, program editing, task editing, a local conversation view, FAQ management, a deterministic development answer matcher, a staff directory, a setup guide and institute settings. The enquiry form creates a lead and conversation in the local database. The widget script can open this form on a test site reachable from the same app origin.

Replies are saved locally. WhatsApp messages are not sent. Staff directory entries do not create accounts or invitations. Automation rules are drafts and do not execute. The AI playground uses a keyword matcher and does not call an AI model. The local store contains one workspace and has no account system.

## Founder setup

See [environment setup](docs/ENVIRONMENT_SETUP.md) and [implementation status](docs/IMPLEMENTATION_PLAN.md). SQL 001 is a relational design draft. SQL 002 creates the single-workspace development store used by the application. Account signup and multi-institute operation remain unimplemented. Use fictional data only.
