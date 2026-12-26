'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ArrowRight } from 'lucide-react';
import { createOrganization } from '@/app/auth-actions';
import { BRAND } from '@/lib/brand';

export function StartInstitute({mode}:{mode:string}) {
  const router=useRouter();
  const [error,setError]=useState('');
  const [pending,start]=useTransition();
  return <main className="enquiry-page"><section className="card enquiry-form">
    <span className="metric-icon blue"><Building2 size={20}/></span>
    <div className="eyebrow">{BRAND.name.toUpperCase()} SETUP</div>
    <h1>Create your institute workspace</h1>
    <p>Your institute gets its own private workspace. Invite your colleagues and manage enquiries together once your workspace is ready.</p>
    <form onSubmit={e=>{
      e.preventDefault();const form=new FormData(e.currentTarget);
      const name=String(form.get('name')||'');
      start(async()=>{const result=await createOrganization(name);
        if(result.ok) {router.replace('/');router.refresh();} else setError(result.error);
      });
    }}>
      <label>Institute name<input name="name" required minLength={2} maxLength={120}/></label>
      {error&&<p className="error">{error}</p>}
      <button className="btn primary" disabled={pending}>{pending?'Creating…':'Create workspace'} <ArrowRight size={16}/></button>
      <p className="form-note">Your account will become the owner of this institute workspace.</p>
    </form>
  </section></main>;
}
