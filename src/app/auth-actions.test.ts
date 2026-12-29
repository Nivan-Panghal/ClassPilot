import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  authEndpoint: vi.fn(),
  clearAuthCookies: vi.fn(),
  getAuthSession: vi.fn(),
  setActiveOrganizationCookie: vi.fn(),
  setAuthCookies: vi.fn(),
  supabaseAuthFetch: vi.fn(),
}));

vi.mock('@/lib/supabase-auth', () => mocks);

import { createOrganization, signIn, signOut, signUp } from './auth-actions';

describe('authentication server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAuthSession.mockResolvedValue(null);
    mocks.authEndpoint.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
  });

  it('rejects malformed sign-in and sign-up input before calling Supabase', async () => {
    expect(await signIn('not-an-email', 'short')).toMatchObject({ ok: false });
    expect(await signUp('not-an-email', 'short')).toMatchObject({ ok: false });
    expect(mocks.authEndpoint).not.toHaveBeenCalled();
    expect(mocks.setAuthCookies).not.toHaveBeenCalled();
  });

  it('stores a session only after Supabase successfully authenticates', async () => {
    mocks.authEndpoint.mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600 }),
    });

    expect(await signIn('owner@example.test', 'long-enough-password')).toEqual({ ok: true });
    expect(mocks.setAuthCookies).toHaveBeenCalledWith({
      access_token: 'access',
      refresh_token: 'refresh',
      expires_in: 3600,
    });
  });

  it('does not create an institute without an authenticated session', async () => {
    expect(await createOrganization('Example Institute')).toEqual({
      ok: false,
      error: 'Please sign in before creating an institute.',
    });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('validates institute names even when called with an unexpected runtime value', async () => {
    expect(await createOrganization(null as unknown as string)).toMatchObject({ ok: false });
    expect(await createOrganization('x')).toMatchObject({ ok: false });
    expect(mocks.getAuthSession).not.toHaveBeenCalled();
  });

  it('fails safely if membership/session lookup throws during institute creation', async () => {
    mocks.getAuthSession.mockRejectedValue(new Error('auth unavailable'));
    expect(await createOrganization('Example Institute')).toEqual({
      ok: false,
      error: 'Could not create the institute workspace. Check the Supabase configuration.',
    });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('clears local cookies even when remote sign-out fails', async () => {
    mocks.getAuthSession.mockResolvedValue({ user: { id: 'user-1' }, accessToken: 'access' });
    mocks.authEndpoint.mockRejectedValue(new Error('network unavailable'));

    expect(await signOut()).toEqual({ ok: true });
    expect(mocks.clearAuthCookies).toHaveBeenCalledOnce();
  });
});
