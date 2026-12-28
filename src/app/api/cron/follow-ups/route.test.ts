import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  claimFollowUpJobs: vi.fn(),
  finishFollowUpJob: vi.fn(),
  updateOrganizationWorkspaceAdmin: vi.fn(),
  pruneAllOrganizationAuditHistory: vi.fn(),
}));
vi.mock('@/lib/follow-up-jobs', () => ({
  claimFollowUpJobs: mocks.claimFollowUpJobs,
  finishFollowUpJob: mocks.finishFollowUpJob,
}));
vi.mock('@/lib/store', () => ({
  updateOrganizationWorkspaceAdmin: mocks.updateOrganizationWorkspaceAdmin,
}));
vi.mock('@/lib/audit-retention', () => ({
  pruneAllOrganizationAuditHistory: mocks.pruneAllOrganizationAuditHistory,
}));

import { GET } from './route';

const secret = 'automated-cron-secret-with-more-than-32-characters';
const organizationId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const job = { id: 'job-1', organization_id: organizationId, task_id: 'task-1', attempts: 1 };

function request(authorization?: string) {
  return new NextRequest('https://classpilot.example/api/cron/follow-ups', {
    headers: authorization ? { authorization } : {},
  });
}

describe('follow-up cron API security boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', secret);
    mocks.claimFollowUpJobs.mockResolvedValue([]);
    mocks.finishFollowUpJob.mockResolvedValue(undefined);
    mocks.updateOrganizationWorkspaceAdmin.mockResolvedValue(undefined);
    mocks.pruneAllOrganizationAuditHistory.mockResolvedValue({ organizations_processed: 1, events_removed: 0 });
  });

  it('rejects missing and incorrect bearer credentials before claiming jobs', async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request('Bearer wrong-secret'))).status).toBe(401);
    expect(mocks.claimFollowUpJobs).not.toHaveBeenCalled();
  });

  it('rejects weak server secrets', async () => {
    vi.stubEnv('CRON_SECRET', 'short');
    expect((await GET(request('Bearer short'))).status).toBe(401);
    expect(mocks.claimFollowUpJobs).not.toHaveBeenCalled();
  });

  it('processes claimed jobs and runs retention only after authorization', async () => {
    mocks.claimFollowUpJobs.mockResolvedValue([job]);
    mocks.updateOrganizationWorkspaceAdmin.mockImplementation(async (_organizationId, change) => {
      change({
        tasks: [{ id: 'task-1', title: 'Call applicant', done: 0 }],
        notifications: [],
      });
    });

    const response = await GET(request('Bearer ' + secret));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ processed: 1 });
    expect(mocks.updateOrganizationWorkspaceAdmin).toHaveBeenCalledWith(organizationId, expect.any(Function));
    expect(mocks.finishFollowUpJob).toHaveBeenCalledWith('job-1', true);
    expect(mocks.pruneAllOrganizationAuditHistory).toHaveBeenCalledOnce();
  });

  it('marks a failed workspace update for retry without losing the job', async () => {
    mocks.claimFollowUpJobs.mockResolvedValue([job]);
    mocks.updateOrganizationWorkspaceAdmin.mockRejectedValue(new Error('temporary database failure'));

    const response = await GET(request('Bearer ' + secret));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      processed: 1,
      results: [{ id: 'job-1', status: 'retry' }],
    });
    expect(mocks.finishFollowUpJob).toHaveBeenCalledWith('job-1', false, 'temporary database failure');
  });

  it('returns service unavailable when claiming jobs fails', async () => {
    mocks.claimFollowUpJobs.mockRejectedValue(new Error('database unavailable'));
    const response = await GET(request('Bearer ' + secret));
    expect(response.status).toBe(503);
    expect(mocks.pruneAllOrganizationAuditHistory).not.toHaveBeenCalled();
  });
});
