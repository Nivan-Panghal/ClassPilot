'use server';

import { requireTenantContext } from '@/lib/supabase-auth';
import { buildSupabaseAdminHeaders } from '@/lib/supabase-headers';

type Organization = { id: string; name: string };
type Subscription = { organization_id: string; status: string; trial_started_at: string; trial_ends_at: string; current_period_ends_at: string | null };
type Invoice = { id: string; organization_id: string; invoice_number: string; amount_inr: number; description: string; status: string; issued_at: string; due_at: string; paid_at: string | null; payment_method: string | null; payment_reference: string | null; verified_by: string | null };

function billingAdmin(email: string | undefined): boolean {
  const allowed = (process.env.KURSOFLOW_BILLING_ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email && allowed.includes(email.toLowerCase()));
}

async function requireBillingAdmin() {
  const tenant = await requireTenantContext();
  if (!billingAdmin(tenant.user.email)) throw new Error('Platform billing administrator access is required.');
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Server-side Supabase billing configuration is missing.');
  return { tenant, url, key };
}

async function dbRequest<T>(url: string, key: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url + '/rest/v1/' + path, {
    ...init,
    cache: 'no-store',
    headers: {
      ...buildSupabaseAdminHeaders(key),
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!response.ok) throw new Error('Billing database request failed (' + response.status + ').');
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export async function getBillingOverview() {
  try {
    const { tenant, url, key } = await requireBillingAdmin();
    const [organizations, subscriptions, invoices] = await Promise.all([
      dbRequest<Organization[]>(url,key,'rpc/kursoflow_list_organizations', { method: 'POST', body: '{}' }),
      dbRequest<Subscription[]>(url,key,'kursoflow_subscriptions?select=organization_id,status,trial_started_at,trial_ends_at,current_period_ends_at'),
      dbRequest<Invoice[]>(url,key,'kursoflow_invoices?select=id,organization_id,invoice_number,amount_inr,description,status,issued_at,due_at,paid_at,payment_method,payment_reference,verified_by&order=created_at.desc'),
    ]);
    return { ok: true as const, organizations, subscriptions, invoices, adminEmail: tenant.user.email || '' };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : 'Could not load billing.' };
  }
}

export async function createBillingInvoice(input: { organizationId: string; amountInr: number; description: string; dueAt: string }) {
  try {
    const { url, key } = await requireBillingAdmin();
    const amount = Number(input.amountInr);
    const description = String(input.description || '').trim();
    const due = new Date(input.dueAt);
    if (!/^[0-9a-f-]{36}$/i.test(input.organizationId) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000 || !/^\d{4}-\d{2}-\d{2}$/.test(input.dueAt) || Number.isNaN(due.getTime()) || description.length < 3 || description.length > 500) {
      return { ok: false as const, error: 'Enter a valid institute, positive INR amount, description and due date.' };
    }
    const invoiceNumber = 'KF-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '-' + crypto.randomUUID().slice(0,8).toUpperCase();
    const rows = await dbRequest<Invoice[]>(url,key,'kursoflow_invoices?select=id,invoice_number,organization_id,amount_inr,description,status,issued_at,due_at,paid_at,payment_method,payment_reference,verified_by',{
      method:'POST',
      headers:{Prefer:'return=representation'},
      body:JSON.stringify({organization_id:input.organizationId,invoice_number:invoiceNumber,amount_inr:amount,description,due_at:new Date(input.dueAt+'T23:59:59.000Z').toISOString()}),
    });
    return { ok:true as const, invoice:rows[0] };
  } catch (error) {
    return { ok:false as const,error:error instanceof Error?error.message:'Could not create invoice.' };
  }
}

export async function verifyBillingPayment(input: { invoiceId: string; method: 'upi'|'bank_transfer'|'other'; reference: string }) {
  try {
    const { tenant, url, key } = await requireBillingAdmin();
    const reference = String(input.reference || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(input.invoiceId) || !['upi','bank_transfer','other'].includes(input.method) || reference.length < 3 || reference.length > 120) {
      return { ok:false as const,error:'Enter a valid payment method and transaction reference.' };
    }
    await dbRequest<unknown>(url,key,'rpc/kursoflow_mark_invoice_paid',{
      method:'POST',
      body:JSON.stringify({target_invoice:input.invoiceId,payment_method_value:input.method,payment_reference_value:reference,verifier_value:tenant.user.email || 'Platform billing administrator'}),
    });
    return { ok:true as const };
  } catch (error) {
    return { ok:false as const,error:error instanceof Error?error.message:'Could not verify payment.' };
  }
}
