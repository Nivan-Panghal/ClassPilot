import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { getAuthenticatedUser } from '@/lib/supabase-auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ confirmation?: string; error?: string }> }) {
  if (await getAuthenticatedUser()) redirect('/start');
  const params = await searchParams;
  return <AuthForm confirmationNotice={params.confirmation === '1'} authError={params.error === 'google'} />;
}
