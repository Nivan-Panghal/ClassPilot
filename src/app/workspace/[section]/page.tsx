import { notFound, redirect } from 'next/navigation';
import { readSnapshot } from '@/lib/store';
import { sections, type Section } from '@/lib/domain';
import { WorkspaceApp } from '@/components/workspace-app';
import { getAuthenticatedUser, getTenantContext } from '@/lib/supabase-auth';
import { getTeamDirectory,getOrganizationOptions } from '@/lib/team';
export const dynamic = 'force-dynamic';
export default async function WorkspacePage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  if (!(await getAuthenticatedUser())) redirect('/login');
  if (!(await getTenantContext())) redirect('/start');
  const snapshot = await readSnapshot();
  const team=section==='team'?await getTeamDirectory():{rows:[],role:snapshot.role};
  const organizations=await getOrganizationOptions();
  return <WorkspaceApp key={section} initial={snapshot.data} section={section as Section} asOf={snapshot.asOf} mode={snapshot.mode} organizationId={snapshot.organizationId} teamRows={team.rows} memberRole={team.role||snapshot.role} organizationOptions={organizations.organizations} selectedOrganizationId={organizations.selectedId} />;
}
