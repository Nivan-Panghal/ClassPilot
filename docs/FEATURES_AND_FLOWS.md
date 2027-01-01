# Features and user flows

What the application on `main` does today. Described from the source code; live Supabase, Meta and AI behaviour still needs the checks in [the launch checklist](LAUNCH_CHECKLIST.md). See [known issues](KNOWN_ISSUES.md) for places where a flow does not yet work as intended.

## Pages

| Path | What it is |
| --- | --- |
| `/`, `/welcome` | Marketing page for visitors; signed-in members see the workspace overview at `/` |
| `/login` | Email and password sign-in or sign-up, and Google sign-in |
| `/start` | Create an institute (signed-in users without one) |
| `/workspace/{section}` | Institute workspace |
| `/enquire/{organization-id}` | An institute's public enquiry form (`/enquire` only explains this) |
| `/privacy`, `/terms` | Draft legal pages |
| `/admin/billing` | Platform billing administration (not linked from the navigation) |

## Accounts and institutes

1. A user signs up with an email and a password of at least 10 characters, or continues with Google. If Supabase requires email confirmation, they confirm and then sign in.
2. At `/start` they name the institute and become its owner.
3. Sessions are held in HTTP-only cookies and refreshed by `src/proxy.ts`. A user in several institutes switches between them from the sidebar.

There is no password-reset screen in the app.

## Team

Owners and admins invite staff by email as agent or manager; only the owner is offered the admin role. Invitations expire after seven days and can be revoked. Owners and admins can change roles and remove members; the owner cannot be changed, and admins cannot change other admins. Database permissions for each role are in [tenant runtime](TENANT_RUNTIME.md#workspace-role-permissions).

## Workspace sections

| Navigation label | Path | What it does |
| --- | --- | --- |
| Overview | `/` | Enquiries, open conversations, due follow-ups, conversion rate, setup checklist, recent enquiries |
| Messages | `/workspace/inbox` | Website and WhatsApp conversations |
| Enquiries | `/workspace/leads` | List and board views, profiles, timeline, CSV import and export |
| Courses | `/workspace/programs` | Course catalogue |
| Follow-ups | `/workspace/tasks` | Tasks with due date and priority |
| Assistant | `/workspace/assistant` | Keyword-match preview over enabled answers (does not call an AI model) |
| Institute information | `/workspace/knowledge` | Knowledge Hub |
| Automations | `/workspace/automations` | "Lead created" follow-up rules |
| Reports | `/workspace/analytics` | 7, 30 or 90 day reports and CSV export |
| Your team | `/workspace/team` | Members and invitations |
| Connections | `/workspace/integrations` | Public form link, website widget, WhatsApp connection |
| Institute settings | `/workspace/settings` | Institute profile (time zone is fixed to India Standard Time) |
| Data & history | `/workspace/operations` | JSON export, audit history, retention |

`/workspace/setup` is a setup guide and `/workspace/whatsapp` shows the WhatsApp connection panel on its own. The top bar has search and follow-up notifications.

## Enquiry intake

| Route in | Result |
| --- | --- |
| Added by staff | New enquiry; enabled "Lead created" rules add follow-up tasks |
| CSV import | Up to 1,000 rows and 2 MB; rows matching an existing email or phone are skipped. Rules do not run |
| Public form or widget | Name and email required, course and message optional. Creates an enquiry and a Website conversation. Rules do not run |
| WhatsApp message | Matches an enquiry by phone number or creates one, and opens a WhatsApp conversation. Rules do not run |

Stages are New, Contacted, Interested, Follow-up required, Visit scheduled, Admission in progress, Converted and Lost. A profile shows contact details, admissions details, notes, conversations, follow-ups and a timeline. CSV export includes name, email, phone, program, source, stage, assigned and notes (not the four admissions-detail fields).

## Replying

- Conversations can be Open, Pending or Resolved, and a follow-up can be scheduled from a conversation.
- **Draft with AI** sends the institute profile, course catalogue, up to 30 enabled answers, the enquiry's program and admissions details and the last 10 messages to the AI provider. Staff review the draft. Suggested student details are reported but not saved.
- **Suggest from FAQs** is a local keyword match.
- WhatsApp replies are sent through the institute's connected number, only within 24 hours of the last incoming message. Delivery states are shown.
- On a Website conversation, **Save reply** only records the text. Nothing is sent to the student.

## Knowledge Hub

1. Import a public HTTPS website (up to 8 pages on the same origin) or upload a PDF, DOCX, TXT, Markdown or CSV file (up to 5 MB; 100,000 characters of text). PDFs are limited to 100 pages and scanned PDFs are not supported.
2. The AI provider turns the text into question and answer entries, which start as pending and disabled.
3. Staff edit, approve or reject each entry. Approved entries are used in replies.
4. Re-importing an unchanged website does nothing. Changed content rejects the old entries and adds new pending ones. Deleting a source deletes its entries.

Answers can also be typed in manually with **Add answer**.

## Follow-ups and reminders

Tasks saved from the workspace, follow-ups scheduled from a conversation and rule-generated tasks are queued for 9:00 AM India time on the due date (or immediately if that has passed). The [scheduled worker](FOLLOW_UP_WORKER.md) turns due jobs into notifications in the workspace bell. No email or WhatsApp reminder is sent. The same run performs [audit retention](AUDIT_RETENTION.md).

## WhatsApp connection

An owner or admin enters the WABA ID, phone-number ID and a system-user access token. The app verifies them with Meta, encrypts the token and stores it. They can check connection health and remove the number. The app does not subscribe the WABA to webhooks; see [WhatsApp integration](WHATSAPP_INTEGRATION.md#meta-webhook-setup).

## Billing and trials

Manual and platform-operated; see [billing](BILLING.md).

## Data controls

Owners and admins can download the workspace as JSON (WhatsApp credentials are not part of it), choose 90, 180 or 365 day audit retention (180 by default) and remove expired audit events.
