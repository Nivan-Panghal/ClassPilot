import 'server-only';
import { buildSupabaseHeaders } from '@/lib/supabase-headers';
function config(serviceRole=false) {
 const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
 const key=serviceRole?(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||''):(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'');
 if(!url||!key)throw new Error('Supabase follow-up queue is not configured.');
 return {url,key};
}
async function rpc<T>(name:string,args:Record<string,unknown>,accessToken?:string,serviceRole=false):Promise<T>{
 const {url,key}=config(serviceRole);
 const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{...buildSupabaseHeaders(key,serviceRole?(key.startsWith('sb_secret_')?undefined:key):(accessToken||undefined)),'Content-Type':'application/json'},body:JSON.stringify(args),cache:'no-store'});
 if(!response.ok)throw new Error('Follow-up queue request failed ('+response.status+').');
 return response.json() as Promise<T>;
}
export function followUpRunAt(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Invalid follow-up date.');
 const calendarDate=new Date(date+'T00:00:00.000Z');
 if(Number.isNaN(calendarDate.getTime())||calendarDate.toISOString().slice(0,10)!==date)throw new Error('Invalid follow-up date.');
 const parsed=new Date(date+'T09:00:00+05:30');
 if(Number.isNaN(parsed.getTime()))throw new Error('Invalid follow-up date.');
 return new Date(Math.max(parsed.getTime(),Date.now())).toISOString();
}
export async function scheduleFollowUpJob(accessToken:string,organizationId:string,taskId:string,dueAt:string){
 return rpc<boolean>('classpilot_schedule_follow_up',{target_organization:organizationId,target_task_id:taskId,target_due_at:dueAt},accessToken);
}
export async function cancelFollowUpJob(accessToken:string,organizationId:string,taskId:string){
 return rpc<boolean>('classpilot_cancel_follow_up',{target_organization:organizationId,target_task_id:taskId},accessToken);
}
export type ClaimedFollowUp={id:string;organization_id:string;task_id:string;due_at:string;attempts:number};
export async function claimFollowUpJobs(){
 return rpc<ClaimedFollowUp[]>('classpilot_claim_follow_up_jobs',{batch_size:25},undefined,true);
}
export async function finishFollowUpJob(id:string,succeeded:boolean,error?:string){
 return rpc<boolean>('classpilot_finish_follow_up_job',{target_job:id,succeeded,error_message:error??null},undefined,true);
}
