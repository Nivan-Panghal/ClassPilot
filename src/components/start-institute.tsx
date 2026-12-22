'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, ArrowRight } from 'lucide-react';
import { saveRecord } from '@/app/actions';

export function StartInstitute({mode}:{mode:string}) {
  const router=useRouter();
  const [error,setError]=useState('');
  const [pending,start]=useTransition();
  return <main className="enquiry-page"><section className="card enquiry-form">
    <span className="metric-icon blue"><Building2 size={20}/></span>
    <div className="eyebrow">CLASSPILOT SETUP</div>
    <h1>Create your institute workspace</h1>
    <p>Enter your institute details to start with an empty workspace. {mode==='postgres'?'Changes will be saved to PostgreSQL.':'Changes will be saved locally.'}</p>
    <form onSubmit={e=>{
      e.preventDefault();const form=new FormData(e.currentTarget);
      const fields:Record<string,string>={name:String(form.get('name')),type:String(form.get('type')),email:String(form.get('email')),location:String(form.get('location')),timezone:String(form.get('timezone')),language:String(form.get('language')),description:'',website:'',assistantName:'ClassPilot Assistant'};
      start(async()=>{const result=await saveRecord('org','',fields);
        if(result.ok) {router.replace('/workspace/setup');router.refresh();} else setError(result.error);
      });
    }}>
      <label>Institute name<input name="name" required maxLength={200}/></label>
      <label>Institute type<select name="type"><option>Training institute</option><option>Tuition centre</option><option>Coaching institute</option><option>Language centre</option><option>Other</option></select></label>
      <label>Contact email<input name="email" type="email" required/></label>
      <label>Location<input name="location"/></label>
      <label>Time zone<input name="timezone" defaultValue="UTC" required/></label>
      <label>Default language<input name="language" defaultValue="English" required/></label>
      {error&&<p className="error">{error}</p>}
      <button className="btn primary" disabled={pending}>{pending?'Creating…':'Create workspace'} <ArrowRight size={16}/></button>
      <p className="form-note">This creates an institute workspace for local development. Account signup is not available yet.</p>
    </form>
  </section></main>;
}
