import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/supabase-auth', () => ({
  getSupabaseAuthConfig: () => ({
    url: 'https://project.supabase.co',
    anonKey: 'test-publishable-key',
  }),
}));

import { GET } from './route';

describe('Google OAuth start route', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the public app origin instead of the internal Render request URL', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://flow.kurso.in');
    const request = new NextRequest('http://localhost:10000/auth/google');

    const response = await GET(request);
    const location = new URL(response.headers.get('location') ?? '');

    expect(location.origin).toBe('https://project.supabase.co');
    expect(location.searchParams.get('redirect_to')).toBe('https://flow.kurso.in/auth/callback');
    expect(response.cookies.get('cp_oauth_code_verifier')?.httpOnly).toBe(true);
  });
});
