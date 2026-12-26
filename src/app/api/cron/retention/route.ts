import { NextRequest, NextResponse } from 'next/server';
import { pruneAllOrganizationAuditHistory } from '@/lib/audit-retention';
import { isAuthorizedCronRequest } from '@/lib/cron-auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await pruneAllOrganizationAuditHistory();
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ error: 'Could not run scheduled audit retention.' }, { status: 503 });
  }
}
