import { NextRequest, NextResponse } from 'next/server';
const ACCESS_COOKIE='cp_access_token';
const REFRESH_COOKIE='cp_refresh_token';
function tokenExpiry(token:string):number {
  try {const payload=token.split('.')[1];if(!payload)return 0;const normalized=payload.replace(/-/g,'+').replace(/_/g,'/');const decoded=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'='));return Number((JSON.parse(decoded) as {exp?:number}).exp??0);}catch{return 0;}
}
export async function proxy(request:NextRequest) {
  const access=request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh=request.cookies.get(REFRESH_COOKIE)?.value;
  if(!refresh||(access&&tokenExpiry(access)>Math.floor(Date.now()/1000)+90)) return NextResponse.next();
  const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||'';
  if(!url||!key)return NextResponse.next();
  try {
    const refreshed=await fetch(`${url}/auth/v1/token?grant_type=refresh_token`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refresh}),cache:'no-store'});
    if(!refreshed.ok){
      const response=NextResponse.next();
      // Only clear a session when Supabase says the refresh credential is invalid.
      // Transient provider/network failures must not sign every user out.
      if([400,401,403].includes(refreshed.status)){
        response.cookies.delete(ACCESS_COOKIE);
        response.cookies.delete(REFRESH_COOKIE);
      }
      return response;
    }
    const session=await refreshed.json() as {access_token?:string;refresh_token?:string;expires_in?:number};
    if(!session.access_token||!session.refresh_token)return NextResponse.next();
    request.cookies.set(ACCESS_COOKIE,session.access_token);request.cookies.set(REFRESH_COOKIE,session.refresh_token);
    const response=NextResponse.next({request});
    const options={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/'};
    response.cookies.set(ACCESS_COOKIE,session.access_token,{...options,maxAge:session.expires_in??3600});
    response.cookies.set(REFRESH_COOKIE,session.refresh_token,{...options,maxAge:60*60*24*30});
    return response;
  } catch {return NextResponse.next();}
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|api/webhooks/whatsapp).*)']};
