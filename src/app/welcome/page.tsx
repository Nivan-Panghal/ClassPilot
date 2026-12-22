import Link from 'next/link';
import { ArrowRight, BookOpen, Inbox, UsersRound } from 'lucide-react';
export default function Welcome() {
  return <main className="marketing"><header><Link className="marketing-brand" href="/welcome">ClassPilot</Link><Link className="btn secondary" href="/">Open local workspace</Link></header>
    <section className="marketing-hero"><div className="eyebrow"><span className="live-dot"/> INSTITUTE ENQUIRIES</div><h1>From first enquiry to the next follow-up.</h1><p>Give your admissions team one place to capture interest, track conversations and plan the next step for each prospective student.</p><Link className="btn primary" href="/">Explore workspace <ArrowRight size={17}/></Link></section>
    <section className="marketing-features">{[{icon:UsersRound,title:'Lead management',text:'Track prospective students through your admissions pipeline.'},{icon:Inbox,title:'Shared inbox',text:'Review conversations and keep follow-ups organized.'},{icon:BookOpen,title:'Institute knowledge',text:'Maintain program details and approved answers in one place.'}].map(f=><article className="card" key={f.title}><span className="metric-icon blue"><f.icon size={20}/></span><h2>{f.title}</h2><p>{f.text}</p></article>)}</section>
    <footer><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/enquire">Enquire</Link></footer>
  </main>;
}
