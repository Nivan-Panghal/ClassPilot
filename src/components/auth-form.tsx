'use client';
import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, signUp } from '@/app/auth-actions';
import { BRAND } from '@/lib/brand';

export function AuthForm({confirmationNotice=false}:{confirmationNotice?:boolean}) {
  const router=useRouter();
  const [mode,setMode]=useState<'signin'|'signup'>('signin');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState(confirmationNotice?'Check your email for the confirmation link, then sign in.':'');
  const [pending,startTransition]=useTransition();
  function submit(event:FormEvent) {
    event.preventDefault();setError('');setNotice('');
    startTransition(async()=>{
      const result=mode==='signin'?await signIn(email,password):await signUp(email,password);
      if(!result.ok){setError(result.error);return;}
      if(mode==='signup'&&'needsEmailConfirmation' in result&&result.needsEmailConfirmation) {
        setNotice('Account created. Check your email to confirm the address, then sign in.');
        setMode('signin');return;
      }
      router.replace('/start');router.refresh();
    });
  }
  return <main className="enquiry-page"><section className="card enquiry-form">
    <span className="brand-mark auth-brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M8 7v18M24 7 9 18m6-5 10 12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 7h4v4" stroke="#BCE8D5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span><div className="eyebrow">{BRAND.name.toUpperCase()} ACCOUNT</div>
    <h1>{mode==='signin'?'Welcome back':'Create your account'}</h1>
    <p>{mode==='signin'?'Sign in to access your institute workspace.':'Create an account to set up your institute workspace.'}</p>
    <form onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254}/></label>
      <label>Password<div className="password-input-wrap"><input type={showPassword?'text':'password'} autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={event=>setPassword(event.target.value)} required minLength={10} maxLength={128}/><button type="button" className="password-visibility" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)} title={showPassword?'Hide password':'Show password'}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label>
      {error&&<p className="error">{error}</p>}{notice&&<p className="form-note">{notice}</p>}
      <button className="btn primary" disabled={pending}>{pending?'Please wait…':mode==='signin'?'Sign in':'Create account'}</button>
    </form>
    <p className="form-note">{mode==='signin'?'New here?':'Already have an account?'} <button type="button" className="text-link" onClick={()=>{setMode(mode==='signin'?'signup':'signin');setError('');setNotice('');}}>{mode==='signin'?'Create an account':'Sign in instead'}</button></p>
    <p className="form-note">Your institute workspace keeps enquiries, messages and follow-ups together.</p>
  </section></main>;
}
