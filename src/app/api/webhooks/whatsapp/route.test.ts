import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  findWhatsAppRoute: vi.fn(),
  processWhatsAppEvents: vi.fn(),
}));

vi.mock('@/lib/whatsapp/routing', () => ({ findWhatsAppRoute: mocks.findWhatsAppRoute }));
vi.mock('@/lib/whatsapp/processor', () => ({ processWhatsAppEvents: mocks.processWhatsAppEvents }));

import { GET, POST } from './route';

const appSecret = 'automated-e2e-meta-app-secret';
const verifyToken = 'automated-e2e-verify-token';
const makePayload = (wabaId = '12345678901', phoneNumberId = '98765432109', messageId = 'wamid.e2e-1') => ({
  object: 'whatsapp_business_account',
  entry: [{
    id: wabaId,
    changes: [{
      field: 'messages',
      value: {
        metadata: { phone_number_id: phoneNumberId },
        contacts: [{ wa_id: '919876543210', profile: { name: 'E2E Student' } }],
        messages: [{ id: messageId, from: '919876543210', timestamp: '1760000000', type: 'text', text: { body: 'E2E admissions enquiry' } }],
      },
    }],
  }],
});
function signedRequest(body: unknown, signatureOverride?: string) {
  const raw = JSON.stringify(body);
  const signature = signatureOverride ?? 'sha256=' + createHmac('sha256', appSecret).update(raw).digest('hex');
  return new NextRequest('https://classpilot.test/api/webhooks/whatsapp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature },
    body: raw,
  });
}

describe('WhatsApp webhook end-to-end route boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.META_APP_SECRET = appSecret;
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_only';
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = verifyToken;
    delete process.env.WHATSAPP_TEST_ORGANIZATION_ID;
    delete process.env.WHATSAPP_TEST_WABA_ID;
    delete process.env.WHATSAPP_TEST_PHONE_NUMBER_ID;
    mocks.findWhatsAppRoute.mockResolvedValue({
      organization_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      waba_id: '12345678901',
      phone_number_id: '98765432109',
    });
    mocks.processWhatsAppEvents.mockResolvedValue({ processed: 1, duplicates: 0 });
  });

  it('answers Meta verification only for the configured verify token', async () => {
    const accepted = await GET(new NextRequest('https://classpilot.test/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=' + verifyToken + '&hub.challenge=challenge-123'));
    expect(accepted.status).toBe(200);
    expect(await accepted.text()).toBe('challenge-123');

    const rejected = await GET(new NextRequest('https://classpilot.test/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=challenge-123'));
    expect(rejected.status).toBe(403);
  });

  it('rejects forged webhook signatures before attempting tenant routing', async () => {
    const response = await POST(signedRequest(makePayload(), 'sha256=deadbeef'));
    expect(response.status).toBe(401);
    expect(mocks.findWhatsAppRoute).not.toHaveBeenCalled();
    expect(mocks.processWhatsAppEvents).not.toHaveBeenCalled();
  });

  it('routes a valid event to the organization mapped to its phone-number ID', async () => {
    const response = await POST(signedRequest(makePayload()));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ accepted: true, processed: 1, unrouted: 0 });
    expect(mocks.findWhatsAppRoute).toHaveBeenCalledWith('98765432109');
    expect(mocks.processWhatsAppEvents).toHaveBeenCalledWith(
      [expect.objectContaining({ wabaId: '12345678901', phoneNumberId: '98765432109', body: 'E2E admissions enquiry' })],
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    );
  });

  it('does not write when the webhook WABA does not match the stored phone-number mapping', async () => {
    const response = await POST(signedRequest(makePayload('11111111111')));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ accepted: true, processed: 0, unrouted: 1 });
    expect(mocks.processWhatsAppEvents).not.toHaveBeenCalled();
  });

  it('acknowledges unknown numbers without writing to any organization', async () => {
    mocks.findWhatsAppRoute.mockResolvedValue(null);
    const response = await POST(signedRequest(makePayload()));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ accepted: true, processed: 0, unrouted: 1 });
    expect(mocks.processWhatsAppEvents).not.toHaveBeenCalled();
  });

  it('keeps the development bridge pinned to the exact phone, WABA and organization tuple', async () => {
    mocks.findWhatsAppRoute.mockResolvedValue(null);
    process.env.WHATSAPP_TEST_ORGANIZATION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    process.env.WHATSAPP_TEST_WABA_ID = '12345678901';
    process.env.WHATSAPP_TEST_PHONE_NUMBER_ID = '98765432109';

    const response = await POST(signedRequest(makePayload()));
    expect(response.status).toBe(200);
    expect(mocks.processWhatsAppEvents).toHaveBeenCalledWith(
      [expect.objectContaining({ phoneNumberId: '98765432109' })],
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    );

    mocks.processWhatsAppEvents.mockClear();
    const wrongNumber = await POST(signedRequest(makePayload('12345678901', '99999999999', 'wamid.e2e-2')));
    expect(wrongNumber.status).toBe(200);
    expect(mocks.processWhatsAppEvents).not.toHaveBeenCalled();
  });

  it('fails closed when server-side webhook credentials are missing', async () => {
    delete process.env.META_APP_SECRET;
    const response = await POST(signedRequest(makePayload()));
    expect(response.status).toBe(503);
    expect(mocks.findWhatsAppRoute).not.toHaveBeenCalled();
  });
});
