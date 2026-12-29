'use server';

import { z } from 'zod';
import { BRAND } from '@/lib/brand';
import { authEndpoint, clearAuthCookies, getAuthSession, setActiveOrganizationCookie, setAuthCookies, supabaseAuthFetch } from '@/lib/supabase-auth';

const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(10).max(128)});

export async function signIn(email:string,password:string) {
  const parsed=credentials.safeParse({email,password});
  if(!parsed.success) return {ok:false as const,error:'Enter a valid email and a password with at least 10 characters.'};
  try {
    const response=await authEndpoint('/token?grant_type=password',parsed.data);
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.access_token) return {ok:false as const,error:'Sign-in failed. Check your email and password.'};
    await setAuthCookies(result);
    return {ok:true as const};
  } catch {return {ok:false as const,error:'Supabase Auth is not configured. Check the server environment.'};}
}

function signupErrorMessage(payload:unknown,status:number):string {
  const value=payload&&typeof payload==='object'?payload as {code?:unknown;error_code?:unknown;msg?:unknown;message?:unknown;error_description?:unknown}:{};
  const code=String(value.code??value.error_code??'').toLowerCase();
  const message=String(value.msg??value.message??value.error_description??'').toLowerCase();
  if(code.includes('user_already_exists')||message.includes('already registered')||message.includes('already been registered')) return 'An account may already exist for this email. Try signing in instead.';
  if(code.includes('weak_password')||message.includes('password should')) return 'Choose a stronger password that meets Supabase password requirements.';
  if(code.includes('email_address_invalid')||message.includes('invalid email')) return 'Supabase rejected this email address. Check the address and your Auth email settings.';
  if(code.includes('signup_disabled')||message.includes('signups not allowed')||message.includes('signup is disabled')) return 'Email sign-ups are disabled in Supabase. Enable email sign-ups in Authentication settings.';
  if(code.includes('over_email_send_rate_limit')||message.includes('rate limit')||message.includes('too many requests')) return 'Too many signup attempts. Wait before trying again, and check your Supabase email provider limits.';
  if(message.includes('database error saving new user')) return 'Supabase could not save the new user. Check Supabase Auth logs and database triggers.';
  if(status===401||status===403||message.includes('invalid api key')) return 'Supabase rejected the project API key. Check the project URL and publishable key in Render.';
  return 'Supabase rejected account creation. Check the Supabase Auth logs for the signup request.';
}

export async function signUp(email:string,password:string) {
  const parsed=credentials.safeParse({email,password});
  if(!parsed.success) return {ok:false as const,error:'Enter a valid email and a password with at least 10 characters.'};
  try {
    const response=await authEndpoint('/signup',{...parsed.data,data:{product_name:BRAND.name}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) {
      const code=String(result?.code??result?.error_code??'unknown').slice(0,80);
      console.warn('[auth-signup] Supabase rejected signup.',{status:response.status,code});
      return {ok:false as const,error:signupErrorMessage(result,response.status)};
    }
    if(result.access_token&&result.refresh_token) {
      await setAuthCookies(result);
      return {ok:true as const,needsEmailConfirmation:false};
    }
    return {ok:true as const,needsEmailConfirmation:true};
  } catch {return {ok:false as const,error:'Supabase Auth is not configured. Check the server environment.'};}
}

export async function signOut() {
  const session=await getAuthSession();
  if(session) {try {await authEndpoint('/logout',{},'POST',session.accessToken);} catch {/* Clear local session regardless. */}}
  await clearAuthCookies();
  return {ok:true as const};
}

export async function createOrganization(name:string) {
  const parsedName=z.string().trim().min(2).max(120).safeParse(name);
  if(!parsedName.success) return {ok:false as const,error:'Institute name must be between 2 and 120 characters.'};
  try {
    const session=await getAuthSession();
    if(!session) return {ok:false as const,error:'Please sign in before creating an institute.'};
    const response=await supabaseAuthFetch('/rpc/classpilot_create_organization',session.accessToken,{organization_name:parsedName.data});
    const result=await response.json().catch(()=>null);
    if(!response.ok||typeof result!=='string') return {ok:false as const,error:'Could not create the institute workspace. Confirm the tenant migrations have been applied.'};
    await setActiveOrganizationCookie(result);
    return {ok:true as const};
  } catch {return {ok:false as const,error:'Could not create the institute workspace. Check the Supabase configuration.'};}
}
