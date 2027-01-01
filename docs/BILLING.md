# Manual billing and trials

Billing is operated by the KursoFlow platform owner. There is no payment gateway and no automatic charging.

> `database/013_kursoflow_manual_billing.sql` currently fails to run. See [known issues](KNOWN_ISSUES.md) before setting this up.

## Setup

1. Apply migration 013 after the tenant foundation (once fixed).
2. Set `SUPABASE_SECRET_KEY` and `KURSOFLOW_BILLING_ADMIN_EMAILS` (comma-separated, case-insensitive) on the server.
3. Sign in with a listed email and open `/admin/billing`. The account must also belong to an institute.

## Data

| Table | Contents |
| --- | --- |
| `kursoflow_subscriptions` | Status (`trial`, `active`, `expired`, `suspended`), trial dates, paid-through date |
| `kursoflow_invoices` | Invoice number, INR amount, description, status (`pending`, `paid`, `void`), payment method and reference, verifier |

The migration gives new institutes a 7-day trial through a trigger and adds a trial row for existing ones. Only `service_role` can access these tables.

## Flow

1. Create an invoice: institute, amount, description, due date.
2. Send the invoice and your UPI QR to the institute yourself; the app does not send them.
3. Confirm the money arrived in your payment account.
4. Enter the method (UPI, bank transfer, other) and reference, then verify. The invoice becomes paid and the subscription becomes active for 30 more days, counted from the later of now or the current paid-through date.

## Not implemented

- Trial or subscription expiry is not enforced: no code restricts an institute's access or changes a status to `expired`.
- Institutes have no billing screen.
- There is no screen action to void an invoice or suspend an institute.
