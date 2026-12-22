import { redirect } from 'next/navigation';
import { readWorkspace, storageMode } from '@/lib/store';
import { StartInstitute } from '@/components/start-institute';
export const dynamic='force-dynamic';
export default async function Start() {
  const data=await readWorkspace();
  if(data.org.name) redirect('/');
  return <StartInstitute mode={storageMode()}/>;
}
