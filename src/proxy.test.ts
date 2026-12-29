import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { proxy } from './proxy';

const now = Math.floor(Date.now() / 1000);
function jwt(exp: number) {
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  return 'header.' + payload + '.signature';
}
function request() {
  const value = new NextRequest('https://classpilot.test/workspace/leads');
  value.cookies.set('cp_access_token', jwt(now - 60));
  value.cookies.set('cp_refresh_token', 'refresh-token');
  return value;
}

describe('session refresh proxy', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('rotates both HTTP-only session cookies after a successful refresh', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      access_token: jwt(now + 3600),
      refresh_token: 'rotated-refresh-token',
      expires_in: 3600,
    }), { status: 200 }));

    const response = await proxy(request());
    expect(response.cookies.get('cp_access_token')?.value).toBe(jwt(now + 3600));
    expect(response.cookies.get('cp_refresh_token')?.value).toBe('rotated-refresh-token');
    expect(response.cookies.get('cp_access_token')?.httpOnly).toBe(true);
  });

  it.each([429, 500, 502, 503])('preserves the existing session when Supabase returns transient HTTP %s', async status => {
    vi.mocked(fetch).mockResolvedValue(new Response('temporarily unavailable', { status }));

    const response = await proxy(request());
    expect(response.cookies.get('cp_access_token')).toBeUndefined();
    expect(response.cookies.get('cp_refresh_token')).toBeUndefined();
    expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
  });

  it('clears the session when Supabase rejects the refresh credential', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('invalid refresh token', { status: 400 }));

    const response = await proxy(request());
    expect(response.cookies.get('cp_access_token')?.value).toBe('');
    expect(response.cookies.get('cp_refresh_token')?.value).toBe('');
  });

  it('does not call Supabase while the access token is still valid', async () => {
    const valid = new NextRequest('https://classpilot.test/workspace/leads');
    valid.cookies.set('cp_access_token', jwt(now + 3600));
    valid.cookies.set('cp_refresh_token', 'refresh-token');

    await proxy(valid);
    expect(fetch).not.toHaveBeenCalled();
  });
});
