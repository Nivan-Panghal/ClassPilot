'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signIn, signUp } from '@/app/auth-actions';
import { BRAND } from '@/lib/brand';

function GoogleMark() {
  return <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.27 5.64c4.25-3.92 7.5-9.72 7.5-17.29Z"/><path fill="#FBBC05" d="M10.54 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.28-3.12.79-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.98-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.81l-7.27-5.64c-2.02 1.36-4.61 2.18-8.63 2.18-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>;
}

export function AuthForm({confirmationNotice=false,authError=false}:{confirmationNotice?:boolean;authError?:boolean}) {
  const router=useRouter();
  const [mode,setMode]=useState<'signin'|'signup'>('signin');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [error,setError]=useState(authError?'Google sign-in could not be completed. Please try again.':'');
  const [notice,setNotice]=useState(confirmationNotice?'Check your email for the confirmation link, then sign in.':'');
  const [pending,startTransition]=useTransition();
  const [googlePending,setGooglePending]=useState(false);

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

  return <main className="auth-page">
    <section className="auth-layout" aria-label="KursoFlow account access">
      <aside className="auth-story">
        <Link className="auth-wordmark" href="/" aria-label="KursoFlow home"><span className="brand-mark auth-brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M8 7v18M24 7 9 18m6-5 10 12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 7h4v4" stroke="#BCE8D5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span>{BRAND.name}</span></Link>
        <div className="auth-story-copy"><span className="auth-kicker">ADMISSIONS, IN ONE PLACE</span><h2>Every enquiry deserves a <em>great follow-up.</em></h2><p>Bring your admissions conversations, team and next steps together in one calm, organised workspace.</p></div>
        <div className="auth-story-foot"><span className="auth-status-dot"/> Built for education teams</div>
      </aside>
      <section className="auth-panel">
        <div className="auth-panel-head"><span className="auth-mobile-brand">{BRAND.name}</span><span className="auth-secure-label">SECURE WORKSPACE ACCESS</span></div>
        <div className="auth-form-content">
          <span className="auth-kicker">{mode==='signin'?'WELCOME BACK':'GET STARTED'}</span>
          <h1>{mode==='signin'?'Sign in to KursoFlow':'Create your account'}</h1>
          <p className="auth-subtitle">{mode==='signin'?'Pick up where your admissions team left off.':'Set up your account and start organising admissions.'}</p>
          <button type="button" className="auth-google-btn" disabled={pending||googlePending} onClick={()=>{setError('');setGooglePending(true);router.push('/auth/google');}}>
            <GoogleMark/><span>{googlePending?'Connecting to Google…':'Continue with Google'}</span>
          </button>
          <div className="auth-divider"><span>or continue with email</span></div>
          <form className="auth-fields" onSubmit={submit}>
            <label>Email address<input type="email" autoComplete="email" placeholder="you@institute.com" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254}/></label>
            <label>Password<div className="password-input-wrap"><input type={showPassword?'text':'password'} placeholder="At least 10 characters" autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={event=>setPassword(event.target.value)} required minLength={10} maxLength={128}/><button type="button" className="password-visibility" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)} title={showPassword?'Hide password':'Show password'}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label>
            {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="form-note" role="status">{notice}</p>}
            <button className="btn primary auth-submit" disabled={pending||googlePending}>{pending?'Please wait…':mode==='signin'?'Sign in':'Create account'}</button>
          </form>
          <p className="auth-switch">{mode==='signin'?'New to KursoFlow?':'Already have an account?'} <button type="button" className="text-link" onClick={()=>{setMode(mode==='signin'?'signup':'signin');setError('');setNotice('');}}>{mode==='signin'?'Create an account':'Sign in'}</button></p>
          <p className="auth-terms">By continuing, you agree to use KursoFlow in accordance with your institute’s policies.</p>
        </div>
      </section>
    </section>
  </main>;
}
