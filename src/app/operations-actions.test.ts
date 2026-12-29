import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
  readWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
}));

vi.mock('@/lib/supabase-auth', () => ({
  requireTenantContext: mocks.requireTenantContext,
}));
vi.mock('@/lib/store', () => ({
  readWorkspace: mocks.readWorkspace,
  updateWorkspace: mocks.updateWorkspace,
}));

import { exportWorkspaceData, pruneAuditHistory, saveAuditRetention } from './operations-actions';

const tenant = {
  user: { id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.test' },
  role: 'owner',
  organizationId: '22222222-2222-4222-8222-222222222222',
};

describe('operational server-action authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTenantContext.mockResolvedValue(tenant);
    mocks.readWorkspace.mockResolvedValue({
      org: { name: 'Example Institute' },
      leads: [],
      auditEvents: [],
    });
    mocks.updateWorkspace.mockImplementation(async (mutate: (workspace: Record<string, unknown>) => void) => {
      const workspace: Record<string, unknown> = { auditEvents: [] };
      mutate(workspace);
      return workspace;
    });
  });

  it.each(['manager', 'agent'])('blocks %s from exporting workspace data', async (role) => {
    mocks.requireTenantContext.mockResolvedValue({ ...tenant, role });
    expect(await exportWorkspaceData()).toEqual({ ok: false, error: 'Owners and admins only.' });
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });

  it.each(['manager', 'agent'])('blocks %s from changing audit retention', async (role) => {
    mocks.requireTenantContext.mockResolvedValue({ ...tenant, role });
    expect(await saveAuditRetention(180)).toEqual({ ok: false, error: 'Owners and admins only.' });
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });

  it.each(['manager', 'agent'])('blocks %s from pruning audit history', async (role) => {
    mocks.requireTenantContext.mockResolvedValue({ ...tenant, role });
    expect(await pruneAuditHistory()).toEqual({ ok: false, error: 'Owners and admins only.' });
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });

  it('rejects unsupported retention periods without writing', async () => {
    expect(await saveAuditRetention(30)).toEqual({ ok: false, error: 'Choose 90, 180 or 365 days.' });
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });

  it('allows an owner to save a supported retention period and records an audit event', async () => {
    const result = await saveAuditRetention(90);
    expect(result.ok).toBe(true);
    expect(mocks.updateWorkspace).toHaveBeenCalledOnce();
    const mutate = mocks.updateWorkspace.mock.calls[0][0];
    const workspace: Record<string, unknown> = { auditEvents: [] };
    mutate(workspace);
    expect(workspace.retentionPolicy).toEqual({ auditDays: 90 });
    expect(workspace.auditEvents).toHaveLength(1);
    expect((workspace.auditEvents as Array<Record<string, unknown>>)[0]).toMatchObject({
      actor: 'owner@example.test',
      role: 'owner',
      action: 'settings.update',
      entity: 'retention',
      recordId: tenant.organizationId,
    });
  });

  it('returns an export scoped to the authenticated organization', async () => {
    const result = await exportWorkspaceData();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.filename).toBe('classpilot-workspace-export.json');
      expect(JSON.parse(result.content)).toMatchObject({
        organizationId: tenant.organizationId,
        workspace: { org: { name: 'Example Institute' } },
      });
    }
    expect(mocks.readWorkspace).toHaveBeenCalledOnce();
    expect(mocks.updateWorkspace).toHaveBeenCalledOnce();
  });

  it('fails closed when tenant authentication is unavailable', async () => {
    mocks.requireTenantContext.mockRejectedValue(new Error('No active tenant'));
    expect(await exportWorkspaceData()).toEqual({ ok: false, error: 'Could not export workspace data.' });
    expect(await saveAuditRetention(180)).toEqual({ ok: false, error: 'Could not save retention.' });
    expect(await pruneAuditHistory()).toEqual({ ok: false, error: 'Could not clean up audit history.' });
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });
});
