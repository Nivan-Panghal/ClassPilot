'use client';
import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, Inbox, UsersRound, BookOpen, ListTodo, Sparkles, LibraryBig,
  Workflow, ChartNoAxesCombined, UserRound, Plug, Settings2, ChevronDown,
  ChevronRight, Search, Bell, Menu, ArrowUpRight, ArrowRight, MessagesSquare,
  UserPlus, CalendarDays, Target, Check, Circle, X, Plus, Building2, Clock3,
  SlidersHorizontal, type LucideIcon
} from 'lucide-react';
import { stages, setupSteps, answerFromKnowledge, type Workspace, type Section } from '@/lib/domain';
import { saveRecord, removeRecord, addMessage, sendWhatsAppMessage, generateAiReply, updateConversation, createFollowUp, importLeads } from '@/app/actions';
import { parseLeadCsv, formatCsv } from '@/lib/csv';
import { INDIA_TIME_ZONE, formatIndiaDate, indiaDateKey, isDueTodayOrOverdue } from '@/lib/dates';
import { WhatsAppConnections } from './whatsapp-connections';
import { suggestReply } from '@/lib/reply-suggestions';
import { SignOutButton } from './sign-out-button';
import { KnowledgeHub } from './knowledge-hub';
import { TeamHub } from './team-hub';
import { AnalyticsDashboard } from './analytics-dashboard';
import { OrganizationSwitcher } from './organization-switcher';
import type { TeamDirectoryRow } from '@/lib/team';
import { OperationsHub } from './operations-hub';
import { BRAND } from '@/lib/brand';

