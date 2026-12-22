'use client';
import { useState, useTransition } from 'react';
import { submitEnquiry } from '@/app/actions';
import { ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
export function EnquiryForm({name,programs}:{name:string;programs:string[]}) {
  const [sent,setSent]=useState(false);
  const [error,setError]=useState('');
  const [pending,start]=useTransition();
  return <main className="enquiry-page"><section className="card enquiry-form">
    <span className="metric-icon blue"><MessageCircle size={20}/></span>
    <h1>Enquire at {name}</h1>
    {sent?<div className="success-message"><CheckCircle2 size={22}/> Your enquiry has been saved. Thank you.</div>:<>
      <p>Share your details and the team can follow up with you.</p>
      <form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);
        start(async()=>{const result=await submitEnquiry({name:String(form.get('name')),email:String(form.get('email')),program:String(form.get('program')),message:String(form.get('message'))});
          if(result.ok) setSent(true);else setError(result.error);});
      }}>
        <label>Your name<input name="name" required maxLength={200}/></label>
        <label>Email<input name="email" type="email" required maxLength={254}/></label>
        <label>Program<select name="program"><option value="">General enquiry</option>{programs.map(p=><option key={p}>{p}</option>)}</select></label>
        <label>Message<textarea name="message" rows={3} maxLength={2000}/></label>
        <p className="form-note">Your details will be saved in this institute workspace for follow-up.</p>
        {error&&<p className="error">{error}</p>}
        <button className="btn primary" disabled={pending}>{pending?'Saving…':'Submit enquiry'} <ArrowRight size={16}/></button>
      </form></>}
  </section></main>;
}
