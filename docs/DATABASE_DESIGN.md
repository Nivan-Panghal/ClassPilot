# Database design

The local development database stores one workspace document in SQLite. Its transaction boundary covers each edit. Local data is created under `.data/`.

The PostgreSQL design draft separates organizations, members, programs, pipeline stages, leads, conversations, messages, tasks, knowledge sources, automation rules and job records. Related records carry organization identifiers. Composite references in the draft keep linked domain records within the same organization.

The draft does not provide a complete deployable Supabase setup. Application repositories and migrations must be completed and reviewed before use with real data.
