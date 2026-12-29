import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ updateOrganizationWorkspaceAdmin: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/store', () => ({ updateOrganizationWorkspaceAdmin: mocks.updateOrganizationWorkspaceAdmin }));

import { processWhatsAppEvents } from './processor';

function event(kind: 'message' | 'status', statusOrBody: string, timestamp: string, providerMessageId = 'wamid.status-order') {
  if (kind === 'status') return {
    kind, eventKey: `status:${providerMessageId}:${statusOrBody}:${timestamp}`,
    wabaId: '12345678901', phoneNumberId: '98765432109', providerMessageId,
    status: statusOrBody, timestamp,
  } as const;
  return {
    kind, eventKey: `message:${providerMessageId}`,
    wabaId: '12345678901', phoneNumberId: '98765432109', providerMessageId,
    from: '919876543210', contactName: 'Student', body: statusOrBody, timestamp,
  } as const;
}

describe('WhatsApp delivery status ordering', () => {
  let workspace: any;
  beforeEach(() => {
    workspace = {
      leads: [{ id: 'lead-1', name: 'Student', phone: '+919876543210' }],
      conversations: [{ id: 'conversation-1', name: 'Student', channel: 'WhatsApp', status: 'Open', lead: 'lead-1', updated: '2026-01-01T00:00:00.000Z', phoneNumberId: '98765432109' }],
      messages: [{ id: 'message-1', conversation: 'conversation-1', body: 'Hello', sender: 'Agent', created: '2026-01-01T00:00:00.000Z', providerId: 'wamid.status-order', status: 'sent' }],
      whatsappWebhookEvents: [], whatsappMessageStatuses: [], activities: [],
    };
    mocks.updateOrganizationWorkspaceAdmin.mockImplementation(async (_organizationId, callback) => callback(workspace));
  });

  it('does not regress delivered messages when an older sent event arrives later', async () => {
    await processWhatsAppEvents([
      event('status', 'delivered', '2026-01-01T00:02:00.000Z'),
      event('status', 'sent', '2026-01-01T00:01:00.000Z'),
    ], 'organization-1');

    expect(workspace.messages[0].status).toBe('delivered');
    expect(workspace.messages[0].statusUpdatedAt).toBe('2026-01-01T00:02:00.000Z');
  });

  it('keeps only the furthest pending delivery status before the message record exists', async () => {
    workspace.messages = [];
    await processWhatsAppEvents([
      event('status', 'delivered', '2026-01-01T00:02:00.000Z'),
      event('status', 'sent', '2026-01-01T00:01:00.000Z'),
      event('message', 'Hello from the institute', '2026-01-01T00:00:00.000Z'),
    ], 'organization-1');

    expect(workspace.messages).toHaveLength(1);
    expect(workspace.messages[0].status).toBe('delivered');
    expect(workspace.whatsappMessageStatuses).toHaveLength(0);
  });

  it('suppresses a replay by provider message ID after the bounded event history is empty', async () => {
    workspace.whatsappWebhookEvents = [];
    workspace.messages = [{
      id: 'message-existing', conversation: 'conversation-1', body: 'Hello',
      sender: 'Visitor', created: '2026-01-01T00:00:00.000Z',
      providerId: 'wamid.status-order', status: 'received',
    }];
    const originalUpdated = workspace.conversations[0].updated;
    const result = await processWhatsAppEvents([
      event('message', 'Hello again', '2026-01-02T00:00:00.000Z'),
    ], 'organization-1');

    expect(result).toEqual({ processed: 0, duplicates: 1 });
    expect(workspace.messages).toHaveLength(1);
    expect(workspace.activities).toHaveLength(0);
    expect(workspace.conversations[0].updated).toBe(originalUpdated);
  });

  it('ignores unknown provider status values', async () => {
    await processWhatsAppEvents([event('status', 'queued_custom', '2026-01-01T00:03:00.000Z')], 'organization-1');
    expect(workspace.messages[0].status).toBe('sent');
  });
});
