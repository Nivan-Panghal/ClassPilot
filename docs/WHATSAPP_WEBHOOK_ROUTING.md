# WhatsApp webhook routing migration

Apply `database/008_whatsapp_webhook_routing.sql` after migration 007.

The signed Meta webhook is verified with `META_APP_SECRET` before parsing or routing. Each event group is resolved using its phone-number ID through a service-role-only RPC that returns only organization ID, WABA ID and phone-number ID. The event's WABA ID must match the stored WABA ID before the event is written to that organization's workspace.

Unknown numbers are acknowledged but not routed, preventing cross-tenant writes and unnecessary Meta retries. The old test-number bridge remains available only when the exact configured test phone-number ID, WABA ID and organization ID all match. Remove the test environment variables only after the existing test number has been migrated into the connection vault and live webhook delivery is verified.

Required checks:
- Invalid Meta signatures are rejected.
- An active mapped phone ID routes only to its stored organization.
- A mismatched WABA ID is not processed.
- An unknown phone ID is acknowledged but not stored.
- Two phone IDs belonging to two organizations route to separate workspaces.
- The legacy test bridge accepts only its exact configured phone ID/WABA/org tuple.
