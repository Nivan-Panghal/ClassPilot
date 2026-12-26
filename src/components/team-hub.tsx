'use client';
import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { changeTeamRole, inviteTeamMember, removeTeamMember, revokeTeamInvitation } from '@/app/team-actions';
type Row={user_id:string|null;email:string|null;display_name:string|null;role:string|null;joined_at:string|null;invitation_id:string|null;invitation_email:string|null;invitation_role:string|null;invitation_expires_at:string|null};
export function TeamHub({rows,canManage,role}:{rows:Row[];canManage:boolean;role:string}) {
 const [notice,setNotice]=useState('');const [error,setError]=useState('');const [pending,start]=useTransition();const router=useRouter();
 const members=rows.filter(r=>r.user_id);const invites=rows.filter(r=>r.invitation_id);
 async function run(action:()=>Promise<{ok:boolean;error?:string;message?:string}>) {setError('');setNotice('');const result=await action();if(!result.ok){setError(result.error||'Action failed.');return;}setNotice(result.message||'Saved.');router.refresh();}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;start(async()=>{await run(()=>inviteTeamMember(new FormData(form)));});}
 return <div className="team-hub">
  <section className="card team-intro"><div><h2>Your team</h2><p>Bring your colleagues into the institute workspace and choose what they can access.</p></div><span className="badge blue">{role} access</span></section>
  {canManage&&<section className="card team-invite"><h2>Invite a team member</h2><form onSubmit={submit}><label>Email address<input name="email" type="email" required maxLength={254} placeholder="colleague@institute.com"/></label><label>Role<select name="role" defaultValue="agent"><option value="agent">Team member — enquiries and follow-ups</option><option value="manager">Manager — day-to-day admissions</option>{role==='owner'&&<option value="admin">Administrator — institute settings and team</option>}</select></label><button className="btn primary" disabled={pending}>{pending?'Sending…':'Send invitation'}</button></form><p className="team-help">Invitations are sent through your Supabase Auth email provider and expire after 7 days.</p></section>}
  {notice&&<p className="success-message">{notice}</p>}{error&&<p className="error">{error}</p>}
  <section className="card team-list"><div className="card-head"><div><h2>Institute members</h2><p>{members.length} active {members.length===1?'member':'members'}</p></div></div>
   {members.map(member=><div className="team-member" key={member.user_id}><div><b>{member.display_name||member.email}</b><small>{member.email}</small></div><div className="team-member-actions">{canManage&&member.role!=='owner'&&<select aria-label={'Role for '+member.email} value={member.role||'agent'} disabled={pending} onChange={e=>start(async()=>{await run(()=>changeTeamRole(member.user_id!,e.target.value));})}><option value="agent">Agent</option><option value="manager">Manager</option>{role==='owner'&&<option value="admin">Admin</option>}</select>}<span className="badge">{member.role}</span>{canManage&&member.role!=='owner'&&<button className="btn secondary" disabled={pending} onClick={()=>{if(window.confirm('Remove '+member.email+' from this institute?'))start(async()=>{await run(()=>removeTeamMember(member.user_id!));});}}>Remove</button>}</div></div>)}
   {!members.length&&<p className="empty">No members found.</p>}
  </section>
  <section className="card team-list"><div className="card-head"><div><h2>Pending invitations</h2><p>{invites.length} awaiting acceptance</p></div></div>
   {invites.map(invite=><div className="team-member" key={invite.invitation_id}><div><b>{invite.invitation_email}</b><small>{invite.invitation_role} · expires {new Date(invite.invitation_expires_at!).toLocaleDateString()}</small></div>{canManage&&<button className="btn secondary" disabled={pending} onClick={()=>start(async()=>{await run(()=>revokeTeamInvitation(invite.invitation_id!));})}>Revoke</button>}</div>)}
   {!invites.length&&<p className="empty">No pending invitations.</p>}
  </section>
 </div>;
}
