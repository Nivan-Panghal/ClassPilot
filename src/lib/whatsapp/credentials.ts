import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const WHATSAPP_TOKEN_ENCRYPTION_VERSION = 1;

export type EncryptedWhatsAppToken = {
  ciphertext: string;
  nonce: string;
  authTag: string;
  keyVersion: number;
};

function encryptionKey(): Buffer {
  const encoded = process.env.WHATSAPP_CREDENTIALS_ENCRYPTION_KEY || '';
  let key: Buffer;
  try {
    key = Buffer.from(encoded, 'base64');
  } catch {
    throw new Error('WhatsApp credential encryption is not configured.');
  }
  if (key.length !== 32) {
    throw new Error('WhatsApp credential encryption is not configured.');
  }
  return key;
}

export function encryptWhatsAppToken(token: string): EncryptedWhatsAppToken {
  if (!token || token.length > 4096) throw new Error('Invalid WhatsApp access token.');
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), nonce);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64url'),
    nonce: nonce.toString('base64url'),
    authTag: cipher.getAuthTag().toString('base64url'),
    keyVersion: WHATSAPP_TOKEN_ENCRYPTION_VERSION,
  };
}

export function decryptWhatsAppToken(value: EncryptedWhatsAppToken): string {
  if (value.keyVersion !== WHATSAPP_TOKEN_ENCRYPTION_VERSION) {
    throw new Error('WhatsApp credential encryption key version is unsupported.');
  }
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      encryptionKey(),
      Buffer.from(value.nonce, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(value.authTag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(value.ciphertext, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new Error('WhatsApp credentials could not be decrypted.');
  }
}