const nav: {title:string; items:{id:Section;label:string;icon:LucideIcon}[]}[] = [
  {title:'Workspace',items:[
    {id:'overview',label:'Overview',icon:LayoutDashboard},{id:'inbox',label:'Messages',icon:Inbox},
    {id:'leads',label:'Enquiries',icon:UsersRound},{id:'programs',label:'Courses',icon:BookOpen},
    {id:'tasks',label:'Follow-ups',icon:ListTodo}
  ]},
  {title:'Tools',items:[
    {id:'assistant',label:'Assistant',icon:Sparkles},{id:'knowledge',label:'Institute information',icon:LibraryBig},
    {id:'automations',label:'Automations',icon:Workflow},{id:'analytics',label:'Reports',icon:ChartNoAxesCombined}
  ]},
  {title:'Manage',items:[
    {id:'team',label:'Your team',icon:UserRound},{id:'integrations',label:'Connections',icon:Plug},
    {id:'settings',label:'Institute settings',icon:Settings2},{id:'operations',label:'Data & history',icon:SlidersHorizontal}
  ]}
];
const labelFor = (id:Section) => id==='setup'?'Getting started':id==='whatsapp'?'WhatsApp connection':nav.flatMap(g=>g.items).find(i=>i.id===id)?.label ?? 'Overview';
const href = (id:Section) => id==='overview'?'/':`/workspace/${id}`;
const initials = (name:string) => name.split(' ').filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const prettyDate = formatIndiaDate;
const colors = ['blue','violet','teal','amber','rose'];
function Avatar({name,index=0}:{name:string;index?:number}) {
  return <span className={`avatar ${colors[index%colors.length]}`}>{initials(name)}</span>;
}
function Badge({children}:{children:string}) {
  const tone = children==='Converted'||children==='Resolved'?'green':children==='New'||children==='Open'?'blue':children==='Lost'?'rose':children==='Interested'?'violet':'neutral';
  return <span className={`badge ${tone}`}><i/>{children}</span>;
}
type Collection = 'leads'|'programs'|'tasks'|'knowledge'|'team'|'rules'|'org';
type Editor = { collection:Collection; id:string; values:Record<string,string> };
type Field = {key:string;label:string;type?:'textarea'|'select'|'date'|'email';options?:string[];required?:boolean};
const fields:Record<Collection,Field[]> = {
  leads:[{key:'name',label:'Full name',required:true},{key:'email',label:'Email',type:'email'},{key:'phone',label:'Phone'},{key:'program',label:'Program'},{key:'currentClass',label:'Current class / level'},{key:'targetExam',label:'Target exam'},{key:'preferredBatch',label:'Preferred batch / timing'},{key:'admissionTimeline',label:'Admission timeline'},{key:'source',label:'Source',type:'select',options:['Website','WhatsApp','Referral','Other']},{key:'stage',label:'Enquiry status',type:'select',options:[...stages]},{key:'assigned',label:'Team member'},{key:'notes',label:'Notes',type:'textarea'}],
  programs:[{key:'name',label:'Program name',required:true},{key:'description',label:'Description',type:'textarea'},{key:'duration',label:'Duration'},{key:'fee',label:'Fee'},{key:'mode',label:'Delivery mode',type:'select',options:['Online','In person','Hybrid']}],
  tasks:[{key:'title',label:'Task title',required:true},{key:'due',label:'Due date',type:'date',required:true},{key:'priority',label:'Priority',type:'select',options:['Low','Medium','High']},{key:'lead',label:'Linked enquiry'},{key:'description',label:'Description',type:'textarea'},{key:'done',label:'Status',type:'select',options:['0','1']}],
  knowledge:[{key:'question',label:'Question',required:true},{key:'answer',label:'Approved answer',type:'textarea',required:true},{key:'enabled',label:'Enabled',type:'select',options:['1','0']}],
  team:[{key:'name',label:'Name',required:true},{key:'email',label:'Email',type:'email',required:true},{key:'role',label:'Role',type:'select',options:['Agent','Manager','Admin','Owner']}],
  rules:[{key:'name',label:'Rule name',required:true},{key:'trigger',label:'When this happens',type:'select',options:['Lead created']},{key:'action',label:'What should happen',type:'select',options:['create_task']},{key:'delayHours',label:'Wait before follow-up (hours)'},{key:'taskTitle',label:'Follow-up name'},{key:'enabled',label:'Enabled',type:'select',options:['0','1']}],
  org:[{key:'name',label:'Institute name',required:true},{key:'type',label:'Institute type',required:true},{key:'description',label:'Description',type:'textarea'},{key:'location',label:'Location'},{key:'email',label:'Contact email',type:'email'},{key:'website',label:'Website'},{key:'language',label:'Language',required:true},{key:'assistantName',label:'Assistant name',required:true}]
};
function editorFor(collection:Collection, row?:object):Editor {
  const values:Record<string,string> = {};
  for (const f of fields[collection]) values[f.key]=f.options?.[0]??'';
  if (row) for (const [k,v] of Object.entries(row)) values[k]=String(v);
  if (values.due) values.due=indiaDateKey(values.due);
  if (collection==='org') values.timezone=INDIA_TIME_ZONE;
  if (collection==='rules') { values.action='create_task'; values.delayHours='24'; values.taskTitle=''; }
  return {collection,id:row && 'id' in row?String(row.id):'',values};
}
function EditorDialog({editor,data,onClose,onSaved}:{editor:Editor;data:Workspace;onClose:()=>void;onSaved:(d:Workspace)=>void}) {
  const [values,setValues]=useState(editor.values);
  const [error,setError]=useState('');
  const [pending,start]=useTransition();
  function submit(e:FormEvent) {
    e.preventDefault();
    start(async()=>{const result=await saveRecord(editor.collection,editor.id,values);
      if(result.ok) {onSaved(result.data);onClose();} else setError(result.error);
    });
  }
  return <div className="overlay" onMouseDown={onClose}><div className="dialog" role="dialog" aria-modal="true" aria-label="Edit record" onMouseDown={e=>e.stopPropagation()}>
    <div className="dialog-head"><h2>{editor.id||editor.collection==='org'?'Edit':'Add'} {editor.collection==='org'?'institute':editor.collection==='knowledge'?'FAQ':editor.collection==='tasks'?'task':editor.collection==='team'?'team member':editor.collection==='rules'?'rule':editor.collection.slice(0,-1)}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
    <form onSubmit={submit}><div className="form-grid">{fields[editor.collection].map(f=><label key={f.key} className={f.type==='textarea'?'full':''}>{f.label}
      {f.type==='textarea'?<textarea value={values[f.key]} onChange={e=>setValues({...values,[f.key]:e.target.value})} required={f.required} rows={3}/>:
      f.type==='select'?<select value={values[f.key]} onChange={e=>setValues({...values,[f.key]:e.target.value})}>{f.options?.map(o=><option key={o} value={o}>{f.key==='done'||f.key==='enabled'?(o==='1'?'Yes':'No'):o}</option>)}</select>:
      <input type={f.type??'text'} value={values[f.key]} required={f.required} list={['program','assigned','lead'].includes(f.key)?`options-${f.key}`:undefined} onChange={e=>setValues({...values,[f.key]:e.target.value})}/>}</label>)}</div>
      <datalist id="options-program">{data.programs.map(p=><option key={p.id} value={p.name}/>)}</datalist>
      <datalist id="options-assigned">{data.team.map(m=><option key={m.id} value={m.name}/>)}</datalist>
      <datalist id="options-lead">{data.leads.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</datalist>
      {error&&<p className="error">{error}</p>}<div className="dialog-actions"><button type="button" className="btn secondary" onClick={onClose}>Cancel</button><button className="btn primary" disabled={pending}>{pending?'Saving…':'Save changes'}</button></div>
    </form></div></div>;
}
function Chart({leads,days,now}:{leads:Workspace['leads'];days:number;now:number}) {
  const count=7;
  const values=Array.from({length:count},(_,i)=>{
    const end=now-(count-1-i)*days/count*86400000;
    const start=end-days/count*86400000;
    return leads.filter(l=>new Date(l.created).getTime()>start&&new Date(l.created).getTime()<=end).length;
  });
  const max=Math.max(4,...values), width=650, height=168;
  const pts=values.map((v,i)=>[i*width/(count-1),height-v/max*height]);
  let line=`M ${pts[0][0]} ${pts[0][1]}`;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],m=(a[0]+b[0])/2;line+=` C ${m} ${a[1]}, ${m} ${b[1]}, ${b[0]} ${b[1]}`;}
  return <div className="chart">
    <div className="y-labels">{[1,.75,.5,.25,0].map(n=><span key={n}>{Math.round(max*n)}</span>)}</div>
    <div className="plot"><svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Enquiry volume over the selected period">
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--color-primary-text)" stopOpacity=".33"/><stop offset="100%" stopColor="#3984ff" stopOpacity=".015"/></linearGradient></defs>
      {[0,.25,.5,.75,1].map(n=><line key={n} x1="0" x2={width} y1={height*n} y2={height*n} stroke="var(--color-border)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke"/>)}
      <path d={`${line} L ${width} ${height} L 0 ${height} Z`} fill="url(#area)"/>
      <path d={line} fill="none" stroke="var(--color-primary-text)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
    </svg><div className="x-labels">{values.map((_,i)=><span key={i}>{prettyDate(new Date(now-(count-1-i)*days/count*86400000).toISOString())}</span>)}</div></div>
  </div>;
}
function Overview({data,days,setDays,now}:{data:Workspace;days:number;setDays:(n:number)=>void;now:number}) {
  const recent=data.leads.filter(l=>now-new Date(l.created).getTime()<days*86400000);
  const converted=recent.filter(l=>l.stage==='Converted').length;
  const due=data.tasks.filter(t=>!t.done&&isDueTodayOrOverdue(t.due,now)).length;
  const metrics=[
    {label:'New enquiries',value:recent.length,icon:UserPlus,detail:`In the last ${days} days`,color:'blue'},
    {label:'Open conversations',value:data.conversations.filter(c=>c.status==='Open').length,icon:MessagesSquare,detail:'Awaiting a response',color:'violet'},
    {label:'Follow-ups due',value:due,icon:CalendarDays,detail:'Today or overdue',color:'amber'},
    {label:'Conversion rate',value:`${recent.length?Math.round(converted/recent.length*100):0}%`,icon:Target,detail:`${converted} converted enquiries`,color:'green'}
  ];
  const steps=setupSteps(data), completed=steps.filter(s=>s.done).length;
  return <>
    <div className="page-heading"><div><div className="eyebrow"><span className="live-dot"/> WORKSPACE OVERVIEW</div><h1>Overview</h1><p>Here’s what’s happening at {data.org.name}.</p></div>
      <label className="range"><CalendarDays size={16}/><select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><ChevronDown size={15}/></label>
    </div>
    <div className="metrics">{metrics.map(m=><div className="metric card" key={m.label}><div className="metric-top"><span>{m.label}</span><span className={`metric-icon ${m.color}`}><m.icon size={19}/></span></div><strong>{m.value}</strong><small>{m.detail}</small></div>)}</div>
    <div className="overview-grid">
      <section className="card chart-card"><div className="card-head"><div><h2>Enquiry activity</h2><p>Enquiries received over time</p></div><span className="legend"><i/> Enquiries</span></div><Chart leads={data.leads} days={days} now={now}/></section>
      <section className="card setup-card"><div className="card-head"><div><h2>Setup checklist</h2><p>Get your workspace ready</p></div><span className="setup-icon"><SlidersHorizontal size={17}/></span></div>
        <div className="progress-label"><span>Setup progress</span><b>{completed} of {steps.length}</b></div><div className="progress"><i style={{width:`${completed/steps.length*100}%`}}/></div>
        <div className="steps">{[...steps].sort((a,b)=>Number(a.done)-Number(b.done)).slice(0,3).map(s=><Link href={href(s.section)} key={s.label}><span className={s.done?'step-done':'step-pending'}>{s.done?<Check size={13}/>:<Circle size={13}/>}</span><span>{s.label}</span><ChevronRight size={15}/></Link>)}</div>
        <Link className="text-link" href="/workspace/setup">Continue setup <ArrowRight size={15}/></Link>
      </section>
    </div>
    <section className="card recent"><div className="card-head"><div><h2>Recent enquiries</h2><p>The latest enquiries from all your channels</p></div><Link className="btn secondary" href="/workspace/leads">View all enquiries <ArrowUpRight size={15}/></Link></div>
      <LeadTable leads={[...data.leads].sort((a,b)=>b.created.localeCompare(a.created)).slice(0,5)}/>
    </section>
  </>;
}
function LeadTable({leads,onView}:{leads:Workspace['leads'];onView?:(row:Workspace['leads'][number])=>void}) {
  return <div className="table-wrap"><table><thead><tr><th>Enquiry</th><th>Program</th><th>Source</th><th>Status</th><th>Added</th>{onView&&<th/>}</tr></thead>
    <tbody>{leads.map((l,i)=><tr key={l.id}><td><div className="person"><Avatar name={l.name} index={i}/><span><b>{l.name}</b><small>{l.email||l.phone||'No contact details'}</small></span></div></td><td>{l.program||'—'}</td><td>{l.source}</td><td><Badge>{l.stage}</Badge></td><td>{prettyDate(l.created)}</td>{onView&&<td><button className="icon-btn" onClick={()=>onView(l)} aria-label={`View ${l.name} profile`}><ChevronRight size={17}/></button></td>}</tr>)}</tbody></table>
    {!leads.length&&<p className="empty">No enquiries found.</p>}</div>;
}

