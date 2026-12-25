'use client';

import { useCallback, useEffect, useState, useTransition, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, MessageCircle, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { connectWhatsAppBusiness, disconnectWhatsAppBusiness, listWhatsAppConnections } from '@/app/whatsapp-actions';

type Connection={id:string;wabaId:string;phoneNumberId:string;displayPhoneNumber:string;verifiedName:string;status:string;tokenExpiresAt:string|null};

export function WhatsAppConnections() {
  const [connections,setConnections]=useState<Connection[]>([]);
  const [wabaId,setWabaId]=useState('');
  const [phoneNumberId,setPhoneNumberId]=useState('');
  const [accessToken,setAccessToken]=useState('');
  const [showToken,setShowToken]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [pending,start]=useTransition();

  const refresh=useCallback(async()=>{
    const result=await listWhatsAppConnections();
    if(result.ok) setConnections(result.connections as Connection[]);
    else setError(result.error);
  },[]);
  useEffect(()=>{\n    let active=true;\n    void listWhatsAppConnections().then(result=>{\n      if(!active) return;\n      if(result.ok) setConnections(result.connections as Connection[]);\n      else setError(result.error);\n    });\n    return ()=>{active=false;};\n  },[]);

  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError('');setNotice('');
    start(async()=>{
      const result=await connectWhatsAppBusiness({wabaId,phoneNumberId,accessToken});
      setAccessToken('');
      setShowToken(false);
      if(!result.ok){setError(result.error);return;}
      setNotice(result.message);setWabaId('');setPhoneNumberId('');
      await refresh();
    });
  }

  function disconnect(id:string) {
    if(!window.confirm('Remove this number from ClassPilot? This will stop ClassPilot from using it.')) return;
    setError('');setNotice('');
    start(async()=>{
      const result=await disconnectWhatsAppBusiness(id);
      if(!result.ok){setError(result.error);return;}
      setNotice(result.message);await refresh();
    });
  }

  return <section className="card settings-card whatsapp-connections">
    <div className="card-head"><div><h2>WhatsApp Business connections</h2><p>Connect a number owned by this institute. Credentials are verified with Meta and encrypted before storage.</p></div><span className="metric-icon blue"><MessageCircle size={20}/></span></div>
    <div className="info-note"><ShieldCheck size={16}/> Only institute owners and admins can manage connections. Access tokens are never displayed after submission.</div>
    {connections.map(connection=><div className="record-row" key={connection.id}>
      <div><h3>{connection.verifiedName||'WhatsApp Business'} · {connection.displayPhoneNumber||connection.phoneNumberId}</h3><p>WABA {connection.wabaId} · Phone ID {connection.phoneNumberId} · {connection.status}</p>{connection.tokenExpiresAt&&<small>Token expiry: {new Date(connection.tokenExpiresAt).toLocaleString()}</small>}</div>
      <button className="btn secondary" disabled={pending||connection.status!=='active'} onClick={()=>disconnect(connection.phoneNumberId)}><Trash2 size={15}/> Remove</button>
    </div>)}
    {!connections.length&&<p className="empty">No institute WhatsApp numbers are connected yet.</p>}
    <form className="whatsapp-connect-form" onSubmit={submit}>
      <h3><Plus size={17}/> Connect a WhatsApp number</h3>
      <label>WhatsApp Business Account ID<input inputMode="numeric" autoComplete="off" value={wabaId} onChange={e=>setWabaId(e.target.value)} required maxLength={32} pattern="[0-9]{5,32}"/></label>
      <label>Phone-number ID<input inputMode="numeric" autoComplete="off" value={phoneNumberId} onChange={e=>setPhoneNumberId(e.target.value)} required maxLength={32} pattern="[0-9]{5,32}"/></label>
      <label>Meta access token<div className="whatsapp-token-field"><input type={showToken?'text':'password'} autoComplete="off" spellCheck={false} value={accessToken} onChange={e=>setAccessToken(e.target.value)} required minLength={20} maxLength={4096}/><button type="button" className="icon-btn" aria-label={showToken?'Hide token':'Show token'} onClick={()=>setShowToken(value=>!value)}>{showToken?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
      <p className="form-note">The token is sent to the server for verification and encryption. It is not saved in browser storage or returned to the page. Use a dedicated Meta system-user token with only the required WhatsApp permissions.</p>
      {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success-message" role="status"><CheckCircle2 size={16}/>{notice}</p>}
      <button className="btn primary" disabled={pending}>{pending?'Verifying with Meta…':'Verify and connect'}</button>
    </form>
  </section>;
}
