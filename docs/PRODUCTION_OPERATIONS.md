# Production operations runbook

This runbook is for the person operating the ClassPilot Render, Supabase, Meta and AI accounts. It is a response guide, not evidence that production monitoring or backups have already been configured.

## 1. Service ownership and access

Before onboarding institutes, record (in the team's approved password manager or incident system, never in this repository):

- Primary and backup operator, with a way to reach each.
- Render service and cron-job identifiers.
- Supabase project and the person authorized to restore it.
- Meta app/business owner and WhatsApp support path.
- AI provider account owner and spending/billing alert destination.
- Canonical app hostname, DNS registrar and renewal owner.

Grant each operator the minimum provider role needed. Keep recovery codes and secrets out of GitHub, chat, screenshots and this document.

## 2. Monitoring and alert setup

Configure alerts in the provider dashboards or an approved monitoring service. Verify each alert by triggering a safe test alert and confirming that the primary and backup operators receive it.

| Signal | Suggested initial alert condition | First response |
| --- | --- | --- |
| Application availability | /api/health fails from two external checks or returns non-200 for 3 consecutive checks | Check Render deploy/events, service health and recent errors. |
| Application errors | 5xx rate exceeds 2% for 5 minutes, or a sudden sustained increase | Identify route and release; inspect sanitized logs; rollback only after confirming the regression. |
| Follow-up worker | No successful cron run for 15 minutes, or repeated non-2xx responses | Check cron schedule, service deployment, bearer configuration and database/provider status. |
| WhatsApp webhook | Sustained webhook 4xx/5xx, signature failures or a sudden drop in accepted events | Check Meta delivery dashboard, callback URL, app secret configuration and webhook logs. Never disable signature verification to restore traffic. |
| AI provider | Elevated timeout/429/5xx rate or spend nearing the account budget | Check provider status and usage; disable AI drafting through controlled configuration if needed, while keeping manual admissions handling available. |
| Database | Provider CPU/storage/connection saturation or backup failure | Check Supabase incidents, query/connection load and backup status; escalate before attempting restore. |
| TLS/domain | Certificate renewal or domain verification warning | Check DNS and Render domain status; do not replace service DNS records with guessed values. |

Thresholds above are starting recommendations, not measured ClassPilot baselines. Tune them after observing real traffic. Alert on symptoms and delivery failures, not only server uptime.

## 3. Daily and weekly checks

Daily:
- Confirm the Render web service is healthy and the latest deployment is expected.
- Confirm the follow-up cron is succeeding every five minutes.
- Review webhook delivery failures and AI provider errors.
- Review database storage, connection and backup status.

Weekly:
- Review failed and delayed follow-up jobs and unresolved provider errors.
- Review team membership and privileged access changes.
- Check provider usage/spend and any expiring WhatsApp credentials.
- Confirm alerts still reach both operators.

Never put student names, phone numbers, message bodies, access tokens or raw provider payloads in incident tickets unless the approved privacy/security process explicitly permits it. Prefer organization IDs, request IDs, timestamps and redacted error codes.

## 4. Incident response

1. **Triage:** record start time, affected feature, affected institutes, last known good deployment and a sanitized error/request identifier.
2. **Contain:** stop the affected operation using a controlled provider or application setting. Do not turn off authentication, tenant checks, webhook signature verification or cron bearer checks.
3. **Protect data:** avoid manual database edits and avoid replaying webhook events blindly. Preserve relevant logs and provider delivery identifiers.
4. **Recover:** if a deployment regression is confirmed, use Render's known-good deployment rollback. For provider outages, wait for provider recovery and use the documented manual workflow; do not rotate credentials without an owner-approved plan.
5. **Verify:** confirm health, sign-in, tenant workspace access, cron processing and the affected integration using synthetic/non-sensitive records.
6. **Communicate:** notify affected institute operators with a factual status and next update time. Do not disclose another institute's data or internal secrets.
7. **Review:** document cause, impact, timeline, recovery and a prevention action. Remove sensitive data from the incident record.

For suspected cross-tenant data exposure or credential compromise, restrict access and escalate immediately to the service owner. Preserve evidence; do not delete logs or attempt an uncoordinated key rotation.

## 5. Backup and restore rehearsal

A backup badge or successful snapshot is not proof of recoverability. Before production student data is stored:

1. Confirm the Supabase plan's backup/PITR availability, retention period and recovery-point limits in the actual project.
2. Record the provider's documented recovery procedure and the person authorized to perform it.
3. Create an isolated restore target; never test by overwriting the live production project.
4. Restore a recent backup into that target and verify organizations/memberships, workspace data and tenant boundaries, WhatsApp metadata, follow-up jobs, audit retention state and schema compatibility.
5. Verify required encryption keys and provider credentials are recoverable from the approved secret manager. A database restore without the matching WhatsApp credential encryption key may leave stored tokens unusable.
6. Record actual recovery time (RTO), data loss window (RPO), restore timestamp, operator and issues.
7. Repeat at a cadence matching the data risk and provider capabilities, and after material schema/recovery changes.

Do not include a production database dump or secrets in this repository or ordinary support tickets.

## 6. Deployment and rollback

- Deploy only a reviewed commit from the production branch.
- Require green CI: TypeScript, lint, tests, production build and production smoke tests.
- Confirm required environment variables exist in Render without copying their values into tickets.
- After deploy, check /api/health, authentication, workspace access and cron success.
- For an application regression, roll back to the last known-good Render deployment. Database migrations may not be reversible; review migration compatibility before deploying code that depends on a schema change.
- Never roll back by deleting tables or manually changing tenant policies under incident pressure.

## 7. Live integration verification

Use synthetic test contacts and a dedicated test institute/number wherever possible.

- WhatsApp: verify webhook challenge, signed inbound message, correct institute routing, outbound reply, delivery/read status, duplicate replay behaviour, expired/revoked token handling and 24-hour window enforcement.
- AI: verify an enquiry with synthetic details, response quality, timeout and provider failure handling, latency and usage/spend monitoring. Do not send real student personal data until provider data-processing terms and retention are reviewed.
- Public enquiry: verify allowed production origin, rejected foreign origin, rate limiting and that submitted data reaches only the intended institute.
- Follow-ups: schedule a synthetic task, verify cron processing and retry/recovery, then confirm duplicate sends are not triggered by routine retries.

## 8. Release gate

Do not treat ClassPilot as production-ready until the owner has recorded completion of live domain/TLS and Supabase redirect verification, live Meta and AI integration checks, backup restore rehearsal and RTO/RPO, monitoring/alert delivery tests, privacy/terms/support/commercial review, and final full-product acceptance across two institutes and all relevant roles.

A green CI pipeline proves repository checks only. It does not prove live provider availability, DNS, backups, monitoring or legal compliance.
