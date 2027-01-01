import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ submitPublicEnquiry: vi.fn() }));
vi.mock('@/lib/public-enquiry', () => ({ submitPublicEnquiry: mocks.submitPublicEnquiry }));

import { POST } from './route';

const organizationId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const origin = 'https://classpilot.example';
const validBody = {
  organizationId,
  name: 'Student Example',
  email: 'student@example.com',
  program: 'Engineering',
  message: 'Please share admission details.',
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(origin + '/api/public/enquiries', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.10',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe('public enquiry API security boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
    vi.stubEnv('PUBLIC_ENQUIRY_RATE_LIMIT_SECRET', 'automated-test-secret-with-more-than-32-characters');
    mocks.submitPublicEnquiry.mockResolvedValue('accepted');
  });

  it('rejects a missing or untrusted origin before database access', async () => {
    const missing = await POST(new NextRequest(origin + '/api/public/enquiries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(validBody),
    }));
    const foreign = await POST(request(validBody, { origin: 'https://attacker.example' }));

    expect(missing.status).toBe(403);
    expect(foreign.status).toBe(403);
    expect(mocks.submitPublicEnquiry).not.toHaveBeenCalled();
  });

  it('rejects cross-site fetch metadata', async () => {
    const response = await POST(request(validBody, { 'sec-fetch-site': 'cross-site' }));
    expect(response.status).toBe(403);
    expect(mocks.submitPublicEnquiry).not.toHaveBeenCalled();
  });

  it('rejects invalid input before database access', async () => {
    const response = await POST(request({ ...validBody, organizationId: 'not-a-uuid' }));
    expect(response.status).toBe(400);
    expect(mocks.submitPublicEnquiry).not.toHaveBeenCalled();
  });

  it('accepts the honeypot response without creating an enquiry', async () => {
    const response = await POST(request({ ...validBody, website: 'bot-filled-field' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.submitPublicEnquiry).not.toHaveBeenCalled();
  });

  it('submits validated enquiries with an HMAC-derived rate-limit key', async () => {
    const response = await POST(request(validBody));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.submitPublicEnquiry).toHaveBeenCalledOnce();
    const submitted = mocks.submitPublicEnquiry.mock.calls[0][0];
    expect(submitted).toMatchObject({
      organizationId,
      name: validBody.name,
      email: validBody.email,
      program: validBody.program,
      message: validBody.message,
    });
    expect(submitted.rateLimitKey).toMatch(/^[a-f0-9]{64}$/);
    expect(submitted.rateLimitKey).not.toContain('203.0.113.10');
  });

  it('returns rate-limit and configuration failures safely', async () => {
    mocks.submitPublicEnquiry.mockResolvedValueOnce('rate_limited');
    const limited = await POST(request(validBody));
    expect(limited.status).toBe(429);

    vi.stubEnv('PUBLIC_ENQUIRY_RATE_LIMIT_SECRET', 'short');
    const unavailable = await POST(request(validBody));
    expect(unavailable.status).toBe(503);
  });
});

describe('public enquiry client address', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
    vi.stubEnv('PUBLIC_ENQUIRY_RATE_LIMIT_SECRET', 'automated-test-secret-with-more-than-32-characters');
    vi.stubEnv('CLIENT_IP_HEADER', 'cf-connecting-ip');
    mocks.submitPublicEnquiry.mockResolvedValue('accepted');
  });

  it('ignores a forged X-Forwarded-For when a trusted header is configured', async () => {
    await POST(request(validBody, { 'cf-connecting-ip': '203.0.113.20', 'x-forwarded-for': '198.51.100.1' }));
    await POST(request(validBody, { 'cf-connecting-ip': '203.0.113.20', 'x-forwarded-for': '198.51.100.2' }));
    const [first, second] = mocks.submitPublicEnquiry.mock.calls;
    expect(first[0].rateLimitKey).toBe(second[0].rateLimitKey);
  });
});
