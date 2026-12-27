'use client';

import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, MessageCircle, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { connectWhatsAppBusiness, disconnectWhatsAppBusiness, listWhatsAppConnections, refreshWhatsAppConnectionHealth } from '@/app/whatsapp-actions';

type Connection={id:string;wabaId:string;phoneNumberId:string;displayPhoneNumber:string;verifiedName:string;status:string;tokenExpiresAt:string|null};
type Health={status:'connected'|'needs_attention'|'disconnected';checkedAt:string;detail:string;qualityRating?:string;displayPhoneNumber?:string;verifiedName?:string};

export function WhatsAppConnections() {
  const [connections,setConnections]=useState<Connection[]>([]);
  const [health,setHealth]=useState<Record<string,Health>>({});
  const [checking,setChecking]=useState('');
  const [wabaId,setWabaId]=useState('');
  const [phoneNumberId,setPhoneNumberId]=useState('');
  const [accessToken,setAccessToken]=useState('');
  const [showToken,setShowToken]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [pending,start]=useTransition();

  async function refresh() {
    const result=await listWhatsAppConnections();
    if(result.ok) setConnections(result.connections as Connection[]);
    else setError(result.error);
  }
  useEffect(()=>{
    let active=true;
    void listWhatsAppConnections().then(result=>{
      if(!active) return;
      if(result.ok) setConnections(result.connections as Connection[]);
      else setError(result.error);
    });
    return ()=>{active=false;};
  },[]);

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

  async function checkHealth(id:string) {
    setChecking(id);setError('');
    const result=await refreshWhatsAppConnectionHealth(id);
    if(result.ok) setHealth(previous=>({...previous,[id]:result.health as Health}));
    else setError(result.error);
    setChecking('');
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
    <div className="info-note"><ShieldCheck size={16}/> Only institute owners and admins can manage connections. Access tokens are never displayed after submission. Use Check health to verify the saved token and phone number directly with Meta.</div>
    {connections.map(connection=>{
      const checked=health[connection.id];
      return <div className="record-row whatsapp-connection-row" key={connection.id}>
        <div className="whatsapp-connection-details">
          <h3>{connection.verifiedName||'WhatsApp Business'} · {connection.displayPhoneNumber||connection.phoneNumberId}</h3>
          <p>WABA {connection.wabaId} · Phone ID {connection.phoneNumberId}</p>
          <div className="whatsapp-health-line">
            <span className={connection.status==='active'?'whatsapp-status-active':'whatsapp-status-offline'}><i/>{connection.status==='active'?'Saved as active':'Disconnected'}</span>
            {checked&&<span className={checked.status==='connected'?'whatsapp-status-active':'whatsapp-status-warning'}><i/>{checked.status==='connected'?'Meta connected':checked.status==='disconnected'?'Disconnected':'Needs attention'}</span>}
            {checked?.qualityRating&&<small>Quality: {checked.qualityRating}</small>}
          </div>
          {checked&&<small>{checked.detail} Checked {new Date(checked.checkedAt).toLocaleString()}</small>}
          {connection.tokenExpiresAt&&<small>Token expiry: {new Date(connection.tokenExpiresAt).toLocaleString()}</small>}
        </div>
        <div className="whatsapp-connection-actions">
          <button className="btn secondary" disabled={checking===connection.phoneNumberId||connection.status!=='active'} onClick={()=>void checkHealth(connection.phoneNumberId)}><RefreshCw size={15}/> {checking===connection.phoneNumberId?'Checking…':'Check health'}</button>
          <button className="btn secondary" disabled={pending||connection.status!=='active'} onClick={()=>disconnect(connection.phoneNumberId)}><Trash2 size={15}/> Remove</button>
        </div>
      </div>;
    })}
    {!connections.length&&<p className="empty">No institute WhatsApp numbers are connected yet.</p>}
    <form className="whatsapp-connect-form" onSubmit={submit} autoComplete="off">
      <h3><Plus size={17}/> Connect a WhatsApp number</h3>
      <label>WhatsApp Business Account ID<input name="meta-whatsapp-business-account-id" inputMode="numeric" autoComplete="off" data-1p-ignore="true" data-lpignore="true" value={wabaId} onChange={e=>setWabaId(e.target.value)} required maxLength={32} pattern="[0-9]{5,32}"/></label>
      <label>Phone-number ID<input name="meta-whatsapp-phone-number-id" inputMode="numeric" autoComplete="off" data-1p-ignore="true" data-lpignore="true" value={phoneNumberId} onChange={e=>setPhoneNumberId(e.target.value)} required maxLength={32} pattern="[0-9]{5,32}"/></label>
      <label>Meta access token<div className="whatsapp-token-field"><input name="meta-whatsapp-access-token" type={showToken?'text':'password'} autoComplete="new-password" data-1p-ignore="true" data-lpignore="true" spellCheck={false} value={accessToken} onChange={e=>setAccessToken(e.target.value)} required minLength={20} maxLength={4096}/><button type="button" className="icon-btn" aria-label={showToken?'Hide token':'Show token'} onClick={()=>setShowToken(value=>!value)}>{showToken?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
      <p className="form-note">The token is sent to the server for verification and encryption. It is not saved in browser storage or returned to the page. Use a dedicated Meta system-user token with only the required WhatsApp permissions.</p>
      {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success-message" role="status"><CheckCircle2 size={16}/>{notice}</p>}
      <button className="btn primary" disabled={pending}>{pending?'Verifying with Meta…':'Verify and connect'}</button>
    </form>
  </section>;
}
