import Link from 'next/link';
import { ArrowRight, BookOpen, MessageCircle, UsersRound, CalendarCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { BRAND } from '@/lib/brand';

const features = [
  { icon: UsersRound, title: 'Every enquiry, in one place', text: 'Bring website, WhatsApp and referral enquiries into one clear view.' },
  { icon: MessageCircle, title: 'Conversations that stay organised', text: 'Give your team a shared place to reply and keep the context together.' },
  { icon: CalendarCheck, title: 'Follow-ups that do not get missed', text: 'Know what needs attention today and what the next step should be.' },
  { icon: BookOpen, title: 'Answers your team can trust', text: 'Keep course details, fees and admission information ready for helpful replies.' },
  { icon: Sparkles, title: 'Helpful AI, with your team in control', text: 'Draft replies using your institute information. Your team reviews before sending.' },
  { icon: CheckCircle2, title: 'A clearer view of progress', text: 'Understand enquiry sources, team activity and admission outcomes.' },
];

export default function Welcome() {
 return <main className="marketing marketing-home">
  <header>
   <Link className="marketing-brand" href="/welcome"><span className="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M8 7v18M24 7 9 18m6-5 10 12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 7h4v4" stroke="#BCE8D5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>{BRAND.name}</Link>
   <nav className="marketing-nav"><Link href="#features">Features</Link><Link href="#how-it-works">How it works</Link><Link href="/login">Sign in</Link><Link className="btn primary" href="/login">Get started <ArrowRight size={16}/></Link></nav>
  </header>
  <section className="marketing-hero">
   <div className="marketing-kicker"><span className="marketing-kicker-dot"/> MADE FOR EDUCATION TEAMS</div>
   <h1>Turn every enquiry into a <em>clear next step.</em></h1>
   <p>{BRAND.description} Bring conversations, follow-ups and admissions progress together—without adding another complicated system to your team’s day.</p>
   <div className="marketing-actions"><Link className="btn primary" href="/login">Get started <ArrowRight size={17}/></Link><Link className="btn secondary" href="#features">Explore features</Link></div>
   <div className="marketing-proof"><span><CheckCircle2 size={15}/> Your institute, your workspace</span><span><CheckCircle2 size={15}/> Your WhatsApp number</span><span><CheckCircle2 size={15}/> Your team stays in control</span></div>
  </section>
  <section className="marketing-visual" aria-label="Product overview">
   <div className="marketing-window">
    <div className="marketing-window-bar"><span/><span/><span/><b>Admissions overview</b></div>
    <div className="marketing-window-content">
     <div className="marketing-window-sidebar"><b>{BRAND.name}</b><i/><i/><i/><i/><i/></div>
     <div className="marketing-window-main">
      <div className="marketing-window-title"><div><small>YOUR INSTITUTE</small><h2>Good morning. Here is your day.</h2></div><span>Today</span></div>
      <div className="marketing-stat-row"><article><small>New enquiries</small><b>24</b><i>Across your channels</i></article><article><small>Messages to reply</small><b>8</b><i>Ready for your team</i></article><article><small>Follow-ups due</small><b>5</b><i>Today and overdue</i></article></div>
      <div className="marketing-window-lower"><div><b>Recent enquiries</b><span/><span/><span/></div><div><b>Today’s follow-ups</b><span/><span/><span/></div></div>
     </div>
    </div>
   </div>
   <p className="marketing-visual-note">Illustrative workspace preview — a calmer way to guide students from first question to admission.</p>
  </section>
  <section id="features" className="marketing-section">
   <div className="marketing-section-heading"><div className="eyebrow">ONE CONNECTED WORKSPACE</div><h2>Everything your admissions team needs to stay on top of.</h2><p>Simple tools that work together, so your team can focus on helping students find the right next step.</p></div>
   <div className="marketing-features">{features.map(feature=><article className="card" key={feature.title}><span className="metric-icon blue"><feature.icon size={20}/></span><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
  </section>
  <section id="how-it-works" className="marketing-how">
   <div><div className="eyebrow">SIMPLE BY DESIGN</div><h2>From first hello to a confident decision.</h2><p>Give every enquiry a clear owner, every conversation useful context and every follow-up a place on the day’s list.</p></div>
   <ol><li><b>Capture</b><span>Collect enquiries from your website, WhatsApp and team.</span></li><li><b>Connect</b><span>Understand what each student needs and respond with confidence.</span></li><li><b>Follow through</b><span>Keep the next step visible until the student has a clear outcome.</span></li></ol>
  </section>
  <section className="marketing-cta"><div><h2>Make every enquiry feel looked after.</h2><p>Set up a private workspace for your institute and bring your team together.</p></div><Link className="btn primary" href="/login">Get started <ArrowRight size={17}/></Link></section>
  <footer><span>© {new Date().getFullYear()} {BRAND.name}</span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/enquire">Public enquiry form</Link></footer>
 </main>;
}
