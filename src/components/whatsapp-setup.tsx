'use client';
import { useState, useTransition } from 'react';
import { ArrowUpRight, Check, MessageCircle, CircleAlert } from 'lucide-react';
import { defaultWhatsAppPlan, type WhatsAppPlan, type Workspace } from '@/lib/domain';
import { saveWhatsAppPlan } from '@/app/actions';

export function WhatsAppSetup({data,onSaved,notify}:{data:Workspace;onSaved:(data:Workspace)=>void;notify:(message:string)=>void}) {
  const [plan,setPlan]=useState<WhatsAppPlan>({testMessageReported:false,...(data.whatsappPlan??defaultWhatsAppPlan)});
  const [pending,start]=useTransition();
  const [dirty,setDirty]=useState(false);
  function change<K extends keyof WhatsAppPlan>(key:K,value:WhatsAppPlan[K]) {
    setPlan({...plan,[key]:value});setDirty(true);
  }
  const items=[
    {key:'businessReady' as const,title:'Business portfolio available',detail:'Your institute has a Meta business portfolio.'},
    {key:'numberReady' as const,title:'Business number available',detail:'The institute has its own number for enquiries.'},
    {key:'existingApp' as const,title:'Already using WhatsApp Business App',detail:'Flag this for a coexistence eligibility review.'},
    {key:'testMessageReported' as const,title:'Test message sent in Meta',detail:'Record your external test result. ClassPilot has not verified it.'}
  ];
  return <div className="whatsapp-layout">
    <section className="card settings-card">
      <div className="card-head"><div><h2>WhatsApp Business</h2><p>Prepare your institute’s own communication channel.</p></div><span className="badge neutral"><i/>Not connected</span></div>
      <div className="channel-intro"><span className="metric-icon blue"><MessageCircle size={20}/></span><p>Each institute uses its own WhatsApp Business Account and number. ClassPilot’s support number is never the default.</p></div>
      <form onSubmit={e=>{e.preventDefault();start(async()=>{
        const result=await saveWhatsAppPlan(plan);
        if(result.ok){onSaved(result.data);setDirty(false);notify('Preparation checklist saved.');}else notify(result.error);
      });}}>
        <label className="plan-mode">Planned environment<select value={plan.mode} onChange={e=>change('mode',e.target.value as WhatsAppPlan['mode'])}>
          <option value="development">Development / test</option><option value="production">Production (planned)</option>
        </select></label>
        <div className="preparation-list">{items.map(item=><label key={item.key}>
          <input type="checkbox" checked={Boolean(plan[item.key])} onChange={e=>change(item.key,e.target.checked)}/>
          <span><b>{item.title}</b><small>{item.detail}</small></span>
        </label>)}</div>
        <button className="btn primary" disabled={!dirty||pending}>{pending?'Saving…':'Save preparation'}</button>
      </form>
    </section>
    <section className="card settings-card channel-status">
      <span className="metric-icon amber"><CircleAlert size={19}/></span><h2>Connection status</h2>
      <p>Connection is unavailable in this build. Saving the checklist does not connect a number or enable messaging.</p>
      <div className="status-line"><Check size={16}/> Preparation only</div>
      {plan.existingApp&&<p>Meta supports using the Business App alongside the Platform in some cases. Eligibility must be confirmed during onboarding.</p>}
      <a className="text-link" href="https://www.facebook.com/business/learn/courses/whatsapp" target="_blank" rel="noreferrer">Meta WhatsApp overview <ArrowUpRight size={15}/></a>
    </section>
  </div>;
}
