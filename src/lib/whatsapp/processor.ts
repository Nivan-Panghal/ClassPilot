import 'server-only';
import { randomUUID } from 'node:crypto';
import { updateOrganizationWorkspaceAdmin } from '@/lib/store';
import type { Message } from '@/lib/domain';
import type { ParsedWhatsAppEvent } from './payload';

const DELIVERY_STATUS_RANK: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };

function shouldAdvanceStatus(currentStatus: string | undefined, currentTimestamp: string | undefined, nextStatus: string, nextTimestamp: string): boolean {
  const currentRank = DELIVERY_STATUS_RANK[currentStatus || ''] || 0;
  const nextRank = DELIVERY_STATUS_RANK[nextStatus] || 0;
  if (!nextRank) return false;
  if (nextRank !== currentRank) return nextRank > currentRank;
  if (currentStatus === 'failed') return false;
  return (Date.parse(nextTimestamp) || 0) >= (currentTimestamp ? Date.parse(currentTimestamp) || 0 : 0);
}

function normalizedPhone(value: string): string {
  return value.replace(/\D/g, '');
}

export async function processWhatsAppEvents(events: ParsedWhatsAppEvent[], organizationId: string): Promise<{ processed: number; duplicates: number }> {
  let processed = 0;
  let duplicates = 0;

  await updateOrganizationWorkspaceAdmin(organizationId, (data) => {
    const history = data.whatsappWebhookEvents ?? [];
    const seen = new Set(history.map((event) => event.eventKey));
    const pendingStatuses = data.whatsappMessageStatuses ?? [];

    for (const event of events) {
      if (seen.has(event.eventKey)) {
        duplicates += 1;
        continue;
      }
      // Provider message IDs are the durable idempotency key for inbound messages.
      // This still suppresses replays after the bounded event-history window expires.
      if (event.kind === 'message' && data.messages.some((message) => message.providerId === event.providerMessageId)) {
        seen.add(event.eventKey);
        duplicates += 1;
        continue;
      }
      seen.add(event.eventKey);
      history.push({ eventKey: event.eventKey, kind: event.kind, receivedAt: new Date().toISOString() });

      if (event.kind === 'message') {
        const phone = normalizedPhone(event.from);
        if (!phone) continue;

        let lead = data.leads.find((candidate) => normalizedPhone(candidate.phone) === phone);
        if (!lead) {
          lead = {
            id: randomUUID(),
            name: event.contactName || event.from,
            email: '',
            phone: '+' + phone,
            program: '',
            source: 'WhatsApp',
            stage: 'New',
            assigned: '',
            notes: '',
            created: event.timestamp,
          };
          data.leads.unshift(lead);
          data.activities??=[];
          data.activities.unshift({id:randomUUID(),lead:lead.id,kind:'created',title:'WhatsApp enquiry received',detail:'New contact started a WhatsApp conversation.',created:event.timestamp});
        } else if (!lead.name || lead.name === lead.phone) {
          lead.name = event.contactName || lead.name;
        }

        let conversation = data.conversations.find(
          (candidate) => candidate.lead === lead?.id && candidate.channel === 'WhatsApp',
        );
        if (!conversation) {
          conversation = {
            id: randomUUID(),
            name: lead.name,
            channel: 'WhatsApp',
            status: 'Open',
            lead: lead.id,
            updated: event.timestamp,
            phoneNumberId: event.phoneNumberId,
          };
          data.conversations.unshift(conversation);
        } else {
          conversation.status = 'Open';
          conversation.updated = event.timestamp;
          conversation.phoneNumberId = event.phoneNumberId;
        }

        const duplicateMessage = data.messages.some((message) => message.providerId === event.providerMessageId);
        if (!duplicateMessage) {
          const message: Message = {
            id: randomUUID(),
            conversation: conversation.id,
            body: event.body,
            sender: 'Visitor',
            created: event.timestamp,
            providerId: event.providerMessageId,
            status: 'received',
          };
          let priorStatusIndex = -1;
          for (let index = pendingStatuses.length - 1; index >= 0; index -= 1) {
            if (pendingStatuses[index].providerMessageId === event.providerMessageId) {
              priorStatusIndex = index;
              break;
            }
          }
          if (priorStatusIndex >= 0) {
            message.status = pendingStatuses[priorStatusIndex].status;
            message.statusUpdatedAt = pendingStatuses[priorStatusIndex].timestamp;
            for (let index = pendingStatuses.length - 1; index >= 0; index -= 1) {
              if (pendingStatuses[index].providerMessageId === event.providerMessageId) pendingStatuses.splice(index, 1);
            }
          }
          data.messages.push(message);
          data.activities??=[];
          data.activities.unshift({id:randomUUID(),lead:lead.id,kind:'message',title:'WhatsApp message received',detail:'Student sent a new WhatsApp message.',created:event.timestamp});
        }
      } else {
        const existing = data.messages.find((message) => message.providerId === event.providerMessageId);
        if (existing) {
          if (shouldAdvanceStatus(existing.status, existing.statusUpdatedAt, event.status, event.timestamp)) {
            existing.status = event.status;
            existing.statusUpdatedAt = event.timestamp;
          }
        } else {
          const pendingIndex = pendingStatuses.findIndex(item => item.providerMessageId === event.providerMessageId);
          const previous = pendingIndex >= 0 ? pendingStatuses[pendingIndex] : undefined;
          if (shouldAdvanceStatus(previous?.status, previous?.timestamp, event.status, event.timestamp)) {
            const next = { providerMessageId: event.providerMessageId, status: event.status, timestamp: event.timestamp };
            if (pendingIndex >= 0) pendingStatuses[pendingIndex] = next;
            else pendingStatuses.push(next);
          }
        }
      }
      processed += 1;
    }

    data.activities = (data.activities ?? []).slice(0,2000);
    data.whatsappWebhookEvents = history.slice(-1000);
    data.whatsappMessageStatuses = pendingStatuses.slice(-500);
  });

  return { processed, duplicates };
}
