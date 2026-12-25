import { afterEach, describe, expect, it, vi } from 'vitest';
import { decryptWhatsAppToken, encryptWhatsAppToken } from './credentials';

describe('WhatsApp credential encryption', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('encrypts and decrypts tokens using authenticated encryption', () => {
    vi.stubEnv('WHATSAPP_CREDENTIALS_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'));
    const encrypted = encryptWhatsAppToken('test-access-token-value');
    expect(encrypted.ciphertext).not.toContain('test-access-token-value');
    expect(decryptWhatsAppToken(encrypted)).toBe('test-access-token-value');
  });

  it('uses a unique nonce for each encryption', () => {
    vi.stubEnv('WHATSAPP_CREDENTIALS_ENCRYPTION_KEY', Buffer.alloc(32, 9).toString('base64'));
    const first = encryptWhatsAppToken('same-token');
    const second = encryptWhatsAppToken('same-token');
    expect(first.nonce).not.toBe(second.nonce);
  });

  it('rejects tampered ciphertext', () => {
    vi.stubEnv('WHATSAPP_CREDENTIALS_ENCRYPTION_KEY', Buffer.alloc(32, 3).toString('base64'));
    const encrypted = encryptWhatsAppToken('test-token');
    expect(() => decryptWhatsAppToken({ ...encrypted, ciphertext: (encrypted.ciphertext[0] === 'A' ? 'B' : 'A') + encrypted.ciphertext.slice(1) })).toThrow();
  });

  it('fails closed when the encryption key is missing or malformed', () => {
    vi.stubEnv('WHATSAPP_CREDENTIALS_ENCRYPTION_KEY', '');
    expect(() => encryptWhatsAppToken('test-token')).toThrow();
  });
});
