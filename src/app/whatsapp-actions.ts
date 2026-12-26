'use server';

import { z } from 'zod';
import { getTenantContext } from '@/lib/supabase-auth';
import { buildSupabaseHeaders } from '@/lib/supabase-headers';
import { decryptWhatsAppToken, encryptWhatsAppToken, type EncryptedWhatsAppToken } from '@/lib/whatsapp/credentials';

type ConnectionRow = {
  id:string; organization_id:string; waba_id:string; phone_number_id:string;
  display_phone_number:string; verified_name:string; encrypted_access_token:string;
  token_nonce:string; token_auth_tag:string; encryption_key_version:number;
  token_expires_at:string|null; status:'active'|'disconnected'|'reauthorization_required';
};

function graphConfig() {
  const appId=process.env.META_APP_ID||'';
  const appSecret=process.env.META_APP_SECRET||'';
  const version=(process.env.META_GRAPH_API_VERSION||'v27.0').replace(/^v?/,'v');
  if(!/^\d{5,32}$/.test(appId)||!appSecret||!/^v\d+\.\d+$/.test(version)) {
    throw new Error('WhatsApp connection verification is not configured on the server.');
  }
  return {appId,appSecret,version};
}

async function serviceRpc<T>(name:string,args:Record<string,unknown>):Promise<T> {
  const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  if(!url||!key) throw new Error('Secure WhatsApp storage is not configured.');
  const headers=buildSupabaseHeaders(key,key.startsWith('sb_secret_')?undefined:key);
  const response=await fetch(`${url}/rest/v1/rpc/${name}`,{
    method:'POST',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify(args),cache:'no-store',signal:AbortSignal.timeout(12000),
  });
  if(!response.ok) throw new Error('Secure WhatsApp storage rejected the request.');
  return response.json() as Promise<T>;
}

async function authorizedTenant() {
  const tenant=await getTenantContext();
  if(!tenant) throw new Error('Sign in to manage WhatsApp connections.');
  if(tenant.role!=='owner'&&tenant.role!=='admin') throw new Error('Only an institute owner or admin can manage WhatsApp connections.');
  return tenant;
}

async function metaGet<T>(url:string,token?:string):Promise<T> {
  const response=await fetch(url,{
    method:'GET',
    headers:token?{Authorization:`Bearer ${token}`}:undefined,
    cache:'no-store',
    signal:AbortSignal.timeout(12000),
  });
  const payload=await response.json().catch(()=>null) as {error?:{message?:string;code?:number};data?:T}|null;
  if(!response.ok||!payload) throw new Error('Meta could not verify this WhatsApp Business connection. Check the IDs, permissions and token.');
  return payload as T;
}

export async function listWhatsAppConnections() {
  try {
    const tenant=await authorizedTenant();
    const rows=await serviceRpc<ConnectionRow[]>('classpilot_whatsapp_connections_for_organization',{target_organization:tenant.organizationId});
    return {ok:true as const,connections:(rows||[]).map(row=>({
      id:row.id,wabaId:row.waba_id,phoneNumberId:row.phone_number_id,
      displayPhoneNumber:row.display_phone_number,verifiedName:row.verified_name,
      status:row.status,tokenExpiresAt:row.token_expires_at,
    }))};
  } catch(error) {
    return {ok:false as const,error:error instanceof Error?error.message:'Could not load WhatsApp connections.'};
  }
}


export async function refreshWhatsAppConnectionHealth(phoneNumberId:string) {
  const parsed=z.string().regex(/^\\d{5,32}$/).safeParse(phoneNumberId);
  if(!parsed.success) return {ok:false as const,error:'Invalid WhatsApp phone-number ID.'};
  try {
    const tenant=await authorizedTenant();
    const rows=await serviceRpc<ConnectionRow[]>('classpilot_whatsapp_connections_for_organization',{target_organization:tenant.organizationId});
    const connection=(rows||[]).find(row=>row.phone_number_id===parsed.data);
    if(!connection) return {ok:false as const,error:'This number is not connected to the active institute.'};
    const checkedAt=new Date().toISOString();
    if(connection.status!=='active') return {ok:true as const,health:{status:'disconnected' as const,checkedAt,detail:'This number is disconnected in ClassPilot.'}};
    if(connection.token_expires_at&&new Date(connection.token_expires_at).getTime()<=Date.now()) {
      return {ok:true as const,health:{status:'needs_attention' as const,checkedAt,detail:'The saved access token has expired. Reconnect this number.'}};
    }
    const token=decryptWhatsAppToken({
      ciphertext:connection.encrypted_access_token,nonce:connection.token_nonce,
      authTag:connection.token_auth_tag,keyVersion:connection.encryption_key_version,
    });
    const {version}=graphConfig();
    const url=new URL(`https://graph.facebook.com/${version}/${connection.phone_number_id}`);
    url.searchParams.set('fields','id,display_phone_number,verified_name,quality_rating,code_verification_status,platform_type');
    const response=await fetch(url.toString(),{
      headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:AbortSignal.timeout(12000),
    });
    const payload=await response.json().catch(()=>null) as {
      id?:string;display_phone_number?:string;verified_name?:string;quality_rating?:string;
      error?:{code?:number};
    }|null;
    if(!response.ok||!payload?.id) {
      return {ok:true as const,health:{status:'needs_attention' as const,checkedAt,detail:'Meta could not verify this connection. The token may be revoked or missing permissions.'}};
    }
    return {ok:true as const,health:{
      status:'connected' as const,checkedAt,
      detail:'Meta successfully verified this WhatsApp number.',
      qualityRating:payload.quality_rating||'unknown',
      displayPhoneNumber:payload.display_phone_number||connection.display_phone_number,
      verifiedName:payload.verified_name||connection.verified_name,
    }};
  } catch(error) {
    return {ok:false as const,error:error instanceof Error?error.message:'Could not check WhatsApp connection health.'};
  }
}

