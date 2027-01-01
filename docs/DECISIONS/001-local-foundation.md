# Local foundation

**Status: superseded.** The app now uses Supabase Auth and tenant workspaces; there is no SQLite store. See [system architecture](../SYSTEM_ARCHITECTURE.md).

Use Node.js SQLite for a dependency-light local workspace while external accounts are unavailable. The single-document store allows the interface and domain workflows to be developed independently. Replace it with the planned PostgreSQL repositories before a multi-institute release.
