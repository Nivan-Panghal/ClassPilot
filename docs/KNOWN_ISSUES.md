# Known issues

Found by reading the source on 2027-01-01 while updating the documentation. Unless noted, these were not reproduced against a live Supabase or Meta project. Remove each entry when it is fixed.

## High

1. **Billing migration does not run.** `database/013_kursoflow_manual_billing.sql` quotes `kursoflow_mark_invoice_paid` with `$` instead of `$$`. A PostgreSQL parser (`pglast`) rejects the file, and it is one transaction, so nothing is created.
2. **Agents and managers may be unable to save many changes.** Migration 005 lets them change only listed workspace keys, but the server actions also write `auditEvents` when adding, editing, deleting or importing records. The database would reject the whole save.
3. **Same cause, other flows.** Knowledge Hub imports write `knowledgeSources`, which is not in the manager list, although the app allows managers to manage knowledge. Sending a WhatsApp reply writes `whatsappMessageStatuses`; for an agent or manager, if the workspace does not yet have that key, Meta can accept the message and the save then fail.
4. **Agents cannot queue reminders.** The scheduling RPC requires manager or above. An agent's task is saved, then the action reports an error.

## Medium

5. **Billing page requests.** `src/app/billing-actions.ts` sends the secret key as `Authorization: Bearer` (the rest of the app sends `sb_secret_` keys only as `apikey`), and reads `organizations` from the `classpilot` schema, which the rollout guide keeps unexposed to PostgREST. Expect `/admin/billing` to fail until both are addressed.
6. **WhatsApp webhook subscription.** The connection screen says KursoFlow handles webhook setup, but no code calls Meta's `subscribed_apps` endpoint. Inbound messages need that subscription done by hand.

## Minor

7. The Automations page says rules will not run until a background service is enabled. "Lead created" rules do run for enquiries added by staff.
8. Editing an automation rule resets its delay to 24 hours and clears its follow-up name in the form.
9. The setup checklist never marks "Connect WhatsApp" as done.
