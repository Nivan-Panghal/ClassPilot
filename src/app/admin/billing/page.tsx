import { redirect } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/supabase-auth';
import { getBillingOverview } from '@/app/billing-actions';
import { BillingAdmin } from '@/components/billing-admin';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  if (!(await getAuthenticatedUser())) redirect('/login');
  const result = await getBillingOverview();
  if (!result.ok) {
    return <main className="billing-admin"><div className="billing-eyebrow">KURSOFLOW · PLATFORM ADMIN</div><h1>Billing access unavailable</h1><p>{result.error}</p><p>Ask the account administrator to configure the platform billing administrator email and server-side Supabase secret.</p></main>;
  }
  return <BillingAdmin initial={{organizations:result.organizations,subscriptions:result.subscriptions,invoices:result.invoices,adminEmail:result.adminEmail}} />;
}
