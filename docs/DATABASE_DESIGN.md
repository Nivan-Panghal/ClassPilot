# Database design

The application uses Supabase Postgres. It does not use SQLite or `DATABASE_URL`.

| Data | Where |
| --- | --- |
| Institutes, memberships, invitations | Tables in the `classpilot` schema |
| Workspace (enquiries, courses, tasks, knowledge, conversations, messages, rules, notifications, audit events) | One JSON document per institute in `classpilot.organization_workspaces` |
| WhatsApp credentials | Encrypted vault table, service-role access only |
| Follow-up jobs | `classpilot.follow_up_jobs` |
| Public form rate limits | `classpilot.public_enquiry_rate_limits` |
| Subscriptions and invoices | `public.kursoflow_subscriptions`, `public.kursoflow_invoices` |

The workspace shape is defined by the `Workspace` type in `src/lib/domain.ts`. Some lists are trimmed to fixed sizes (for example 2,000 activities).

Scripts `001` (relational design draft) and `002` (single-workspace store) are historical and not used by the app. See [migration inventory](MIGRATIONS.md).
