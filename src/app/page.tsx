import { readSnapshot } from '@/lib/store';
import { WorkspaceApp } from '@/components/workspace-app';
export const dynamic = 'force-dynamic';
export default function Home() { const snapshot=readSnapshot(); return <WorkspaceApp initial={snapshot.data} section="overview" asOf={snapshot.asOf} />; }
