# Database design

The development store holds one workspace document. It uses SQLite under `.data/` by default, or PostgreSQL when `DATABASE_URL` is configured. Each edit is transactional.

The PostgreSQL design draft separates organizations, members, programs, pipeline stages, leads, conversations, messages, tasks, knowledge sources, automation rules and job records. Related records carry organization identifiers. Composite references in the draft keep linked domain records within the same organization.

The relational draft is not used by the app. The separate `002_workspace_documents.sql` creates the development document store. Neither file provides a complete deployable Supabase setup.
