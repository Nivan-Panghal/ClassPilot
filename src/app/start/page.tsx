import { redirect } from 'next/navigation';
import { StartInstitute } from '@/components/start-institute';
import { getAuthenticatedUser, getTenantContext } from '@/lib/supabase-auth';
export const dynamic = 'force-dynamic';
export default async function Start() {
  if (!(await getAuthenticatedUser())) redirect('/login');
  if (await getTenantContext()) redirect('/');
  return <StartInstitute mode="supabase-tenant" />;
}
