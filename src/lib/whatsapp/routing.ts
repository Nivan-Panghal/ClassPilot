import 'server-only';
import { buildSupabaseHeaders } from '@/lib/supabase-headers';

export type WhatsAppRoute = { organization_id:string; waba_id:string; phone_number_id:string };

export async function findWhatsAppRoute(phoneNumberId:string):Promise<WhatsAppRoute|null> {
  if(!/^\d{5,32}$/.test(phoneNumberId)) return null;
  const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  if(!url||!key) throw new Error('WhatsApp routing storage is not configured.');
  const headers=buildSupabaseHeaders(key,key.startsWith('sb_secret_')?undefined:key);
  const response=await fetch(`${url}/rest/v1/rpc/classpilot_whatsapp_route_by_phone_number_id`,{
    method:'POST',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify({target_phone_number_id:phoneNumberId}),
    cache:'no-store',signal:AbortSignal.timeout(10000),
  });
  if(!response.ok) throw new Error('Could not resolve the WhatsApp webhook destination.');
  const rows=await response.json() as WhatsAppRoute[];
  return Array.isArray(rows)&&rows.length?rows[0]:null;
}
