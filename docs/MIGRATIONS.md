# Database migration inventory

This repository has accumulated SQL scripts from several independently developed features. Two files share the `006_` prefix; the prefix is historical and is not a global migration ledger. Do not sort every SQL file by filename and execute it blindly.

## Tenant and account foundation

| Script | Purpose | Prerequisite |
| --- | --- | --- |
| `003_tenant_isolation.sql` | Organizations, memberships, tenant workspaces and RLS foundation | Existing Supabase project |
| `004_tenant_runtime_rpc.sql` | Authenticated tenant read/write RPCs | 003 |
| `005_role_enforced_workspace_writes.sql` | Role enforcement for workspace writes | 003 and 004 |
| `006_team_invitations_and_membership.sql` | Staff invitations, membership trigger and team administration | 003; apply after 005 in the current rollout |
| `012_team_security_audit.sql` | Database-side audit events for team invitations, acceptance, role changes, additions and removals | 003, team-invitation 006, and 010 |

## Independent feature additions

| Script | Purpose | Prerequisite |
| --- | --- | --- |
| `006_tenant_public_enquiry_forms.sql` | Public institute lookup, enquiry submission and rate-limit storage | 003 and 004 |
| `007_whatsapp_credential_vault.sql` | Encrypted per-institute WhatsApp connection storage and RPCs | 003 |
| `008_whatsapp_webhook_routing.sql` | Server-only phone-number-to-institute routing RPC | 007 |
| `009_durable_follow_up_jobs.sql` | Durable scheduled follow-up queue, atomic claiming and bounded retries | 003, 004 and 005 |
| `010_automated_audit_retention.sql` | Tenant-wide scheduled audit-event retention cleanup | 003 and 004; run after 009 |
| `011_follow_up_retry_recovery.sql` | Re-queue open follow-ups and recover jobs abandoned during their final attempt | 009 |
| `014_team_role_writes_and_billing_access.sql` | Agent and manager saves, agent reminders, server-only institute list for billing | 005, 009, 011, 013 |
 
The public enquiry and team invitation scripts both have the `006_` prefix but create different objects. They may be applied independently after their prerequisites. The public enquiry SQL is required only if the corresponding table and RPCs are not already installed.

## Billing

| Script | Purpose | Prerequisite |
| --- | --- | --- |
| `013_kursoflow_manual_billing.sql` | Trial and invoice tables, new-institute trial trigger, payment verification RPC | 003 |

The billing page also needs `014_team_role_writes_and_billing_access.sql`. Do not re-run 005, 009 or 011 after 014, because they would restore the older rules.

## Historical local-development scripts

- `001_domain_draft.sql` is a relational design draft, not part of the current tenant rollout.
- `002_workspace_documents.sql` belongs to the earlier single-workspace development store. Do not apply it as a replacement for tenant migrations.

## Safe rollout rules

1. Back up the database before schema changes.
2. Check whether a feature's tables and RPCs already exist before applying its SQL.
3. Apply each feature script once, after its listed prerequisites. Migration 011 is a source-tracked recovery update to functions introduced by 009; if it has already been applied, do not re-run it just for this documentation update.
4. Never drop or recreate tenant tables to resolve a filename/order issue.
5. Keep this inventory updated whenever a new SQL script is added. New migrations should use the next unused global number and have a single unambiguous filename.
6. Do not share database connection strings, Supabase secret keys or service-role keys in issues, code or chat.
