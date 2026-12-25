import { readSnapshot } from '@/lib/store';
import { WorkspaceApp } from '@/components/workspace-app';
import { redirect } from 'next/navigation';
import { getAuthenticatedUser, getTenantContext } from '@/lib/supabase-auth';
export const dynamic = 'force-dynamic';
export default async function Home() {
  if (!(await getAuthenticatedUser())) redirect('/login');
  if (!(await getTenantContext())) redirect('/start');
  const snapshot = await readSnapshot();
  return <WorkspaceApp initial={snapshot.data} section="overview" asOf={snapshot.asOf} mode={snapshot.mode} organizationId={snapshot.organizationId} />;
}
