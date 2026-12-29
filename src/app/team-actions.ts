'use server';
import { z } from 'zod';
import { BRAND } from '@/lib/brand';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getTenantContext, setActiveOrganizationCookie, supabaseAuthFetch } from '@/lib/supabase-auth';
import { buildSupabaseAdminHeaders } from '@/lib/supabase-headers';

const inviteSchema=z.object({email:z.string().trim().email().max(254),role:z.enum(['admin','manager','agent'])});
async function rpc(name:string,tenant:NonNullable<Awaited<ReturnType<typeof getTenantContext>>>,body:Record<string,unknown>) {
  const response=await supabaseAuthFetch('/rpc/'+name,tenant.accessToken,body);
  const payload=await response.json().catch(()=>null);
  if(!response.ok) throw new Error(typeof payload?.message==='string'?payload.message:'The team operation could not be completed.');
  return payload;
}
export async function inviteTeamMember(formData:FormData) {
  const tenant=await getTenantContext();
  if(!tenant||!['owner','admin'].includes(tenant.role)) return {ok:false as const,error:'Only institute owners and admins can invite staff.'};
  const parsed=inviteSchema.safeParse({email:formData.get('email'),role:formData.get('role')});
  if(!parsed.success) return {ok:false as const,error:'Enter a valid email and role.'};
  const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL||'').replace(/\/$/,'');
  const serviceKey=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  if(!url||!serviceKey) return {ok:false as const,error:'Staff invitations need the server-side Supabase secret key configured.'};
  try {
    const invitationId=String(await rpc('classpilot_create_invitation',tenant,{target_organization:tenant.organizationId,invite_email:parsed.data.email,invite_role:parsed.data.role}));
    const appUrl=process.env.NEXT_PUBLIC_APP_URL||'';
    const inviteBody={email:parsed.data.email,data:{product_name:BRAND.name},...(appUrl?{redirect_to:appUrl+'/login'}:{})};
    const response=await fetch(url+'/auth/v1/invite',{method:'POST',headers:{...buildSupabaseAdminHeaders(serviceKey),'Content-Type':'application/json'},body:JSON.stringify(inviteBody),cache:'no-store'});
    if(!response.ok) {
      const error=await response.json().catch(()=>({}));
      console.error('[team-invite] Supabase invite failed',{status:response.status,code:error.code??error.error_code??'unknown'});
      await rpc('classpilot_revoke_invitation',tenant,{target_organization:tenant.organizationId,target_invitation:invitationId}).catch(()=>undefined);
      return {ok:false as const,error:'Supabase could not send the invitation. Check Auth email settings and the server-side secret key.'};
    }
    revalidatePath('/workspace/team');
    return {ok:true as const,message:'Invitation email sent. Access is granted only when the invited account is created.'};
  } catch(error) {return {ok:false as const,error:error instanceof Error?error.message:'Could not send invitation.'};}
}
export async function changeTeamRole(userId:string,role:string) {
  const tenant=await getTenantContext(); if(!tenant) return {ok:false as const,error:'Sign in required.'};
  try {await rpc('classpilot_change_member_role',tenant,{target_organization:tenant.organizationId,target_user:userId,new_role:role});revalidatePath('/workspace/team');return {ok:true as const};}
  catch(error){return {ok:false as const,error:error instanceof Error?error.message:'Could not change role.'};}
}
export async function removeTeamMember(userId:string) {
  const tenant=await getTenantContext(); if(!tenant) return {ok:false as const,error:'Sign in required.'};
  try {await rpc('classpilot_remove_member',tenant,{target_organization:tenant.organizationId,target_user:userId});revalidatePath('/workspace/team');return {ok:true as const};}
  catch(error){return {ok:false as const,error:error instanceof Error?error.message:'Could not remove member.'};}
}
export async function revokeTeamInvitation(invitationId:string) {
  const tenant=await getTenantContext(); if(!tenant) return {ok:false as const,error:'Sign in required.'};
  try {await rpc('classpilot_revoke_invitation',tenant,{target_organization:tenant.organizationId,target_invitation:invitationId});revalidatePath('/workspace/team');return {ok:true as const};}
  catch(error){return {ok:false as const,error:error instanceof Error?error.message:'Could not revoke invitation.'};}
}
export async function switchOrganization(formData:FormData) {
  const tenant=await getTenantContext(); if(!tenant) redirect('/login');
  const organizationId=String(formData.get('organizationId')||'');
  const response=await supabaseAuthFetch('/rpc/classpilot_my_organizations',tenant.accessToken,{});
  if(!response.ok) throw new Error('Could not load your institute memberships.');
  const memberships=await response.json() as Array<{organization_id:string}>;
  if(!memberships.some(item=>item.organization_id===organizationId)) throw new Error('You are not a member of that institute.');
  await setActiveOrganizationCookie(organizationId);
  revalidatePath('/');
  redirect('/');
}
