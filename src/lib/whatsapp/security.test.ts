import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { constantTimeStringEqual, verifyWhatsAppSignature } from './security';

describe('WhatsApp webhook security', () => {
  const secret = 'test-app-secret';
  const body = '{"object":"whatsapp_business_account","entry":[]}';
  const signature = 'sha256=' + createHmac('sha256', secret).update(body, 'utf8').digest('hex');

  it('accepts a correctly signed raw body', () => {
    expect(verifyWhatsAppSignature(body, signature, secret)).toBe(true);
  });

  it('rejects a modified body', () => {
    expect(verifyWhatsAppSignature(body + ' ', signature, secret)).toBe(false);
  });

  it('rejects missing or malformed signatures', () => {
    expect(verifyWhatsAppSignature(body, null, secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, 'not-a-signature', secret)).toBe(false);
  });

  it('compares verification tokens without accepting unequal values', () => {
    expect(constantTimeStringEqual('same-token', 'same-token')).toBe(true);
    expect(constantTimeStringEqual('same-token', 'different-token')).toBe(false);
    expect(constantTimeStringEqual('', 'x')).toBe(false);
  });
});
