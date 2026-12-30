import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ authEndpoint: vi.fn() }));
vi.mock('@/lib/supabase-auth', () => mocks);

import { GET } from './route';

describe('Google OAuth callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('persists both session cookies on the redirect to institute setup', async () => {
    mocks.authEndpoint.mockResolvedValue({
      ok: true,
      json: async () => ({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        expires_in: 3600,
      }),
    });
    const request = new NextRequest('https://flow.kurso.in/auth/callback?code=one-time-code');
    request.cookies.set('cp_oauth_code_verifier', 'pkce-verifier');

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://flow.kurso.in/start');
    expect(response.cookies.get('cp_access_token')?.value).toBe('access-token');
    expect(response.cookies.get('cp_refresh_token')?.value).toBe('refresh-token');
    expect(response.cookies.get('cp_access_token')?.httpOnly).toBe(true);
    expect(response.cookies.get('cp_refresh_token')?.httpOnly).toBe(true);
    expect(response.cookies.get('cp_oauth_code_verifier')?.maxAge).toBe(0);
    expect(mocks.authEndpoint).toHaveBeenCalledWith('/token?grant_type=pkce', {
      auth_code: 'one-time-code',
      code_verifier: 'pkce-verifier',
    });
  });

  it('uses the configured public origin when the proxy request URL is internal', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://flow.kurso.in');
    mocks.authEndpoint.mockResolvedValue({ ok: true, json: async () => ({ access_token: 'access-token', refresh_token: 'refresh-token' }) });
    const request = new NextRequest('http://localhost:10000/auth/callback?code=one-time-code');
    request.cookies.set('cp_oauth_code_verifier', 'pkce-verifier');
    const response = await GET(request);
    expect(response.headers.get('location')).toBe('https://flow.kurso.in/start');
    vi.unstubAllEnvs();
  });

  it('returns to login and clears the verifier when the callback has no code', async () => {
    const request = new NextRequest('https://flow.kurso.in/auth/callback');
    request.cookies.set('cp_oauth_code_verifier', 'pkce-verifier');

    const response = await GET(request);

    expect(response.headers.get('location')).toBe('https://flow.kurso.in/login?error=google');
    expect(response.cookies.get('cp_oauth_code_verifier')?.maxAge).toBe(0);
    expect(mocks.authEndpoint).not.toHaveBeenCalled();
  });

  it('returns to login when Supabase rejects the PKCE exchange', async () => {
    mocks.authEndpoint.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'invalid_grant' }),
    });
    const request = new NextRequest('https://flow.kurso.in/auth/callback?code=bad-code');
    request.cookies.set('cp_oauth_code_verifier', 'pkce-verifier');

    const response = await GET(request);

    expect(response.headers.get('location')).toBe('https://flow.kurso.in/login?error=google');
    expect(response.cookies.get('cp_access_token')).toBeUndefined();
    expect(response.cookies.get('cp_refresh_token')).toBeUndefined();
  });
});
