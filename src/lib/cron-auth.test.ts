import { describe, expect, it } from 'vitest';
import { isAuthorizedCronRequest } from './cron-auth';

const secret = 'a-long-random-cron-secret-with-more-than-32-characters';

describe('cron request authorization', () => {
  it('accepts the exact bearer token', () => {
    expect(isAuthorizedCronRequest(`Bearer ${secret}`, secret)).toBe(true);
  });

  it('accepts case-insensitive bearer scheme', () => {
    expect(isAuthorizedCronRequest(`bearer ${secret}`, secret)).toBe(true);
  });

  it('rejects missing, malformed and incorrect authorization headers', () => {
    expect(isAuthorizedCronRequest(null, secret)).toBe(false);
    expect(isAuthorizedCronRequest(secret, secret)).toBe(false);
    expect(isAuthorizedCronRequest(`Basic ${secret}`, secret)).toBe(false);
    expect(isAuthorizedCronRequest(`Bearer ${secret}x`, secret)).toBe(false);
  });

  it('fails closed when the configured secret is too short', () => {
    expect(isAuthorizedCronRequest('Bearer short', 'short')).toBe(false);
  });
});
