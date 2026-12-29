import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  pruneAllOrganizationAuditHistory: vi.fn(),
}));
vi.mock('@/lib/audit-retention', () => ({
  pruneAllOrganizationAuditHistory: mocks.pruneAllOrganizationAuditHistory,
}));

import { GET } from './route';

const secret = 'automated-retention-cron-secret-with-more-than-32-characters';

function request(authorization?: string) {
  return new NextRequest('https://classpilot.example/api/cron/retention', {
    headers: authorization ? { authorization } : {},
  });
}

describe('audit-retention cron API security boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', secret);
    mocks.pruneAllOrganizationAuditHistory.mockResolvedValue({
      organizations_processed: 2,
      events_removed: 7,
    });
  });

  it('rejects missing and incorrect bearer credentials before database work', async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request('Bearer wrong-secret'))).status).toBe(401);
    expect(mocks.pruneAllOrganizationAuditHistory).not.toHaveBeenCalled();
  });

  it('rejects weak configured secrets', async () => {
    vi.stubEnv('CRON_SECRET', 'short');
    expect((await GET(request('Bearer short'))).status).toBe(401);
    expect(mocks.pruneAllOrganizationAuditHistory).not.toHaveBeenCalled();
  });

  it('runs retention only after successful authorization', async () => {
    const response = await GET(request('Bearer ' + secret));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      organizations_processed: 2,
      events_removed: 7,
    });
    expect(mocks.pruneAllOrganizationAuditHistory).toHaveBeenCalledOnce();
  });

  it('returns a safe service error when retention fails', async () => {
    mocks.pruneAllOrganizationAuditHistory.mockRejectedValue(new Error('database details must not leak'));
    const response = await GET(request('Bearer ' + secret));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'Could not run scheduled audit retention.' });
  });
});
