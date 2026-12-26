import 'server-only';
import { getTenantContext, supabaseAuthFetch } from '@/lib/supabase-auth';
export type TeamDirectoryRow={user_id:string|null;email:string|null;display_name:string|null;role:string|null;joined_at:string|null;invitation_id:string|null;invitation_email:string|null;invitation_role:string|null;invitation_expires_at:string|null};
export async function getTeamDirectory(){
 const tenant=await getTenantContext();
 if(!tenant) return {rows:[] as TeamDirectoryRow[],role:null as string|null};
 const response=await supabaseAuthFetch('/rpc/classpilot_team_directory',tenant.accessToken,{target_organization:tenant.organizationId});
 if(!response.ok) throw new Error('Could not load institute team.');
 return {rows:await response.json() as TeamDirectoryRow[],role:tenant.role};
}

export async function getOrganizationOptions(){
 const {cookies}=await import('next/headers');
 const {ORGANIZATION_COOKIE}=await import('@/lib/supabase-auth');
 const tenant=await getTenantContext();
 if(!tenant) return {organizations:[],selectedId:''};
 const response=await supabaseAuthFetch('/rpc/classpilot_my_organizations',tenant.accessToken,{});
 if(!response.ok) return {organizations:[],selectedId:tenant.organizationId};
 return {organizations:await response.json() as Array<{organization_id:string;organization_name:string;role:string}>,selectedId:(await cookies()).get(ORGANIZATION_COOKIE)?.value||tenant.organizationId};
}