function LeadProfile({lead,data,onClose,onEdit}:{lead:Workspace['leads'][number];data:Workspace;onClose:()=>void;onEdit:()=>void}) {
  const events=(data.activities??[]).filter(event=>event.lead===lead.id).sort((a,b)=>b.created.localeCompare(a.created));
  const tasks=data.tasks.filter(task=>task.lead===lead.id).sort((a,b)=>a.due.localeCompare(b.due));
  const chats=data.conversations.filter(chat=>chat.lead===lead.id);
  const messages=data.messages.filter(message=>chats.some(chat=>chat.id===message.conversation));
  const qualifications=[['Current class / level',lead.currentClass],['Target exam',lead.targetExam],['Preferred batch',lead.preferredBatch],['Admission timeline',lead.admissionTimeline]].filter(item=>Boolean(item[1]));
  return <div className="overlay" onMouseDown={onClose}><section className="dialog lead-profile" role="dialog" aria-modal="true" aria-label={lead.name+' enquiry profile'} onMouseDown={e=>e.stopPropagation()}>
    <div className="dialog-head"><div><div className="eyebrow">ENQUIRY DETAILS</div><h2>{lead.name}</h2><p className="profile-subtitle">{lead.program||'General enquiry'} · Added {prettyDate(lead.created)}</p></div><button className="icon-btn" onClick={onClose} aria-label="Close profile"><X size={19}/></button></div>
    <div className="profile-summary"><div><span className="profile-label">Stage</span><Badge>{lead.stage}</Badge></div><div><span className="profile-label">Source</span><b>{lead.source}</b></div><div><span className="profile-label">Assigned to</span><b>{lead.assigned||'Unassigned'}</b></div></div>
    <div className="profile-contact"><div><span className="profile-label">Email</span><b>{lead.email||'Not provided'}</b></div><div><span className="profile-label">Phone</span><b>{lead.phone||'Not provided'}</b></div></div>
    {qualifications.length>0&&<section className="profile-section"><h3>Admissions details</h3><div className="profile-grid">{qualifications.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</div></section>}
    {lead.notes&&<section className="profile-section"><h3>Staff notes</h3><p>{lead.notes}</p></section>}
    <section className="profile-section"><div className="card-head"><h3>Conversations</h3><span className="profile-count">{chats.length} conversations · {messages.length} messages</span></div>
      {chats.length?chats.map(chat=><div className="profile-list-row" key={chat.id}><span><b>{chat.channel}</b><small>{chat.status} · {messages.filter(message=>message.conversation===chat.id).length} messages</small></span><span>{prettyDate(chat.updated)}</span></div>):<p className="empty compact-empty">No conversations yet.</p>}
    </section>
    <section className="profile-section"><div className="card-head"><h3>Follow-ups</h3><span className="profile-count">{tasks.length} total</span></div>
      {tasks.length?tasks.map(task=><div className="profile-list-row" key={task.id}><span><b>{task.title}</b><small>{task.done?'Completed':'Pending'} · {task.priority} priority</small></span><span>{prettyDate(task.due)}</span></div>):<p className="empty compact-empty">No follow-ups scheduled.</p>}
    </section>
    <section className="profile-section activity-section"><div className="card-head"><h3>Activity timeline</h3><span className="profile-count">{events.length} events</span></div>
      {events.length?<div className="activity-timeline">{events.map(event=><article className="activity-item" key={event.id}><span className={'activity-marker '+event.kind}/><div><b>{event.title}</b>{event.detail&&<p>{event.detail}</p>}<small>{new Date(event.created).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:INDIA_TIME_ZONE})}</small></div></article>)}</div>:<p className="empty compact-empty">New activity will appear here as your team works on this enquiry.</p>}
    </section>
    <div className="dialog-actions"><button className="btn secondary" onClick={onClose}>Close</button><button className="btn primary" onClick={onEdit}>Edit enquiry</button></div>
  </section></div>;
}

