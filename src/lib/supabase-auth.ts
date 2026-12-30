import 'server-only';
import { cookies } from 'next/headers';

export const ACCESS_COOKIE = 'cp_access_token';
export const REFRESH_COOKIE = 'cp_refresh_token';
export const ORGANIZATION_COOKIE = 'cp_active_organization';
export type AuthUser = { id: string; email?: string };
export type TenantContext = { user: AuthUser; accessToken: string; organizationId: string; organizationName: string; role: 'owner'|'admin'|'manager'|'agent' };
export function getSupabaseAuthConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!url || !anonKey) throw new Error('Supabase Auth is not configured. Set the Supabase URL and publishable key.');
  return { url, anonKey };
}
export async function supabaseAuthFetch(path: string, accessToken: string, body?: unknown) {
  const { url, anonKey } = getSupabaseAuthConfig();
  return fetch(`${url}/rest/v1${path}`, { method:'POST', headers:{apikey:anonKey,Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json','Cache-Control':'no-store'}, body:JSON.stringify(body??{}), cache:'no-store' });
}
export async function getAuthSession(): Promise<{user:AuthUser;accessToken:string}|null> {
  const accessToken=(await cookies()).get(ACCESS_COOKIE)?.value;
  if(!accessToken) return null;
  try {
    const {url,anonKey}=getSupabaseAuthConfig();
    const response=await fetch(`${url}/auth/v1/user`,{headers:{apikey:anonKey,Authorization:`Bearer ${accessToken}`},cache:'no-store'});
    if(!response.ok) return null;
    const user=await response.json() as AuthUser;
    return user?.id?{user,accessToken}:null;
  } catch {return null;}
}
export async function getTenantContext():Promise<TenantContext|null> {
  const session=await getAuthSession();
  if(!session) return null;
  const response=await supabaseAuthFetch('/rpc/classpilot_my_organizations',session.accessToken);
  if(!response.ok) throw new Error('Could not resolve your institute membership.');
  const memberships=await response.json() as Array<{organization_id:string;organization_name:string;role:TenantContext['role']}>;
  if(!Array.isArray(memberships)||memberships.length===0) return null;
  const preferred=(await cookies()).get(ORGANIZATION_COOKIE)?.value;
  const selected=memberships.find(item=>item.organization_id===preferred)??memberships[0];
  return {...session,organizationId:selected.organization_id,organizationName:selected.organization_name,role:selected.role};
}
export async function requireTenantContext():Promise<TenantContext> {
  const context=await getTenantContext();
  if(!context) throw new Error('An authenticated institute membership is required.');
  return context;
}
export async function getAuthenticatedUser():Promise<AuthUser|null> {return (await getAuthSession())?.user??null;}
export async function authEndpoint(path:string,body:unknown,method='POST',accessToken?:string) {
  const {url,anonKey}=getSupabaseAuthConfig();
  return fetch(`${url}/auth/v1${path}`,{method,headers:{apikey:anonKey,'Content-Type':'application/json',...(accessToken?{Authorization:`Bearer ${accessToken}`}:{})},body:method==='GET'?undefined:JSON.stringify(body),cache:'no-store'});
}
type SessionTokens={access_token?:string;refresh_token?:string;expires_in?:number};
export async function setAuthCookies(session:SessionTokens) {
  if(!session.access_token||!session.refresh_token) return;
  const jar=await cookies(),secure=process.env.NODE_ENV==='production';
  const options={httpOnly:true,secure,sameSite:'lax' as const,path:'/',maxAge:Math.max(60,session.expires_in??3600)};
  jar.set(ACCESS_COOKIE,session.access_token,options);
  jar.set(REFRESH_COOKIE,session.refresh_token,{...options,maxAge:60*60*24*30});
}
export async function clearAuthCookies() {
  const jar=await cookies();jar.delete(ACCESS_COOKIE);jar.delete(REFRESH_COOKIE);jar.delete(ORGANIZATION_COOKIE);
}
export async function setActiveOrganizationCookie(organizationId:string) {
  (await cookies()).set(ORGANIZATION_COOKIE,organizationId,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*30});
}
