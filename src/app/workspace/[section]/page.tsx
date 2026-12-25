import { notFound, redirect } from 'next/navigation';
import { readSnapshot } from '@/lib/store';
import { sections, type Section } from '@/lib/domain';
import { WorkspaceApp } from '@/components/workspace-app';
import { getAuthenticatedUser, getTenantContext } from '@/lib/supabase-auth';
export const dynamic = 'force-dynamic';
export default async function WorkspacePage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  if (!(await getAuthenticatedUser())) redirect('/login');
  if (!(await getTenantContext())) redirect('/start');
  const snapshot = await readSnapshot();
  return <WorkspaceApp key={section} initial={snapshot.data} section={section as Section} asOf={snapshot.asOf} mode={snapshot.mode} organizationId={snapshot.organizationId} />;
}
