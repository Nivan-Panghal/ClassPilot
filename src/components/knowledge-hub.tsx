'use client';
import { useState, useTransition, type ChangeEvent } from 'react';
import { FileText, Globe, UploadCloud, Trash2, ShieldCheck, X, RefreshCw } from 'lucide-react';
import type { Workspace, Knowledge } from '@/lib/domain';
import { importKnowledgeFile, importKnowledgeWebsite, reviewKnowledgeItem, deleteKnowledgeSource } from '@/app/knowledge-actions';

const categories=['Course','Fees','Eligibility','Admissions','Schedule','Policy','Facilities','Contact','Other'];
export function KnowledgeHub({data,onSaved,notify}:{data:Workspace;onSaved:(d:Workspace)=>void;notify:(s:string)=>void}) {
  const [url,setUrl]=useState(data.org.website||'');
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('All');
  const [edits,setEdits]=useState<Record<string,{question:string;answer:string;category:string}>>({});
  const [pending,start]=useTransition();
  const [uploading,setUploading]=useState(false);
  const items=data.knowledge??[], sources=data.knowledgeSources??[];
  const value=(item:Knowledge)=>edits[item.id]??{question:item.question,answer:item.answer,category:item.category||'Other'};
  async function importSite(target=url){setError('');start(async()=>{const r=await importKnowledgeWebsite(target);if(r.ok){onSaved(r.data);notify(r.unchanged?'Website content is unchanged.':'Website imported. '+r.count+' entries await your review.');}else setError(r.error);});}
  async function upload(event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];if(!file)return;if(!/\.(pdf|docx|txt|md|csv)$/i.test(file.name)||file.size>5*1024*1024){setError('Choose a PDF, DOCX, TXT, Markdown or CSV file under 5 MB.');event.target.value='';return;}setUploading(true);try{const r=await importKnowledgeFile(file.name,file);if(r.ok){onSaved(r.data);notify('Document imported. '+r.count+' entries await your review.');}else setError(r.error);}catch{setError('Could not read the document.');}finally{setUploading(false);event.target.value='';}}
  async function decide(item:Knowledge,choice:'approve'|'reject'|'save'){const r=await reviewKnowledgeItem(item.id,value(item),choice);if(r.ok){onSaved(r.data);setEdits(old=>{const next={...old};delete next[item.id];return next;});notify(choice==='approve'?'Approved for suggested replies.':choice==='reject'?'Rejected.':'Edits saved.');}else setError(r.error);}
  const shown=items.filter(item=>filter==='All'||(item.status??(item.enabled?'approved':'pending'))===filter.toLowerCase());
  return <div className="knowledge-hub">
    <section className="card knowledge-import"><div className="knowledge-import-heading">
      <div className="card-head"><div><h2>Add institute information</h2><p>Bring in your website or documents. You can review every answer before it is used.</p></div><span className="knowledge-step"><ShieldCheck size={15}/> You approve answers</span></div></div><div className="knowledge-import-grid"><div className="knowledge-import-option"><div className="knowledge-option-title"><span><Globe size={17}/></span><div><b>Import from website</b><small>We’ll collect useful details from your public pages.</small></div></div>
      <label>Website address</label><div className="knowledge-url"><input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.edu.in"/><button className="btn primary" disabled={pending||!url.trim()} onClick={()=>importSite()}><Globe size={15}/>{pending?'Importing…':'Import website'}</button></div>
      <small>Up to 8 public pages from the same website.</small></div><div className="knowledge-import-option"><div className="knowledge-option-title"><span><FileText size={17}/></span><div><b>Upload a document</b><small>Use an existing institute brochure or information file.</small></div></div>
      <div className="knowledge-upload-row"><label className="btn secondary knowledge-upload"><FileText size={16}/> {uploading?'Reading…':'Upload PDF / DOCX / TXT / MD / CSV'}<input type="file" accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,text/csv" onChange={upload} disabled={uploading||pending}/></label><small>PDF, DOCX, TXT, MD or CSV · Up to 5 MB. Scanned PDFs aren’t supported yet.</small></div></div></div>
      {error&&<p className="error" role="alert">{error}</p>}
    </section>
    <section className="card"><div className="card-head"><div><h2>Imported sources</h2><p>Manage the websites and documents your answers came from.</p></div><span className="badge neutral">{sources.length} sources</span></div>
      {sources.map(source=><div className="knowledge-source-row" key={source.id}><span>{source.type==='website'?<Globe size={17}/>:<FileText size={17}/>}</span><div><b>{source.name}</b><small>{source.url||'Uploaded document'} · {source.itemCount} entries{source.pageCount? ' · '+source.pageCount+' pages':''} · Updated {new Date(source.importedAt).toLocaleDateString()}</small></div>{source.url&&<button className="icon-btn" disabled={pending} aria-label="Re-import website source" title="Re-import website source" onClick={()=>importSite(source.url!)}><RefreshCw size={16}/></button>}<span className="badge neutral">{source.status==='needs_review'?'Needs review':'Reviewed'}</span><button className="icon-btn" aria-label="Delete source and entries" onClick={()=>start(async()=>{const r=await deleteKnowledgeSource(source.id);if(r.ok){onSaved(r.data);notify('Source and extracted entries deleted.');}else setError(r.error);})}><Trash2 size={16}/></button></div>)}
      {!sources.length&&<p className="empty">No imported sources yet.</p>}
    </section>
    <section className="card"><div className="card-head"><div><h2>Answers for your assistant</h2><p>Review and approve information before it can be used in suggested replies.</p></div><span className="badge neutral">{items.filter(item=>(item.status??(item.enabled?'approved':'pending'))==='pending').length} pending</span></div>
      <div className="knowledge-filters">{['All','Pending','Approved','Rejected'].map(f=><button key={f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>{f}</button>)}</div>
      {shown.map(item=>{const v=value(item),status=item.status??(item.enabled?'approved':'pending');return <article className="knowledge-item" key={item.id}>
        <div className="knowledge-item-top"><b>{item.category||'FAQ'} · {status}</b><small>{item.sourceName||'Added by your team'}</small></div>
        <label>Question<input value={v.question} onChange={e=>setEdits(old=>({...old,[item.id]:{...v,question:e.target.value}}))}/></label>
        <label>Suggested answer<textarea rows={3} value={v.answer} onChange={e=>setEdits(old=>({...old,[item.id]:{...v,answer:e.target.value}}))}/></label>
        <label>Category<select value={v.category} onChange={e=>setEdits(old=>({...old,[item.id]:{...v,category:e.target.value}}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <div className="knowledge-item-actions"><button className="btn secondary" disabled={pending} onClick={()=>decide(item,'save')}>Save edits</button>{status!=='approved'&&<button className="btn primary" disabled={pending} onClick={()=>decide(item,'approve')}><ShieldCheck size={15}/> Approve answer</button>}{status!=='rejected'&&<button className="btn secondary" disabled={pending} onClick={()=>decide(item,'reject')}><X size={15}/> Reject</button>}</div>
      </article>;})}
      {!items.length&&<p className="empty">No information added yet. Import your website or upload a document to get started.</p>}
    </section>
  </div>;
}