export async function connectWhatsAppBusiness(input:unknown) {
  const parsed=z.object({
    wabaId:z.string().trim().regex(/^\d{5,32}$/),
    phoneNumberId:z.string().trim().regex(/^\d{5,32}$/),
    accessToken:z.string().trim().min(20).max(4096),
  }).safeParse(input);
  if(!parsed.success) return {ok:false as const,error:'Enter a valid WhatsApp Business Account ID, phone-number ID and access token.'};
  try {
    const tenant=await authorizedTenant();
    const {appId,appSecret,version}=graphConfig();
    const {wabaId,phoneNumberId,accessToken}=parsed.data;

    // Validate the token against this Meta app and require both WhatsApp scopes.
    const debugUrl=new URL(`https://graph.facebook.com/${version}/debug_token`);
    debugUrl.searchParams.set('input_token',accessToken);
    debugUrl.searchParams.set('access_token',`${appId}|${appSecret}`);
    const debug=await metaGet<{data?:{app_id?:string;is_valid?:boolean;expires_at?:number;scopes?:string[]}}>(debugUrl.toString());
    const tokenData=debug.data;
    const scopes=new Set(tokenData?.scopes||[]);
    if(!tokenData?.is_valid||tokenData.app_id!==appId) {
      return {ok:false as const,error:'Meta says this access token is invalid or belongs to a different app.'};
    }
    if(!scopes.has('whatsapp_business_management')||!scopes.has('whatsapp_business_messaging')) {
      return {ok:false as const,error:'This token needs both whatsapp_business_management and whatsapp_business_messaging permissions.'};
    }

    // Confirm the requested phone-number ID is actually inside the supplied WABA.
    const phoneUrl=new URL(`https://graph.facebook.com/${version}/${wabaId}/phone_numbers`);
    phoneUrl.searchParams.set('fields','id,display_phone_number,verified_name');
    phoneUrl.searchParams.set('limit','100');
    const phoneList=await metaGet<{data?:Array<{id?:string;display_phone_number?:string;verified_name?:string}>}>(phoneUrl.toString(),accessToken);
    const phone=phoneList.data?.find(item=>item.id===phoneNumberId);
    if(!phone?.id) return {ok:false as const,error:'That phone-number ID was not found inside the supplied WhatsApp Business Account.'};

    const encrypted:EncryptedWhatsAppToken=encryptWhatsAppToken(accessToken);
    const expiresAt=tokenData.expires_at&&tokenData.expires_at>0?new Date(tokenData.expires_at*1000).toISOString():null;
    await serviceRpc<string>('classpilot_whatsapp_upsert_connection',{
      target_organization:tenant.organizationId,
      target_waba_id:wabaId,
      target_phone_number_id:phoneNumberId,
      target_display_phone_number:phone.display_phone_number||'',
      target_verified_name:phone.verified_name||'',
      target_encrypted_access_token:encrypted.ciphertext,
      target_token_nonce:encrypted.nonce,
      target_token_auth_tag:encrypted.authTag,
      target_encryption_key_version:encrypted.keyVersion,
      target_token_expires_at:expiresAt,
    });
    return {ok:true as const,message:'WhatsApp Business number verified and securely connected.'};
  } catch(error) {
    const message=error instanceof Error?error.message:'Could not connect this WhatsApp number.';
    // No submitted token, Meta request URL or provider response is logged.
    return {ok:false as const,error:message.slice(0,240)};
  }
}

export async function disconnectWhatsAppBusiness(phoneNumberId:string) {
  const parsed=z.string().regex(/^\d{5,32}$/).safeParse(phoneNumberId);
  if(!parsed.success) return {ok:false as const,error:'Invalid WhatsApp phone-number ID.'};
  try {
    const tenant=await authorizedTenant();
    await serviceRpc<boolean>('classpilot_whatsapp_disconnect',{
      target_organization:tenant.organizationId,target_phone_number_id:parsed.data,
    });
    return {ok:true as const,message:'ClassPilot has stopped using this WhatsApp connection. Revoke its Meta token separately in Meta Business settings.'};
  } catch(error) {
    return {ok:false as const,error:error instanceof Error?error.message:'Could not disconnect WhatsApp.'};
  }
}
