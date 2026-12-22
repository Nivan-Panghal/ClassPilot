# System architecture

## Current implementation

The application is a Next.js App Router modular monolith. Server components load the local workspace from SQLite. Client components render the application shell and interactive forms. Server actions validate and persist edits. Domain types and the development knowledge matcher live in `src/lib/domain.ts`. CSV parsing lives in `src/lib/csv.ts`.

The store keeps a single workspace document in a transaction. It uses SQLite by default and PostgreSQL when `DATABASE_URL` is set. PostgreSQL storage requires `database/002_workspace_documents.sql`. This is suitable for local iteration and does not support multi-tenant production operation.

## Intended direction

Move domain data to PostgreSQL on Supabase. Separate repositories for organizations, programs, CRM, conversations, tasks and knowledge. Add provider adapters for WhatsApp and AI, and durable jobs for ingestion and delivery. Use explicit configuration status for unavailable integrations.

The proposed relational entities are outlined in `database/001_domain_draft.sql`. The application currently uses the separate document table from `database/002_workspace_documents.sql`.
