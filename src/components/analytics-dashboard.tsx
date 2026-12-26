'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Target, UsersRound, MessageSquare, CheckCircle2, TrendingUp, Download, ArrowUpRight } from 'lucide-react';
import type { Workspace } from '@/lib/domain';
import { BRAND } from '@/lib/brand';
import { formatIndiaDate } from '@/lib/dates';

type Props = { data: Workspace; days: number; setDays: (value:number)=>void };

const stages = ['New','Contacted','Interested','Follow-up required','Visit scheduled','Admission in progress','Converted','Lost'];

function dateValue(value:string) {
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}
function percent(value:number,total:number) {
  return total ? Math.round(value/total*100) : 0;
}
function exportRows(filename:string, rows:string[][]) {
  const csv = rows.map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href=url; anchor.download=filename; anchor.click(); URL.revokeObjectURL(url);
}

export function AnalyticsDashboard({data,days,setDays}:Props) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const currentTime = now ?? 0;
  const since = currentTime - days*86400000;
  const leads = useMemo(()=>data.leads.filter(lead=>dateValue(lead.created)>=since&&dateValue(lead.created)<=currentTime),[data.leads,since,currentTime]);
  const converted = leads.filter(lead=>lead.stage==='Converted').length;
  const lost = leads.filter(lead=>lead.stage==='Lost').length;
  const open = leads.length-converted-lost;
  const conversations = data.conversations.filter(chat=>dateValue(chat.updated)>=since);
  const messages = data.messages.filter(message=>dateValue(message.created)>=since);
  const tasks = data.tasks.filter(task=>!task.done);
  const overdue = tasks.filter(task=>task.due && dateValue(task.due+'T23:59:59+05:30')<currentTime).length;
  const sourceRows = Object.entries(leads.reduce<Record<string,number>>((acc,lead)=>{const key=lead.source?.trim()||'Unknown';acc[key]=(acc[key]??0)+1;return acc;},{})).sort((a,b)=>b[1]-a[1]);
  const programRows = Object.entries(leads.reduce<Record<string,{total:number;converted:number}>>((acc,lead)=>{const key=lead.program?.trim()||'Unspecified';acc[key]??={total:0,converted:0};acc[key].total++;if(lead.stage==='Converted')acc[key].converted++;return acc;},{})).sort((a,b)=>b[1].total-a[1].total);
  const staffRows = Object.entries(leads.reduce<Record<string,{total:number;converted:number;open:number}>>((acc,lead)=>{const key=lead.assigned?.trim()||'Unassigned';acc[key]??={total:0,converted:0,open:0};acc[key].total++;if(lead.stage==='Converted')acc[key].converted++;if(!['Converted','Lost'].includes(lead.stage))acc[key].open++;return acc;},{})).sort((a,b)=>b[1].total-a[1].total);
  const stageRows = stages.map(stage=>({stage,count:leads.filter(lead=>lead.stage===stage).length}));
  const responseMinutes = data.conversations.flatMap(chat=>{
    const ordered=data.messages.filter(message=>message.conversation===chat.id).sort((a,b)=>dateValue(a.created)-dateValue(b.created));
    for(let i=0;i<ordered.length;i++) if(ordered[i].sender==='Visitor') {
      const reply=ordered.slice(i+1).find(message=>message.sender==='Agent');
      if(reply) {const delta=dateValue(reply.created)-dateValue(ordered[i].created);if(delta>=0&&delta<=30*86400000)return [delta/60000];}
    }
    return [];
  });
  const avgResponse=responseMinutes.length?Math.round(responseMinutes.reduce((sum,value)=>sum+value,0)/responseMinutes.length):null;
  const maxSource=Math.max(1,...sourceRows.map(([,count])=>count));
  const maxStage=Math.max(1,...stageRows.map(row=>row.count));
  const maxProgram=Math.max(1,...programRows.map(([,row])=>row.total));
  const maxStaff=Math.max(1,...staffRows.map(([,row])=>row.total));
  const metrics=[
    {label:'New enquiries',value:leads.length,detail:`Last ${days} days`,icon:UsersRound,tone:'blue'},
    {label:'Conversion rate',value:`${percent(converted,leads.length)}%`,detail:`${converted} converted · ${lost} lost`,icon:Target,tone:'green'},
    {label:'Conversations',value:conversations.length,detail:`${messages.length} messages received or sent`,icon:MessageSquare,tone:'violet'},
    {label:'Open follow-ups',value:tasks.length,detail:`${overdue} overdue`,icon:CheckCircle2,tone:'amber'},
  ];
  if (now === null) return <div className="analytics-dashboard"><p className="empty">Preparing analytics…</p></div>;
  return <div className="analytics-dashboard">
    <div className="page-heading"><div><div className="eyebrow"><span className="live-dot"/> ADMISSIONS OVERVIEW</div><h1>Reports</h1><p>Understand incoming enquiries, admission progress and team activity for {data.org.name}.</p></div>
      <div className="analytics-controls"><label className="range"><CalendarDays size={16}/><select value={days} onChange={event=>setDays(Number(event.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label>
      <button className="btn secondary" onClick={()=>exportRows(`${BRAND.shortName.toLowerCase()}-reports.csv`,[['Metric','Value'],['Period (days)',String(days)],['New enquiries',String(leads.length)],['Converted',String(converted)],['Conversion rate',String(percent(converted,leads.length))+'%'],['Conversations',String(conversations.length)],['Messages',String(messages.length)],['Open follow-ups',String(tasks.length)],['Overdue follow-ups',String(overdue)],...sourceRows.map(([name,count])=>['Source: '+name,String(count)]),...programRows.map(([name,row])=>['Program: '+name,`${row.total} enquiries`]),...staffRows.map(([name,row])=>['Staff: '+name,`${row.total} enquiries; ${row.converted} converted`])])}><Download size={15}/> Export report</button></div>
    </div>
    <div className="metrics analytics-metrics">{metrics.map(metric=><article className="metric card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}><metric.icon size={19}/></span></div><strong>{metric.value}</strong><small>{metric.detail}</small></article>)}</div>
    <div className="analytics-grid">
      <section className="card analytics-card"><div className="card-head"><div><h2>Admissions funnel</h2><p>Current stage of enquiries created in this period</p></div><span className="analytics-tag">Stage snapshot</span></div>
        <div className="funnel-list">{stageRows.map(row=><div className="funnel-row" key={row.stage}><div className="funnel-label"><span>{row.stage}</span><b>{row.count}</b></div><div className="analytics-track"><i style={{width:`${percent(row.count,maxStage)}%`}}/></div><small>{percent(row.count,leads.length)}%</small></div>)}</div>
        <p className="analytics-footnote">This is a snapshot of each enquiry’s current stage, not a historical stage-transition count.</p>
      </section>
      <section className="card analytics-card"><div className="card-head"><div><h2>Enquiry sources</h2><p>Where new enquiries came from</p></div><TrendingUp size={18} className="analytics-head-icon"/></div>
        {sourceRows.length?<div className="analytics-bars">{sourceRows.map(([name,count])=><div className="analytics-bar-row" key={name}><div><span>{name}</span><b>{count}</b></div><div className="analytics-track"><i style={{width:`${count/maxSource*100}%`}}/></div></div>)}</div>:<p className="empty">Source data will appear when enquiries arrive.</p>}
      </section>
      <section className="card analytics-card"><div className="card-head"><div><h2>Program performance</h2><p>Enquiries and conversions by program</p></div></div>
        {programRows.length?<div className="analytics-bars">{programRows.slice(0,8).map(([name,row])=><div className="analytics-bar-row" key={name}><div><span>{name}</span><b>{row.converted}/{row.total} converted</b></div><div className="analytics-track"><i style={{width:`${row.total/maxProgram*100}%`}}/></div><small>{percent(row.converted,row.total)}% conversion</small></div>)}</div>:<p className="empty">Add programs to enquiries to see performance.</p>}
      </section>
      <section className="card analytics-card"><div className="card-head"><div><h2>Team performance</h2><p>Assigned enquiries and current outcomes</p></div></div>
        {staffRows.length?<div className="analytics-bars">{staffRows.slice(0,8).map(([name,row])=><div className="analytics-bar-row" key={name}><div><span>{name}</span><b>{row.total} assigned · {row.open} open</b></div><div className="analytics-track"><i style={{width:`${row.total/maxStaff*100}%`}}/></div><small>{row.converted} converted · {percent(row.converted,row.total)}%</small></div>)}</div>:<p className="empty">Assign enquiries to team members to compare workload.</p>}
      </section>
    </div>
    <section className="card analytics-card analytics-insights"><div className="card-head"><div><h2>Response & follow-up health</h2><p>Operational signals from conversations and tasks</p></div></div>
      <div className="health-grid"><div><span>Average first reply</span><strong>{avgResponse===null?'—':avgResponse<60?`${avgResponse} min`:avgResponse<1440?`${(avgResponse/60).toFixed(1)} hr`:`${(avgResponse/1440).toFixed(1)} days`}</strong><small>{avgResponse===null?'No visitor-to-agent reply pairs recorded':'Based on first recorded agent reply per conversation'}</small></div>
      <div><span>Open follow-ups</span><strong>{tasks.length}</strong><small>Across all active tasks</small></div><div><span>Overdue follow-ups</span><strong>{overdue}</strong><small>Pending tasks past their due date</small></div><div><span>Active enquiries</span><strong>{open}</strong><small>Not yet converted or marked lost</small></div></div>
    </section>
    <section className="card analytics-card"><div className="card-head"><div><h2>Recent conversions</h2><p>Enquiries currently marked as converted in this period</p></div><Link className="text-link" href="/workspace/leads">Open leads <ArrowUpRight size={15}/></Link></div>
      <div className="table-wrap"><table><thead><tr><th>Enquiry</th><th>Program</th><th>Source</th><th>Assigned to</th><th>Converted date</th></tr></thead><tbody>{leads.filter(lead=>lead.stage==='Converted').sort((a,b)=>dateValue(b.created)-dateValue(a.created)).slice(0,8).map(lead=><tr key={lead.id}><td><b>{lead.name}</b></td><td>{lead.program||'—'}</td><td>{lead.source||'—'}</td><td>{lead.assigned||'Unassigned'}</td><td>{formatIndiaDate(lead.created)}</td></tr>)}</tbody></table></div>
      {!converted&&<p className="empty">Converted enquiries will appear here.</p>}
    </section>
    <p className="analytics-disclaimer">Reports use the enquiry creation date and current lead status. Historical conversion dates and stage-change attribution are not yet recorded.</p>
  </div>;
}
