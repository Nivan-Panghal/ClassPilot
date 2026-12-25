'use client';
import { useState, useTransition } from 'react';
import { ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';

export function EnquiryForm({organizationId,name,programs}:{organizationId:string;name:string;programs:string[]}) {
  const [sent,setSent]=useState(false);
  const [error,setError]=useState('');
  const [pending,start]=useTransition();
  return <main className="enquiry-page"><section className="card enquiry-form">
    <span className="metric-icon blue"><MessageCircle size={20}/></span>
    <h1>Enquire at {name}</h1>
    {sent?<div className="success-message"><CheckCircle2 size={22}/> Your enquiry has been received. Thank you.</div>:<>
      <p>Share your details and the admissions team can follow up with you.</p>
      <form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);
        const payload={organizationId,name:String(form.get('name')||''),email:String(form.get('email')||''),program:String(form.get('program')||''),message:String(form.get('message')||''),website:String(form.get('website')||'')};
        start(async()=>{setError('');try {
          const response=await fetch('/api/public/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
          const result=await response.json().catch(()=>({}));
          if(response.ok&&result.ok) setSent(true);
          else setError(result.error||'Could not submit the enquiry. Please try again.');
        } catch {setError('Could not submit the enquiry. Check your connection and try again.');}});
      }}>
        <label>Your name<input name="name" required maxLength={120}/></label>
        <label>Email<input name="email" type="email" required maxLength={254}/></label>
        <label>Program<select name="program"><option value="">General enquiry</option>{programs.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
        <label>Message<textarea name="message" rows={3} maxLength={2000}/></label>
        <label aria-hidden="true" style={{position:'absolute',left:'-10000px',width:1,height:1,overflow:'hidden'}} tabIndex={-1}>Website<input name="website" type="text" autoComplete="off" tabIndex={-1}/></label>
        <p className="form-note">Your details will be shared with {name} for admissions follow-up.</p>
        {error&&<p className="error">{error}</p>}
        <button className="btn primary" disabled={pending}>{pending?'Submitting…':'Submit enquiry'} <ArrowRight size={16}/></button>
      </form></>}
  </section></main>;
}