function exportLeads(leads:Workspace['leads']) {
  const keys=['name','email','phone','program','source','stage','assigned','notes'] as const;
  const csv=formatCsv([[...keys],...leads.map(l=>keys.map(k=>l[k]))]);
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=`${BRAND.shortName.toLowerCase()}-enquiries.csv`;a.click();URL.revokeObjectURL(url);
}

function InboxPanel({data,onSaved,notify}:{data:Workspace;onSaved:(d:Workspace)=>void;notify:(s:string)=>void}) {
  const [selected,setSelected]=useState(data.conversations[0]?.id??'');
  const [drafts,setDrafts]=useState<Record<string,string>>({});
  const [suggestionFor,setSuggestionFor]=useState('');
  const [filter,setFilter]=useState('All');
  const [query,setQuery]=useState('');
  const [showFollowUp,setShowFollowUp]=useState(false);
  const [followUpDate,setFollowUpDate]=useState('');
  const [followUpNote,setFollowUpNote]=useState('');
  const [pending,start]=useTransition();
  const chat=data.conversations.find(c=>c.id===selected);
  const chats=data.conversations.filter(c=>(filter==='All'||c.channel===filter||c.status===filter)&&`${c.name} ${c.channel} ${c.status}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.updated.localeCompare(a.updated));
  const body=drafts[selected]??'';
  const setBody=(value:string)=>setDrafts(previous=>({...previous,[selected]:value}));
  const lastVisitorMessage=data.messages.filter(m=>m.conversation===selected&&m.sender==='Visitor').at(-1);
  const suggestion=lastVisitorMessage?suggestReply(lastVisitorMessage.body,data.knowledge):null;
  function reply(e:FormEvent) {
    e.preventDefault();
    if (!chat) return;
    start(async()=>{
      const result=chat.channel==='WhatsApp'
        ? await sendWhatsAppMessage(selected,body)
        : await addMessage(selected,body);
      if(result.ok){onSaved(result.data);setBody('');notify(chat.channel==='WhatsApp'?'WhatsApp message sent.':'Reply saved to the local conversation.');}
      else notify(result.error);
    });
  }
  return <section className="messages-workspace"><div className="messages-summary"><div><b>{data.conversations.length} conversations</b><small>Messages from your website and WhatsApp number</small></div><div className="messages-counts"><span>{data.conversations.filter(c=>c.status==='Open').length} open</span><span>{data.conversations.filter(c=>c.status==='Pending').length} pending</span><span>{data.conversations.filter(c=>c.status==='Resolved').length} resolved</span></div></div><div className="inbox-layout card">
    <div className="conversation-list"><div className="inbox-list-head"><b>Conversations</b><span>{chats.length}</span></div><label className="search-field inbox-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a conversation"/></label><div className="inbox-filter"><select aria-label="Filter messages by channel" value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option><option>Open</option><option>Pending</option><option>Resolved</option><option>Website</option><option>WhatsApp</option></select></div>
      {chats.map((c,i)=><button key={c.id} className={`chat-row ${selected===c.id?'selected':''}`} onClick={()=>{setSelected(c.id);setSuggestionFor('');}}><Avatar name={c.name} index={i}/><span><b>{c.name}</b><small>{c.channel} · {c.status}</small></span></button>)}
      {!chats.length&&<div className="inbox-empty"><MessagesSquare size={22}/><b>{query?'No matching conversations':'No conversations yet'}</b><small>{query?'Try another name or channel.':'New website and WhatsApp enquiries will appear here.'}</small></div>}
    </div>
    <div className="chat-panel">{chat?<><div className="chat-head"><div className="person"><Avatar name={chat.name}/><span><b>{chat.name}</b><small>{chat.channel}</small></span></div>
      <select value={chat.status} onChange={e=>start(async()=>{const r=await updateConversation(chat.id,e.target.value);if(r.ok){onSaved(r.data);notify('Conversation updated.');}else notify(r.error);})}><option>Open</option><option>Pending</option><option>Resolved</option></select></div>
      <div className="messages">{data.messages.filter(m=>m.conversation===chat.id).map(m=><div key={m.id} className={`message ${m.sender==='Agent'?'outgoing':''}`}><small>{m.sender}</small>{m.body}{m.sender==='Agent'&&m.providerId&&<small className={`message-delivery-status ${m.status==='failed'?'failed':m.status==='read'?'read':''}`}>{m.status==='accepted'?'Accepted by WhatsApp':m.status==='sent'?'Sent':m.status==='delivered'?'Delivered':m.status==='read'?'Read':m.status==='failed'?'Failed to deliver':m.status||'Sent'}</small>}</div>)}</div>
      <div className="reply-assist">
        <button className="btn secondary" type="button" onClick={()=>{if(!showFollowUp)setFollowUpDate(indiaDateKey(Date.now()+86400000));setShowFollowUp(value=>!value);}}><CalendarDays size={15}/> {showFollowUp?'Close follow-up':'Schedule follow-up'}</button>
        <button className="btn secondary" type="button" disabled={pending} onClick={()=>start(async()=>{const result=await generateAiReply(selected);if(result.ok){setBody(result.draft);notify(result.qualificationHasSuggestions?'AI draft ready. Suggested student details were not saved; review them with the enquiry team.':'AI draft ready. Review it before sending.');}else notify(result.error);})}><Sparkles size={15}/> Draft with AI</button>
        <button className="btn secondary" type="button" onClick={()=>setSuggestionFor(suggestionFor===selected?'':selected)}><BookOpen size={15}/> Suggest from FAQs</button>
        {suggestionFor===selected&&<div className="suggestion-card">
          <b>Local FAQ suggestion</b>
          {suggestion?<><small>Source · {suggestion.source}</small><p>{suggestion.draft}</p>
            <button className="btn secondary" type="button" disabled={Boolean(body.trim())} onClick={()=>{setBody(suggestion.draft);setSuggestionFor('');}}>Use as draft</button>
            {body.trim()&&<small>Clear the current draft to use this suggestion.</small>}
          </>:<p>No matching approved FAQ found. Write a reply or <Link href="/workspace/knowledge" className="text-link">review FAQs</Link>.</p>}
          <small>Review before saving. This is a keyword match, not a live AI response.</small>
        </div>}
      </div>
      {showFollowUp&&<form className="reply" onSubmit={e=>{e.preventDefault();start(async()=>{const result=await createFollowUp(selected,followUpDate,followUpNote);if(result.ok){onSaved(result.data);setShowFollowUp(false);setFollowUpNote('');notify('Follow-up scheduled and added to Tasks.');}else notify(result.error);});}}><input aria-label="Follow-up due date" type="date" value={followUpDate} onChange={e=>setFollowUpDate(e.target.value)} required/><input aria-label="Follow-up note" placeholder="What should the team follow up about? (optional)" value={followUpNote} onChange={e=>setFollowUpNote(e.target.value)}/><button className="btn primary" disabled={pending||!followUpDate}>Schedule follow-up</button></form>}
      <form className="reply" onSubmit={reply}><input placeholder={chat.channel==='WhatsApp'?'Write a WhatsApp message…':'Write a local reply…'} value={body} onChange={e=>setBody(e.target.value)} required/><button className="btn primary" disabled={pending}>{chat.channel==='WhatsApp'?'Send WhatsApp':'Save reply'}</button></form>
      {chat.channel==='WhatsApp'&&<p className="info-note">Replies are sent from this institute’s connected WhatsApp Business number. Delivery updates appear below each message when Meta reports them. Free-form replies are available within 24 hours of the latest incoming message; outside that window, an approved template is required.</p>}
    </>:<div className="inbox-empty chat-empty"><MessagesSquare size={28}/><b>Choose a conversation</b><small>Select someone from the list to read messages and reply.</small></div>}</div>
  </div></section>;
}

function AssistantPanel({data}:{data:Workspace}) {
  const [question,setQuestion]=useState('');
  const [history,setHistory]=useState<{q:string;a:string}[]>([]);
  return <section className="assistant-workspace"><div className="assistant-intro"><div><span className="assistant-icon"><Sparkles size={18}/></span><h2>Try your assistant</h2><p>Ask a question a prospective student might ask. Answers use only information your institute has approved.</p></div><span className="badge violet"><i/>Private preview</span></div><div className="assistant-tip"><BookOpen size={16}/><span><b>Tip:</b> Add course, fee and admission details in <Link href="/workspace/knowledge">Institute information</Link> to improve answers.</span></div><section className="card assistant-panel">
    <div className="play-history">{history.length?history.map((h,i)=><div key={i}><div className="message outgoing">{h.q}</div><div className="message">{h.a}</div></div>):<p className="empty">Ask a question about your approved FAQs.</p>}</div>
    <form className="reply" onSubmit={e=>{e.preventDefault();setHistory([...history,{q:question,a:answerFromKnowledge(question,data.knowledge)}]);setQuestion('');}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question…" required/><button className="btn primary">Test answer</button></form>
  </section></section>;
}
function WidgetSetup({notify,organizationId}:{notify:(s:string)=>void;organizationId:string}) {
  const [snippet,setSnippet]=useState('');
  function reveal() {
    const code=`<script src="${window.location.origin}/widget.js" data-organization-id="${organizationId}" defer></script>`;
    setSnippet(code);
  }
  return <section className="card settings-card widget-setup"><div className="card-head"><div><h2>Website enquiry widget</h2><p>Embed an enquiry button on your institute website. Submissions are routed to this institute.</p></div>
    <button className="btn secondary" onClick={reveal}>Generate embed code</button></div>
    {snippet&&<><pre>{snippet}</pre><button className="btn secondary" onClick={async()=>{try{await navigator.clipboard.writeText(snippet);notify('Institute widget code copied.');}catch{notify('Copy the code shown above.');}}}>Copy embed code</button></>}
    <p className="info-note">Add the snippet once, just before the closing body tag on your website. The widget opens this institute’s public enquiry form; no visitor account is required.</p>
  </section>;
}

const descriptions:Partial<Record<Section,string>> = {
  inbox:'Read and reply to messages from prospective students in one place.',leads:'Keep every prospective student enquiry moving towards the next step.',
  programs:'Keep your courses, batches and program details in one place.',tasks:'See who needs a reply, what is due and what your team has completed.',
  assistant:'Preview helpful replies using information your institute has approved.',knowledge:'Add and review course, fee, admission and policy information.',
  automations:'Set up rules for routine follow-up work.',analytics:'See where enquiries come from and how admissions are progressing.',
  team:'Invite colleagues and choose what they can manage.',integrations:'Connect your institute website, WhatsApp and other tools.',
  settings:'Keep your institute details and preferences up to date.',operations:'Download your institute data and review important account activity.'
};
descriptions.setup='Set up your institute at your own pace. Your changes are saved as you go.';
descriptions.whatsapp='Connect your institute’s number, check its Meta connection health and monitor message delivery.';
const collectionFor:Partial<Record<Section,Collection>>={leads:'leads',programs:'programs',tasks:'tasks',knowledge:'knowledge',team:'team',automations:'rules',settings:'org'};
function rowTitle(row:object) {
  const r=row as Record<string,unknown>;
  return String(r.name??r.title??r.question??'Record');
}
function rowDetail(row:object) {
  const r=row as Record<string,unknown>;
  if ('duration' in r) return [r.duration,r.mode,r.fee?`Fee: ${r.fee}`:'',r.description].filter(Boolean).join(' · ');
  if ('due' in r) return `${r.done?'Completed':`Due ${prettyDate(String(r.due))}`} · ${r.priority} priority`;
  if ('answer' in r) return String(r.answer);
  if ('role' in r) return `${r.email} · ${r.role}`;
  if ('trigger' in r) return `${r.trigger} · ${r.action==='create_task'?'Create follow-up task':'No action'} · ${r.enabled?'Active':'Paused'}`;
  return '';
}
export function WorkspaceApp({initial,section,asOf,mode,organizationId,teamRows,memberRole,organizationOptions,selectedOrganizationId}:{initial:Workspace;section:Section;asOf:number;mode:string;organizationId:string;teamRows:TeamDirectoryRow[];memberRole:string;organizationOptions:Array<{organization_id:string;organization_name:string;role:string}>;selectedOrganizationId:string}) {
  const [data,setData]=useState(initial);
  const [days,setDays]=useState(30);
  const [editor,setEditor]=useState<Editor|null>(null);
  const [selectedLead,setSelectedLead]=useState('');
  const [remove,setRemove]=useState<{collection:Exclude<Collection,'org'>;id:string;name:string}|null>(null);
  const [search,setSearch]=useState('');
  const [globalSearch,setGlobalSearch]=useState(false);
  const [mobile,setMobile]=useState(false);
  const [notice,setNotice]=useState('');
  const [pending,start]=useTransition();
  const [notifications,setNotifications]=useState(false);
  const [view,setView]=useState<'list'|'board'>('list');
  const [stageFilter,setStageFilter]=useState('All stages');
  const [taskFilter,setTaskFilter]=useState('All');
  const collection=collectionFor[section];
  const publicFormPath=`/enquire/${organizationId}`;
  const notify=(s:string)=>{setNotice(s);window.setTimeout(()=>setNotice(''),4000);};
  const saved=(d:Workspace)=>{setData(d);notify('Changes saved.');};
  const matches=useMemo(()=>{
    const q=search.toLowerCase();
    return {leads:data.leads.filter(l=>`${l.name} ${l.email} ${l.program} ${l.stage}`.toLowerCase().includes(q)),
      sections:nav.flatMap(g=>g.items).filter(i=>i.label.toLowerCase().includes(q))};
  },[data,search]);
  const rows=collection&&collection!=='org'&&collection!=='leads'?data[collection]:[];
  const visibleRows=section==='tasks'?data.tasks.filter(t=>{
    const due=indiaDateKey(t.due),today=indiaDateKey(asOf);
    if(taskFilter==='Completed') return Boolean(t.done);
    if(taskFilter==='Due today') return !t.done&&due===today;
    if(taskFilter==='Overdue') return !t.done&&Boolean(due)&&due<today;
    return true;
  }):rows;
  return <div className="app-shell">
    {mobile&&<div className="mobile-scrim" onClick={()=>setMobile(false)}/>}
    <aside className={`sidebar ${mobile?'shown':''}`}>
      <Link href="/" className="brand" onClick={()=>setMobile(false)}><span className="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M8 7v18M24 7 9 18m6-5 10 12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 7h4v4" stroke="#BCE8D5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span>{BRAND.name}</span></Link>
      <OrganizationSwitcher currentName={data.org.name} organizations={organizationOptions} selectedId={selectedOrganizationId}/>
      <nav>{nav.map(group=><div className="nav-group" key={group.title}><div className="nav-title">{group.title}</div>{group.items.map(item=><Link onClick={()=>setMobile(false)} key={item.id} href={href(item.id)} className={`nav-item ${section===item.id?'active':''}`}><item.icon size={19} strokeWidth={1.8}/><span>{item.label}</span>{item.id==='inbox'&&<em>{data.conversations.filter(c=>c.status==='Open').length}</em>}</Link>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="person"><Avatar name={data.team[0]?.name??'Workspace Owner'} index={1}/><span><b>{data.team[0]?.name??'Workspace Owner'}</b><small>Institute owner</small></span></div><Link href="/workspace/settings" className="icon-btn" aria-label="Open settings"><Settings2 size={17}/></Link><SignOutButton/></div>
    </aside>
    <div className="main-shell"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobile(true)} aria-label="Open navigation"><Menu size={20}/></button>
      <div className="crumb"><span>Workspace</span><ChevronRight size={15}/><b>{labelFor(section)}</b></div>
      <div className="top-actions"><span className="sample-label"><i/> {mode==='supabase-tenant'?'Private institute workspace':mode==='postgres'?'Connected institute workspace':'Local preview'}</span><button className="search-trigger" onClick={()=>{setSearch('');setGlobalSearch(true);}}><Search size={17}/><span>Search</span></button>
      <button className="icon-btn notification-btn" onClick={()=>setNotifications(!notifications)} aria-label="Show notifications"><Bell size={19}/><i/></button>
      {notifications&&<div className="notification-pop"><b>Follow-up reminders</b>{(data.notifications??[]).slice(0,6).map(n=><Link href="/workspace/tasks" key={n.id}><strong>{n.title}</strong><small>{n.body}</small></Link>)}{!(data.notifications??[]).length&&<p>No reminders yet. Due follow-ups appear here.</p>}</div>}</div>
    </header>
    <main className="content">
      {section==='overview'?<Overview data={data} days={days} setDays={setDays} now={asOf}/>:<>
        <div className="page-heading"><div><div className="eyebrow"><span className="live-dot"/> YOUR INSTITUTE</div><h1>{labelFor(section)}</h1><p>{descriptions[section]}</p></div>
          {collection&&collection!=='org'&&<button className="btn primary" onClick={()=>setEditor(editorFor(collection))}><Plus size={17}/> {collection==='knowledge'?'Add answer':collection==='team'?'Add member':collection==='rules'?'Add automation':collection==='tasks'?'Add follow-up':collection==='leads'?'Add enquiry':'Add program'}</button>}
        </div>
        {section==='inbox'&&<InboxPanel data={data} onSaved={saved} notify={notify}/>}
        {section==='setup'&&<section className="card settings-card"><div className="card-head"><div><h2>Setup guide</h2><p>Open each step to configure your workspace.</p></div></div>
          <div className="setup-guide">{[...setupSteps(data),{label:'Configure and preview assistant',detail:'Test answers against your knowledge',section:'assistant' as Section,done:false}].map((s,i)=><Link href={href(s.section)} key={s.label}>
            <span className={s.done?'step-done':'step-pending'}>{s.done?<Check size={14}/>:i+1}</span><span><b>{s.label}</b><small>{s.detail}</small></span><ChevronRight size={17}/></Link>)}</div>
        </section>}
        {section==='assistant'&&<AssistantPanel data={data}/>}{section==='knowledge'&&<KnowledgeHub data={data} onSaved={saved} notify={notify}/ >}{section==='team'&&<TeamHub rows={teamRows} canManage={memberRole==='owner'||memberRole==='admin'} role={memberRole}/ >}
        {section==='operations'&&<OperationsHub data={data} role={memberRole} onSaved={saved}/>}
        {section==='settings'&&<div className="institute-settings"><section className="card settings-card"><div className="settings-intro"><span className="settings-icon"><Building2 size={18}/></span><div><h2>Institute profile</h2><p>These details help your team and assistant represent your institute accurately.</p></div><button className="btn secondary" onClick={()=>setEditor(editorFor('org',data.org))}>Edit details</button></div><dl className="profile-grid">{Object.entries(data.org).map(([k,v])=><div key={k}><dt>{k.replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase())}</dt><dd>{k==='timezone'?'India Standard Time (IST)':v||'Not set'}</dd></div>)}</dl></section><section className="card settings-card settings-help"><h3>Keep your information up to date</h3><p>Course details, fees and admission policies used in assistant replies are managed separately.</p><Link className="text-link" href="/workspace/knowledge">Manage institute information <ArrowRight size={15}/></Link></section></div>}
        {section==='integrations'&&<><div className="connection-intro"><div><h2>Connect the tools your institute uses</h2><p>Each connection belongs to this institute. Your WhatsApp number is never shared with another workspace.</p></div></div><div className="integration-grid">{[{name:'Website enquiry form',detail:'Share this institute-specific public form. Submissions route only to this workspace.',link:publicFormPath,action:'Preview form',status:'Ready to use'},{name:'WhatsApp Business',detail:'Connect and monitor the WhatsApp Business number owned by your institute.',link:'/workspace/whatsapp',action:'Open setup',status:'Manage connection'},{name:'AI reply drafts',detail:'Create suggested replies using the conversation and your approved institute information. Your team reviews every draft before sending.',status:'Used by the Assistant'}].map(i=><section className="card integration" key={i.name}><span className="metric-icon blue"><Plug size={20}/></span><h2>{i.name}</h2><p>{i.detail}</p>{i.link&&<Link className="btn secondary" href={i.link}>{i.action} <ArrowUpRight size={15}/></Link>}{i.name==='Website enquiry form'&&<button className="btn secondary" onClick={()=>{void navigator.clipboard.writeText(`${window.location.origin}${publicFormPath}`).then(()=>notify('Public form link copied.')).catch(()=>notify('Could not copy the public form link.'));}}>Copy public link</button>}{!i.link&&<span className="badge neutral"><i/> {i.status}</span>}</section>)}</div></>}
        {section==='whatsapp'&&<WhatsAppConnections/>}
        {section==='integrations'&&<><WhatsAppConnections/><WidgetSetup notify={notify} organizationId={organizationId}/></>}
        {section==='analytics'&&<AnalyticsDashboard data={data} days={days} setDays={setDays}/>}
        {section==='leads'&&<><div className="enquiry-snapshot"><div><small>Total enquiries</small><b>{data.leads.length}</b></div><div><small>New</small><b>{data.leads.filter(l=>l.stage==='New').length}</b></div><div><small>Interested</small><b>{data.leads.filter(l=>l.stage==='Interested').length}</b></div><div><small>Converted</small><b>{data.leads.filter(l=>l.stage==='Converted').length}</b></div></div><section className="card enquiry-list-card"><div className="list-toolbar"><label className="search-field"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search enquiries"/></label>
          <select value={stageFilter} onChange={e=>setStageFilter(e.target.value)}><option>All stages</option>{stages.map(s=><option key={s}>{s}</option>)}</select>
          <div className="view-toggle"><button className={view==='list'?'chosen':''} onClick={()=>setView('list')}>List</button><button className={view==='board'?'chosen':''} onClick={()=>setView('board')}>Board</button></div>
          <label className="btn secondary file-label">Import CSV<input type="file" accept=".csv,text/csv" onChange={async e=>{
            const file=e.target.files?.[0]; if(!file) return;
            if(file.size>2*1024*1024){notify('CSV files must be 2 MB or smaller.');e.target.value='';return;}
            try {
              const rows=parseLeadCsv(await file.text());
              if(!rows.length) throw new Error('The CSV file has no enquiry rows.');
              start(async()=>{const r=await importLeads(rows);if(r.ok){saved(r.data);notify(`Imported ${r.imported} enquiries; skipped ${r.skipped} duplicates.`);}else notify(r.error);});
            } catch(error) {notify(error instanceof Error?error.message:'Could not read CSV.');}
            e.target.value='';
          }}/></label>
          <button className="btn secondary" onClick={()=>exportLeads(matches.leads)}>Export CSV</button></div><div className="enquiry-list-heading"><div><b>{stageFilter==='All stages'?'All enquiries':stageFilter+' enquiries'}</b><small>{matches.leads.filter(l=>stageFilter==='All stages'||l.stage===stageFilter).length} records</small></div><span>Most recent first</span></div>
          {view==='list'?<LeadTable leads={matches.leads.filter(l=>stageFilter==='All stages'||l.stage===stageFilter)} onView={l=>setSelectedLead(l.id)}/>:
          <div className="pipeline">{stages.filter(s=>stageFilter==='All stages'||s===stageFilter).map(s=><div className="pipeline-column" key={s}><h3>{s}</h3>{matches.leads.filter(l=>l.stage===s).map(l=><button key={l.id} onClick={()=>setSelectedLead(l.id)}><b>{l.name}</b><small>{l.program||'General enquiry'}</small></button>)}</div>)}</div>}
        </section></>}
        {collection&&collection!=='org'&&collection!=='leads'&&section!=='knowledge'&&section!=='team'&&<section className="card record-list">
          {section==='tasks'&&<><div className="followup-snapshot"><div><small>All follow-ups</small><b>{data.tasks.length}</b></div><div><small>Due today</small><b>{data.tasks.filter(t=>!t.done&&indiaDateKey(t.due)===indiaDateKey(asOf)).length}</b></div><div><small>Overdue</small><b>{data.tasks.filter(t=>!t.done&&indiaDateKey(t.due)<indiaDateKey(asOf)).length}</b></div><div><small>Completed</small><b>{data.tasks.filter(t=>t.done).length}</b></div></div><div className="list-toolbar followup-toolbar"><label className="plan-mode">Show follow-ups<select value={taskFilter} onChange={e=>setTaskFilter(e.target.value)}>{['All','Due today','Overdue','Completed'].map(f=><option key={f}>{f}</option>)}</select></label></div></>}
          {section==='automations'&&<p className="info-note"><Workflow size={15}/> These rules are saved, but automatic actions will not run until the background service is enabled.</p>}
          
          {visibleRows.map(row=><div className="record-row" key={row.id}><div><h3>{rowTitle(row)}</h3><p>{rowDetail(row)}</p></div><div className="row-actions">
            {section==='tasks'&&'done' in row&&<button className="btn secondary" disabled={pending} onClick={()=>start(async()=>{
              const values=editorFor('tasks',row).values;
              const result=await saveRecord('tasks',row.id,{...values,done:row.done?'0':'1'});
              if(result.ok) saved(result.data);else notify(result.error);
            })}>{row.done?'Reopen':'Complete'}</button>}
            <button className="btn secondary" onClick={()=>setEditor(editorFor(collection,row))}>Edit</button><button className="icon-btn" aria-label={`Remove ${rowTitle(row)}`} onClick={()=>setRemove({collection,id:row.id,name:rowTitle(row)})}><X size={16}/></button></div></div>)}
          {!visibleRows.length&&<p className="empty">No matching records.</p>}
        </section>}
      </>}
    </main></div>
    {selectedLead&&data.leads.find(lead=>lead.id===selectedLead)&&<LeadProfile lead={data.leads.find(lead=>lead.id===selectedLead)!} data={data} onClose={()=>setSelectedLead('')} onEdit={()=>{const lead=data.leads.find(item=>item.id===selectedLead);if(lead)setEditor(editorFor('leads',lead));setSelectedLead('');}}/>}
    {editor&&<EditorDialog editor={editor} data={data} onClose={()=>setEditor(null)} onSaved={saved}/>}
    {remove&&<div className="overlay"><div className="dialog" role="dialog" aria-modal="true"><div className="dialog-head"><h2>Remove record?</h2></div><p className="dialog-copy">Remove {remove.name} from this workspace? This cannot be undone.</p><div className="dialog-actions"><button className="btn secondary" onClick={()=>setRemove(null)}>Cancel</button><button className="btn primary" disabled={pending} onClick={()=>start(async()=>{const r=await removeRecord(remove.collection,remove.id);if(r.ok){saved(r.data);setRemove(null);}else notify(r.error);})}>Remove</button></div></div></div>}
    {globalSearch&&<div className="overlay" onMouseDown={()=>setGlobalSearch(false)}><div className="dialog search-dialog" role="dialog" aria-modal="true" onMouseDown={e=>e.stopPropagation()}><div className="dialog-head"><h2>Search your institute</h2><button className="icon-btn" onClick={()=>setGlobalSearch(false)} aria-label="Close"><X size={18}/></button></div>
      <label className="search-field"><Search size={17}/><input autoFocus value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search pages or enquiries"/></label>
      <div className="search-results">{matches.sections.map(i=><Link key={i.id} href={href(i.id)} onClick={()=>setGlobalSearch(false)}><i.icon size={16}/>{i.label}<ChevronRight size={15}/></Link>)}
      {search&&matches.leads.slice(0,5).map(l=><Link key={l.id} href="/workspace/leads" onClick={()=>{setSearch(l.name);setGlobalSearch(false);}}><UserRound size={16}/>{l.name}<ChevronRight size={15}/></Link>)}</div>
    </div></div>}
    {notice&&<div className="toast" role="status"><Check size={16}/>{notice}</div>}
  </div>;
}
