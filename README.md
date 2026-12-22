# ClassPilot

ClassPilot brings institute enquiries, programs, conversations and follow-ups into one workspace. The current implementation is a **local development workspace** with persistent SQLite sample data. It is not ready for real student data or public deployment.

## Run locally

Use Node.js 22.14 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Open http://localhost:3000 for the workspace, http://localhost:3000/welcome for the product page, or http://localhost:3000/enquire for the local enquiry form.

The first request creates `.data/classpilot.sqlite` with fictional sample records. Changes persist in that file. Stop the server before manually replacing local data.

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

See [environment setup](docs/ENVIRONMENT_SETUP.md) and [implementation status](docs/IMPLEMENTATION_PLAN.md). The SQL in `database/` is a relational design draft for a future PostgreSQL implementation. It is not connected to the application and is not a production migration. Do not run it against a live project without completing the deployment design and review.
