import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireTenantContext: vi.fn() }));
vi.mock('@/lib/supabase-auth', () => ({ requireTenantContext: mocks.requireTenantContext }));
import { createBillingInvoice, getBillingOverview, verifyBillingPayment } from './billing-actions';

const tenant = { user:{id:'11111111-1111-4111-8111-111111111111',email:'billing@kurso.in'}, role:'owner', organizationId:'22222222-2222-4222-8222-222222222222', organizationName:'Kurso' };

describe('platform billing actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTenantContext.mockResolvedValue(tenant);
    process.env.KURSOFLOW_BILLING_ADMIN_EMAILS='billing@kurso.in';
    process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co';
    process.env.SUPABASE_SECRET_KEY='sb_secret_test';
    vi.stubGlobal('fetch',vi.fn());
  });

  it('denies users who are not on the platform billing allowlist', async () => {
    mocks.requireTenantContext.mockResolvedValue({...tenant,user:{...tenant.user,email:'owner@institute.test'}});
    const result=await getBillingOverview();
    expect(result.ok).toBe(false);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('loads organizations, subscriptions and invoices using server-only credentials', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify([{id:tenant.organizationId,name:'Kurso'}]),{status:200}))
      .mockResolvedValueOnce(new Response(JSON.stringify([]),{status:200}))
      .mockResolvedValueOnce(new Response(JSON.stringify([]),{status:200}));
    const result=await getBillingOverview();
    expect(result.ok).toBe(true);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(3);
    const [url,init]=vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain('/rest/v1/rpc/kursoflow_list_organizations');
    for (const call of vi.mocked(fetch).mock.calls) {
      expect(call[1]?.headers).toMatchObject({apikey:'sb_secret_test'});
      expect(call[1]?.headers).not.toHaveProperty('Authorization');
      expect(call[1]?.headers).not.toHaveProperty('Accept-Profile');
    }
    expect(init?.method).toBe('POST');
  });

  it('validates invoice input before database writes', async () => {
    const result=await createBillingInvoice({organizationId:'invalid',amountInr:-1,description:'x',dueAt:'bad'});
    expect(result.ok).toBe(false);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('creates a pending invoice with a server-generated invoice number', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify([{id:'33333333-3333-4333-8333-333333333333',invoice_number:'KF-20270101-TEST0001'}]),{status:201}));
    const result=await createBillingInvoice({organizationId:tenant.organizationId,amountInr:1999,description:'Monthly KursoFlow plan',dueAt:'2027-01-10'});
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const request=vi.mocked(fetch).mock.calls[0][1];
    expect(request?.method).toBe('POST');
    expect(String(request?.body)).toContain('"amount_inr":1999');
  });

  it('requires a valid UPI reference before verifying payment', async () => {
    const result=await verifyBillingPayment({invoiceId:'33333333-3333-4333-8333-333333333333',method:'upi',reference:'x'});
    expect(result.ok).toBe(false);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('records payment through the atomic database RPC', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null,{status:204}));
    const result=await verifyBillingPayment({invoiceId:'33333333-3333-4333-8333-333333333333',method:'upi',reference:'UPI123456789'});
    expect(result.ok).toBe(true);
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('/rpc/kursoflow_mark_invoice_paid');
    expect(String(vi.mocked(fetch).mock.calls[0][1]?.body)).toContain('UPI123456789');
  });
});
