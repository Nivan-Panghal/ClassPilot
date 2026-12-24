'use server';

import { z } from 'zod';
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

export async function signUp(email:string,password:string) {
  const parsed=credentials.safeParse({email,password});
  if(!parsed.success) return {ok:false as const,error:'Enter a valid email and a password with at least 10 characters.'};
  try {
    const response=await authEndpoint('/signup',parsed.data);
    const result=await response.json().catch(()=>({}));
    if(!response.ok) return {ok:false as const,error:'Could not create the account. Check the details or try signing in.'};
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
  const cleanName=name.trim();
  if(cleanName.length<2||cleanName.length>120) return {ok:false as const,error:'Institute name must be between 2 and 120 characters.'};
  const session=await getAuthSession();
  if(!session) return {ok:false as const,error:'Please sign in before creating an institute.'};
  try {
    const response=await supabaseAuthFetch('/rpc/classpilot_create_organization',session.accessToken,{organization_name:cleanName});
    const result=await response.json().catch(()=>null);
    if(!response.ok||typeof result!=='string') return {ok:false as const,error:'Could not create the institute workspace. Confirm the tenant migrations have been applied.'};
    await setActiveOrganizationCookie(result);
    return {ok:true as const};
  } catch {return {ok:false as const,error:'Could not create the institute workspace. Check the Supabase configuration.'};}
}
