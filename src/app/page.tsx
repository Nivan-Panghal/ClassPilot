import { readSnapshot } from '@/lib/store';
import { WorkspaceApp } from '@/components/workspace-app';
import { redirect } from 'next/navigation';
import { getAuthenticatedUser, getTenantContext } from '@/lib/supabase-auth';
import { getOrganizationOptions } from '@/lib/team';
import Welcome from './welcome/page';
export const dynamic = 'force-dynamic';
export default async function Home() {
  if (!(await getAuthenticatedUser())) return <Welcome />;
  if (!(await getTenantContext())) redirect('/start');
  const snapshot = await readSnapshot();
  const organizations=await getOrganizationOptions();
  return <WorkspaceApp initial={snapshot.data} section="overview" asOf={snapshot.asOf} mode={snapshot.mode} organizationId={snapshot.organizationId} teamRows={[]} memberRole={snapshot.role} organizationOptions={organizations.organizations} selectedOrganizationId={organizations.selectedId} />;
}
