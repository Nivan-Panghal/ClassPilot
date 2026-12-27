import 'server-only';
import type { Workspace } from './domain';
import { requireTenantContext } from './supabase-auth';
import { buildSupabaseHeaders } from './supabase-headers';
import { workspaceRetryDelay } from './reliability';
export function emptyWorkspace():Workspace {
 return {org:{name:'',type:'Training institute',description:'',location:'',email:'',website:'',timezone:'Asia/Kolkata',language:'English',assistantName:'Admissions Assistant'},leads:[],programs:[],tasks:[],knowledge:[],team:[],conversations:[],messages:[],activities:[],rules:[]};
}
export function storageMode(){return 'supabase-tenant';}
async function rpc<T>(name:string,accessToken:string,args:Record<string,unknown>={},serviceRole=false):Promise<T>{
 const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
 const key=serviceRole?(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||''):(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY||'');
 if(!url||!key)throw new Error('Supabase is not configured.');
 const response=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',headers:{...buildSupabaseHeaders(key,serviceRole?(key.startsWith('sb_secret_')?undefined:key):(accessToken||undefined)),'Content-Type':'application/json'},body:JSON.stringify(args),cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error(`Tenant database request failed (${response.status}).`);
 return response.json() as Promise<T>;
}
async function readTenantDocument(accessToken:string,organizationId:string){
 const rows=await rpc<Array<{organization_id:string;payload:Workspace;updated_at:string}>>('classpilot_current_workspace',accessToken,{target_organization:organizationId});
 const row=rows?.[0];
 if(!row||row.organization_id!==organizationId||!row.payload||typeof row.payload!=='object')throw new Error('The institute workspace is unavailable.');
 return row;
}
export async function readWorkspace():Promise<Workspace>{
 const tenant=await requireTenantContext();
 return (await readTenantDocument(tenant.accessToken,tenant.organizationId)).payload;
}
export async function readSnapshot(){
 const tenant=await requireTenantContext();
 const row=await readTenantDocument(tenant.accessToken,tenant.organizationId);
 return {data:row.payload,asOf:Date.now(),mode:storageMode(),organizationId:tenant.organizationId,role:tenant.role};
}
export async function updateWorkspace(change:(data:Workspace)=>void){
 const tenant=await requireTenantContext();
 for(let attempt=0;attempt<3;attempt++){
  const current=await readTenantDocument(tenant.accessToken,tenant.organizationId);
  const next=JSON.parse(JSON.stringify(current.payload)) as Workspace;
  change(next);
  const updated=await rpc<boolean>('classpilot_update_workspace',tenant.accessToken,{target_organization:tenant.organizationId,expected_updated_at:current.updated_at,new_payload:next});
  if(updated)return;
  if(attempt<2) await new Promise(resolve=>setTimeout(resolve,workspaceRetryDelay(attempt)));
 }
 throw new Error('The workspace changed while saving. Refresh and try again.');
}
export async function updateOrganizationWorkspaceAdmin(organizationId:string,change:(data:Workspace)=>void){
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||'';
 if(!serviceKey)throw new Error('Webhook database access is not configured.');
 for(let attempt=0;attempt<3;attempt++){
  const rows=await rpc<Array<{organization_id:string;payload:Workspace;updated_at:string}>>('classpilot_admin_read_workspace','',{target_organization:organizationId},true);
  const current=rows?.[0];
  if(!current||current.organization_id!==organizationId)throw new Error('Webhook organization workspace not found.');
  const next=JSON.parse(JSON.stringify(current.payload)) as Workspace;
  change(next);
  const saved=await rpc<boolean>('classpilot_admin_update_workspace','',{target_organization:organizationId,expected_updated_at:current.updated_at,new_payload:next},true);
  if(saved)return;
  if(attempt<2) await new Promise(resolve=>setTimeout(resolve,workspaceRetryDelay(attempt)));
 }
 throw new Error('The webhook workspace changed while saving.');
}
