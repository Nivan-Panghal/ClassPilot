'use client';

import { useState, useTransition } from 'react';
import { createBillingInvoice, getBillingOverview, verifyBillingPayment } from '@/app/billing-actions';

type Org = { id:string; name:string };
type Subscription = { organization_id:string; status:string; trial_started_at:string; trial_ends_at:string; current_period_ends_at:string|null };
type Invoice = { id:string; organization_id:string; invoice_number:string; amount_inr:number; description:string; status:string; issued_at:string; due_at:string; paid_at:string|null; payment_method:string|null; payment_reference:string|null; verified_by:string|null };

function date(value:string|null|undefined) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
}

export function BillingAdmin({initial}:{initial:{organizations:Org[];subscriptions:Subscription[];invoices:Invoice[];adminEmail:string}}) {
  const [organizations,setOrganizations]=useState(initial.organizations);
  const [subscriptions,setSubscriptions]=useState(initial.subscriptions);
  const [invoices,setInvoices]=useState(initial.invoices);
  const [orgId,setOrgId]=useState(initial.organizations[0]?.id??'');
  const [amount,setAmount]=useState('');
  const [description,setDescription]=useState('KursoFlow monthly subscription');
  const [dueAt,setDueAt]=useState(new Date(Date.now()+7*86400000).toISOString().slice(0,10));
  const [references,setReferences]=useState<Record<string,string>>({});
  const [methods,setMethods]=useState<Record<string,'upi'|'bank_transfer'|'other'>>({});
  const [notice,setNotice]=useState('');
  const [pending,startTransition]=useTransition();

  function reload() {
    startTransition(async()=>{
      const result=await getBillingOverview();
      if(!result.ok){setNotice(result.error);return;}
      setOrganizations(result.organizations);setSubscriptions(result.subscriptions);setInvoices(result.invoices);
      setNotice('Billing records refreshed.');
    });
  }

  function issueInvoice() {
    setNotice('');
    startTransition(async()=>{
      const result=await createBillingInvoice({organizationId:orgId,amountInr:Number(amount),description,dueAt});
      if(!result.ok){setNotice(result.error);return;}
      setInvoices(current=>[result.invoice,...current]);setAmount('');
      setNotice('Invoice '+result.invoice.invoice_number+' created. Send the invoice and your UPI QR to the institute.');
    });
  }

  function verify(invoiceId:string) {
    setNotice('');
    startTransition(async()=>{
      const result=await verifyBillingPayment({invoiceId,method:methods[invoiceId]||'upi',reference:references[invoiceId]||''});
      if(!result.ok){setNotice(result.error);return;}
      const refreshed=await getBillingOverview();
      if(refreshed.ok){setOrganizations(refreshed.organizations);setSubscriptions(refreshed.subscriptions);setInvoices(refreshed.invoices);}
      setNotice('Payment verified. Subscription activated/extended for 30 days.');
    });
  }

  const orgName=(id:string)=>organizations.find(o=>o.id===id)?.name||id;
  const subscription=(id:string)=>subscriptions.find(s=>s.organization_id===id);
  const statusClass=(status:string)=>'billing-status billing-'+status;

  return <main className="billing-admin">
    <header className="billing-header">
      <div><div className="billing-eyebrow">KURSOFLOW · PLATFORM ADMIN</div><h1>Billing & trials</h1><p>Manage institute trials, invoices and manually verified payments.</p></div>
      <button className="btn secondary" disabled={pending} onClick={reload}>Refresh records</button>
    </header>
    <div className="billing-note"><b>Payment workflow:</b> Create an invoice, send it with your business UPI QR, verify the received payment in your payment account, then record its UPI reference below. Never mark a payment paid based only on a customer screenshot.</div>
    <section className="card billing-card">
      <h2>Create an invoice</h2>
      <div className="billing-form">
        <label>Institute<select value={orgId} onChange={e=>setOrgId(e.target.value)}>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label>Amount (INR)<input inputMode="decimal" type="number" min="1" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 1999"/></label>
        <label>Invoice description<input value={description} maxLength={500} onChange={e=>setDescription(e.target.value)}/></label>
        <label>Due date<input type="date" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label>
      </div>
      <button className="btn primary" disabled={pending||!orgId||!amount||Number(amount)<=0||description.trim().length<3} onClick={issueInvoice}>Create invoice</button>
    </section>
    <section className="card billing-card">
      <h2>Institute subscriptions</h2>
      {organizations.length?<div className="billing-table-wrap"><table className="billing-table"><thead><tr><th>Institute</th><th>Status</th><th>Trial ends</th><th>Paid through</th></tr></thead><tbody>{organizations.map(o=>{const s=subscription(o.id);return <tr key={o.id}><td><b>{o.name}</b></td><td><span className={statusClass(s?.status||'missing')}>{s?.status||'not configured'}</span></td><td>{date(s?.trial_ends_at)}</td><td>{date(s?.current_period_ends_at)}</td></tr>;})}</tbody></table></div>:<p>No institutes found.</p>}
    </section>
    <section className="card billing-card">
      <h2>Invoices & payment verification</h2>
      {invoices.length?<div className="billing-invoices">{invoices.map(i=><article className="billing-invoice" key={i.id}>
        <div className="billing-invoice-top"><div><b>{i.invoice_number}</b><p>{orgName(i.organization_id)} · {i.description}</p></div><strong>₹{Number(i.amount_inr).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong><span className={statusClass(i.status)}>{i.status}</span></div>
        <p className="billing-meta">Issued {date(i.issued_at)} · Due {date(i.due_at)}{i.paid_at?' · Paid '+date(i.paid_at):''}</p>
        {i.status==='pending'?<div className="billing-verify">
          <select value={methods[i.id]||'upi'} onChange={e=>setMethods(v=>({...v,[i.id]:e.target.value as 'upi'|'bank_transfer'|'other'}))}><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select>
          <input value={references[i.id]||''} onChange={e=>setReferences(v=>({...v,[i.id]:e.target.value}))} placeholder="UPI transaction reference / UTR"/>
          <button className="btn primary" disabled={pending||(references[i.id]||'').trim().length<3} onClick={()=>verify(i.id)}>Verify payment & activate</button>
        </div>:<p className="billing-meta">Verified by {i.verified_by||'—'} · {i.payment_method||'—'} · Reference {i.payment_reference||'—'}</p>}
      </article>)}</div>:<p>No invoices yet.</p>}
    </section>
    {notice&&<p className="billing-notice" role="status">{notice}</p>}
    <p className="billing-footer">Signed in as {initial.adminEmail}. Access is restricted to the configured platform billing administrator.</p>
  </main>;
}
