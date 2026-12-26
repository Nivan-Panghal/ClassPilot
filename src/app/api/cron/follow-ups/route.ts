import { NextRequest, NextResponse } from 'next/server';
import { claimFollowUpJobs, finishFollowUpJob } from '@/lib/follow-up-jobs';
import { updateOrganizationWorkspaceAdmin } from '@/lib/store';
import { pruneAllOrganizationAuditHistory } from '@/lib/audit-retention';
import { isAuthorizedCronRequest } from '@/lib/cron-auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let jobs;
  try {
    jobs = await claimFollowUpJobs();
  } catch {
    return NextResponse.json({ error: 'Could not claim follow-up jobs.' }, { status: 503 });
  }

  const results: { id: string; status: 'completed' | 'retry' | 'failed' }[] = [];
  for (const job of jobs) {
    try {
      await updateOrganizationWorkspaceAdmin(job.organization_id, data => {
        const task = data.tasks.find(item => item.id === job.task_id);
        if (!task || task.done) return;
        data.notifications ??= [];
        if (data.notifications.some(item => item.id === job.id)) return;
        data.notifications.unshift({
          id: job.id,
          taskId: job.task_id,
          title: 'Follow-up due',
          body: task.title + ' is due. Open Tasks & follow-ups to take action.',
          created: new Date().toISOString(),
          read: false,
        });
        if (data.notifications.length > 500) data.notifications.length = 500;
      });
      await finishFollowUpJob(job.id, true);
      results.push({ id: job.id, status: 'completed' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown worker error';
      try {
        await finishFollowUpJob(job.id, false, message);
      } catch {
        // A later worker pass can recover the stale lock.
      }
      results.push({ id: job.id, status: job.attempts >= 5 ? 'failed' : 'retry' });
    }
  }

  let retention: { organizations_processed: number; events_removed: number } | { error: string };
  try {
    retention = await pruneAllOrganizationAuditHistory();
  } catch {
    retention = { error: 'Audit retention cleanup failed; the next scheduled run will retry.' };
  }

  return NextResponse.json({ processed: results.length, results, retention });
}
