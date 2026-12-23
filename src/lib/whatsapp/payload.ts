type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : null;
}
function stringValue(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
function messageText(message: UnknownRecord): string {
  const type = stringValue(message.type);
  if (type === 'text') return stringValue(record(message.text)?.body).trim();
  if (type === 'button') return stringValue(record(message.button)?.text).trim();
  if (type === 'interactive') {
    const interactive = record(message.interactive);
    return stringValue(record(interactive?.button_reply)?.title || record(interactive?.list_reply)?.title).trim();
  }
  if (type === 'image' || type === 'video' || type === 'document') {
    const media = record(message[type]);
    const caption = stringValue(media?.caption).trim();
    return caption || 'Received a ' + type + ' message. Open WhatsApp to view the attachment.';
  }
  return type ? 'Received a ' + type + ' message. Open WhatsApp to view it.' : 'Received a WhatsApp message.';
}
function toIsoTimestamp(value: unknown): string {
  const raw = stringValue(value);
  const seconds = Number(raw);
  if (raw && Number.isFinite(seconds) && seconds > 0) return new Date(seconds * 1000).toISOString();
  return new Date().toISOString();
}

export type ParsedWhatsAppEvent =
  | {
      kind: 'message';
      eventKey: string;
      wabaId: string;
      phoneNumberId: string;
      providerMessageId: string;
      from: string;
      contactName: string;
      body: string;
      timestamp: string;
    }
  | {
      kind: 'status';
      eventKey: string;
      wabaId: string;
      phoneNumberId: string;
      providerMessageId: string;
      status: string;
      timestamp: string;
    };

export function parseWhatsAppWebhook(payload: unknown): ParsedWhatsAppEvent[] {
  const root = record(payload);
  const entries = Array.isArray(root?.entry) ? root.entry : [];
  const result: ParsedWhatsAppEvent[] = [];

  for (const entryValue of entries) {
    const entry = record(entryValue);
    if (!entry) continue;
    const wabaId = stringValue(entry.id);
    const changes = Array.isArray(entry.changes) ? entry.changes : [];

    for (const changeValue of changes) {
      const change = record(changeValue);
      if (stringValue(change?.field) !== 'messages') continue;
      const value = record(change?.value);
      if (!value) continue;
      const metadata = record(value.metadata);
      const phoneNumberId = stringValue(metadata?.phone_number_id);
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const contactNames = new Map<string, string>();

      for (const contactValue of contacts) {
        const contact = record(contactValue);
        if (!contact) continue;
        const waId = stringValue(contact.wa_id);
        const name = stringValue(record(contact.profile)?.name);
        if (waId) contactNames.set(waId, name);
      }

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const messageValue of messages) {
        const message = record(messageValue);
        if (!message) continue;
        const providerMessageId = stringValue(message.id);
        const from = stringValue(message.from);
        if (!providerMessageId || !from) continue;
        result.push({
          kind: 'message',
          eventKey: 'message:' + providerMessageId,
          wabaId,
          phoneNumberId,
          providerMessageId,
          from,
          contactName: contactNames.get(from) || from,
          body: messageText(message),
          timestamp: toIsoTimestamp(message.timestamp),
        });
      }

      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const statusValue of statuses) {
        const statusRecord = record(statusValue);
        if (!statusRecord) continue;
        const providerMessageId = stringValue(statusRecord.id);
        const status = stringValue(statusRecord.status);
        if (!providerMessageId || !status) continue;
        const timestamp = toIsoTimestamp(statusRecord.timestamp);
        result.push({
          kind: 'status',
          eventKey: ['status', providerMessageId, status, timestamp].join(':'),
          wabaId,
          phoneNumberId,
          providerMessageId,
          status,
          timestamp,
        });
      }
    }
  }

  return result;
}
