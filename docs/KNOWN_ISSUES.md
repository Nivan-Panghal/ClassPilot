# Known issues

Found by reading the source on 2027-01-01 while updating the documentation. Unless noted, these were not reproduced against a live Supabase or Meta project. Remove each entry when it is fixed.

## Medium

1. **WhatsApp webhook subscription.** The connection screen says KursoFlow handles webhook setup, but no code calls Meta's `subscribed_apps` endpoint. Inbound messages need that subscription done by hand.

## Minor

2. The Automations page says rules will not run until a background service is enabled. "Lead created" rules do run for enquiries added by staff.
3. Editing an automation rule resets its delay to 24 hours and clears its follow-up name in the form.
4. The setup checklist never marks "Connect WhatsApp" as done.
