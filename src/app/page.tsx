import { readSnapshot } from '@/lib/store';
import { WorkspaceApp } from '@/components/workspace-app';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const snapshot=await readSnapshot();
  if(!snapshot.data.org.name) redirect('/start');
  return <WorkspaceApp initial={snapshot.data} section="overview" asOf={snapshot.asOf} mode={snapshot.mode} />;
}
