import { describe, expect, it } from 'vitest';
import { parseWhatsAppWebhook } from './payload';

describe('WhatsApp webhook payload parser', () => {
  const payload: unknown = {
    object: 'whatsapp_business_account',
    entry: [{
      id: 'test-waba',
      changes: [{
        field: 'messages',
        value: {
          metadata: { phone_number_id: 'test-phone-id' },
          contacts: [{ wa_id: '919876543210', profile: { name: 'A Student' } }],
          messages: [{
            id: 'wamid.incoming-1',
            from: '919876543210',
            timestamp: '1730000000',
            type: 'text',
            text: { body: 'What are your course fees?' },
          }],
          statuses: [{
            id: 'wamid.outgoing-1',
            status: 'delivered',
            timestamp: '1730000001',
          }],
        },
      }],
    }],
  };

  it('parses incoming text messages and delivery updates', () => {
    const events = parseWhatsAppWebhook(payload);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: 'message',
      wabaId: 'test-waba',
      phoneNumberId: 'test-phone-id',
      providerMessageId: 'wamid.incoming-1',
      from: '919876543210',
      contactName: 'A Student',
      body: 'What are your course fees?',
    });
    expect(events[1]).toMatchObject({
      kind: 'status',
      providerMessageId: 'wamid.outgoing-1',
      status: 'delivered',
    });
  });

  it('ignores malformed and unrelated entries safely', () => {
    expect(parseWhatsAppWebhook({ object: 'other', entry: [null, {}] })).toEqual([]);
  });

  it('does not invent content for unsupported media types', () => {
    const media: unknown = {
      object: 'whatsapp_business_account',
      entry: [{
        id: 'test-waba',
        changes: [{
          field: 'messages',
          value: {
            metadata: { phone_number_id: 'test-phone-id' },
            messages: [{
              id: 'wamid.image-1',
              from: '919876543210',
              timestamp: '1730000000',
              type: 'image',
              image: {},
            }],
          },
        }],
      }],
    };
    expect(parseWhatsAppWebhook(media)[0]).toMatchObject({
      kind: 'message',
      body: 'Received a image message. Open WhatsApp to view the attachment.',
    });
  });
});
