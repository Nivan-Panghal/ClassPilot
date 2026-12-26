import 'server-only';
import {buildSupabaseHeaders} from '@/lib/supabase-headers';

export async function pruneAllOrganizationAuditHistory(){
  const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
  // This RPC checks auth.role() = service_role. An opaque sb_secret_ key
  // does not carry that JWT role, so use the legacy service-role JWT here.
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  if(!url||!key)throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for scheduled audit retention.');
  const response=await fetch(url+'/rest/v1/rpc/classpilot_prune_audit_history',{
    method:'POST',
    headers:{...buildSupabaseHeaders(key,key),'Content-Type':'application/json'},
    body:'{}',
    cache:'no-store'
  });
  if(!response.ok)throw new Error('Audit retention RPC failed ('+response.status+').');
  const rows=await response.json() as Array<{organizations_processed:number;events_removed:number}>;
  return rows?.[0]??{organizations_processed:0,events_removed:0};
}
