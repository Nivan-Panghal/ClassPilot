'use client';
import { switchOrganization } from '@/app/team-actions';
type Organization={organization_id:string;organization_name:string;role:string};
export function OrganizationSwitcher({currentName,organizations,selectedId}:{currentName:string;organizations:Organization[];selectedId:string}) {
 if(organizations.length<2) return <div className="workspace-switch"><span className="org-mark">CP</span><span><b>{currentName}</b><small>Institute workspace</small></span></div>;
 return <form action={switchOrganization} className="workspace-switch workspace-switch-form">
  <span className="org-mark">CP</span><label><small>Switch institute</small><select name="organizationId" defaultValue={selectedId||organizations[0].organization_id} aria-label="Switch institute">{organizations.map(item=><option key={item.organization_id} value={item.organization_id}>{item.organization_name} · {item.role}</option>)}</select></label><button type="submit" className="icon-btn" aria-label="Switch institute">↗</button>
 </form>;
}
