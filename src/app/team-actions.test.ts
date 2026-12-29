import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getTenantContext: vi.fn(),
  supabaseAuthFetch: vi.fn(),
  revalidatePath: vi.fn(),
  setActiveOrganizationCookie: vi.fn(),
}));

vi.mock('@/lib/supabase-auth', () => ({
  getTenantContext: mocks.getTenantContext,
  supabaseAuthFetch: mocks.supabaseAuthFetch,
  setActiveOrganizationCookie: mocks.setActiveOrganizationCookie,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

import { changeTeamRole, inviteTeamMember, removeTeamMember, revokeTeamInvitation } from './team-actions';

const tenant = {
  user: { id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.test' },
  role: 'owner',
  organizationId: '22222222-2222-4222-8222-222222222222',
  accessToken: 'test-access-token',
};

describe('team administration server-action authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTenantContext.mockResolvedValue(tenant);
    mocks.supabaseAuthFetch.mockResolvedValue(new Response('null', { status: 200 }));
  });

  it('blocks unauthenticated invitations before creating a membership invitation', async () => {
    mocks.getTenantContext.mockResolvedValue(null);
    const form = new FormData();
    form.set('email', 'staff@example.test');
    form.set('role', 'agent');

    expect(await inviteTeamMember(form)).toMatchObject({ ok: false });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('blocks manager invitations before creating a membership invitation', async () => {
    mocks.getTenantContext.mockResolvedValue({ ...tenant, role: 'manager' });
    const form = new FormData();
    form.set('email', 'staff@example.test');
    form.set('role', 'agent');

    expect(await inviteTeamMember(form)).toMatchObject({ ok: false });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('rejects malformed invitation details before calling the membership RPC', async () => {
    const form = new FormData();
    form.set('email', 'not-an-email');
    form.set('role', 'owner');

    expect(await inviteTeamMember(form)).toMatchObject({ ok: false });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('blocks a manager from changing roles before calling the membership RPC', async () => {
    mocks.getTenantContext.mockResolvedValue({ ...tenant, role: 'manager' });
    const result = await changeTeamRole('33333333-3333-4333-8333-333333333333', 'agent');
    expect(result).toEqual({
      ok: false,
      error: 'Only institute owners and admins can manage team members.',
    });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('blocks unauthenticated member removal', async () => {
    mocks.getTenantContext.mockResolvedValue(null);
    const result = await removeTeamMember('33333333-3333-4333-8333-333333333333');
    expect(result).toEqual({ ok: false, error: 'Sign in required.' });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('validates member IDs and role values before invoking the RPC', async () => {
    expect(await changeTeamRole('not-a-uuid', 'owner')).toEqual({
      ok: false,
      error: 'Choose a valid team member and role.',
    });
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });

  it('allows an owner to request a valid role change through the tenant-scoped RPC', async () => {
    const userId = '33333333-3333-4333-8333-333333333333';
    expect(await changeTeamRole(userId, 'manager')).toEqual({ ok: true });
    expect(mocks.supabaseAuthFetch).toHaveBeenCalledWith(
      '/rpc/classpilot_change_member_role',
      tenant.accessToken,
      {
        target_organization: tenant.organizationId,
        target_user: userId,
        new_role: 'manager',
      },
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/workspace/team');
  });

  it('blocks a non-admin from revoking invitations', async () => {
    mocks.getTenantContext.mockResolvedValue({ ...tenant, role: 'agent' });
    const result = await revokeTeamInvitation('44444444-4444-4444-8444-444444444444');
    expect(result.ok).toBe(false);
    expect(mocks.supabaseAuthFetch).not.toHaveBeenCalled();
  });
});
