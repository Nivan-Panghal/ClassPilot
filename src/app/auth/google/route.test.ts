import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getSupabaseAuthConfig: vi.fn() }));
vi.mock('@/lib/supabase-auth', () => mocks);

import { GET } from './route';

describe('Google OAuth start route', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the canonical public app origin rather than the proxy request host', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://flow.kurso.in');
    mocks.getSupabaseAuthConfig.mockReturnValue({
      url: 'https://project.supabase.co',
      anonKey: 'publishable-key',
    });

    const response = await GET(new Request('http://internal-render-host:3000/auth/google'));
    const location = new URL(response.headers.get('location') ?? '');

    expect(location.origin).toBe('https://project.supabase.co');
    expect(location.pathname).toBe('/auth/v1/authorize');
    expect(location.searchParams.get('redirect_to')).toBe('https://flow.kurso.in/auth/callback');
    expect(location.searchParams.get('provider')).toBe('google');
    expect(response.cookies.get('cp_oauth_code_verifier')?.httpOnly).toBe(true);
    expect(response.cookies.get('cp_oauth_code_verifier')?.path).toBe('/auth/callback');
  });

  it('returns a login error if the canonical app URL is missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    mocks.getSupabaseAuthConfig.mockReturnValue({
      url: 'https://project.supabase.co',
      anonKey: 'publishable-key',
    });

    const response = await GET(new Request('https://flow.kurso.in/auth/google'));

    expect(response.headers.get('location')).toBe('https://flow.kurso.in/login?error=google');
  });
});
