import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BookOpen, MessageCircle, UsersRound, CalendarCheck, CheckCircle2, Sparkles, ChartNoAxesCombined, ShieldCheck, Building2, Workflow, GraduationCap } from 'lucide-react';
import { BRAND } from '@/lib/brand';

const features = [
  { icon: UsersRound, title: 'All enquiries in one place', text: 'Bring website, WhatsApp and team-entered enquiries into one organised admissions pipeline.' },
  { icon: MessageCircle, title: 'A shared conversation history', text: 'See what a student asked, what your team replied and what needs attention next.' },
  { icon: CalendarCheck, title: 'Follow-ups your team can track', text: 'Keep callbacks and next steps visible so interested students do not get forgotten.' },
  { icon: BookOpen, title: 'Course information at hand', text: 'Keep course details, fees, FAQs and admission information ready for consistent answers.' },
  { icon: Sparkles, title: 'AI-assisted replies', text: 'Prepare helpful reply drafts from your institute information. Your team stays in control.' },
  { icon: ChartNoAxesCombined, title: 'Admissions visibility', text: 'Understand enquiry activity, sources, team follow-through and progress in one dashboard.' },
];

const steps = [
  { n: '01', title: 'Bring enquiries together', text: 'Connect your enquiry channels and give your team one place to work.' },
  { n: '02', title: 'Respond with context', text: 'Keep student questions, course interests and conversations together.' },
  { n: '03', title: 'Follow up and move forward', text: 'Assign ownership, track the next step and see what needs attention.' },
];

export default function Welcome() {
 return <main className="marketing marketing-home">
  <header className="marketing-header">
   <Link className="marketing-brand" href="/"><span className="brand-mark"><Image src="/kursoflow-icon.png" alt="" width={38} height={38} priority /></span>{BRAND.name}</Link>
   <nav className="marketing-nav"><Link href="#features">Features</Link><Link href="#how-it-works">How it works</Link><Link href="#pricing">Pricing</Link><Link href="/login">Sign in</Link><Link className="btn primary" href="/login">Get started <ArrowRight size={16}/></Link></nav>
  </header>

  <section className="marketing-hero">
   <div className="marketing-hero-copy">
    <div className="marketing-kicker"><span className="marketing-kicker-dot"/> ADMISSIONS ENQUIRY MANAGEMENT FOR INDIAN INSTITUTES</div>
    <h1>More organised enquiries. <em>Better admission follow-ups.</em></h1>
    <p>KursoFlow helps coaching centres, colleges and training institutes manage student enquiries, WhatsApp conversations and admission follow-ups from one simple workspace.</p>
    <div className="marketing-actions"><Link className="btn primary" href="/login">Get started <ArrowRight size={17}/></Link><Link className="btn secondary" href="#how-it-works">See how it works</Link></div>
    <div className="marketing-proof"><span><CheckCircle2 size={15}/> Built for institute teams</span><span><CheckCircle2 size={15}/> Your team stays in control</span></div>
   </div>
   <div className="marketing-hero-panel">
    <div className="marketing-panel-top"><span><i/> INSTITUTE WORKSPACE</span><span>ADMISSIONS OVERVIEW</span></div>
    <div className="marketing-panel-title"><div><small>YOUR ADMISSIONS DESK</small><h2>Keep every enquiry moving.</h2></div><span className="marketing-live-pill">Live workspace</span></div>
    <div className="marketing-mini-stats"><article><small>New enquiries</small><b>24</b><span>From connected channels</span></article><article><small>Replies needed</small><b>08</b><span>Waiting for your team</span></article><article><small>Follow-ups due</small><b>05</b><span>Next steps to complete</span></article></div>
    <div className="marketing-inbox-preview"><div className="marketing-inbox-head"><b>Recent student enquiries</b><span>View all →</span></div><div className="marketing-inbox-row"><i>AS</i><div><b>Aarav Sharma</b><small>Interested in Data Analytics</small></div><em>New enquiry</em></div><div className="marketing-inbox-row"><i>PK</i><div><b>Priya Kumar</b><small>Asked about course fees</small></div><em className="due">Follow-up due</em></div><div className="marketing-inbox-row"><i>RM</i><div><b>Rohan Mehta</b><small>Needs a counselling callback</small></div><em>In progress</em></div></div>
    <div className="marketing-panel-foot"><ShieldCheck size={15}/> One organised view for your admissions team</div>
   </div>
  </section>

  <section className="marketing-audience"><span>MADE FOR TEAMS AT</span><b><GraduationCap/> Colleges</b><b><BookOpen/> Coaching centres</b><b><Building2/> Training institutes</b><b><Workflow/> Skill academies</b></section>

  <section id="features" className="marketing-section">
   <div className="marketing-section-heading"><div className="eyebrow">ONE WORKSPACE. LESS FOLLOW-UP CHAOS.</div><h2>From the first student enquiry to the next admission step.</h2><p>Stop juggling chats, notebooks and spreadsheets. Give your team a clear process to capture, respond and follow up.</p></div>
   <div className="marketing-features">{features.map(feature=><article className="card" key={feature.title}><span className="metric-icon blue"><feature.icon size={20}/></span><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
  </section>

  <section id="how-it-works" className="marketing-how">
   <div className="marketing-section-heading"><div className="eyebrow">HOW KURSOFLOW WORKS</div><h2>A simple process your whole team can follow.</h2><p>Keep every student conversation connected to an owner and a next step.</p></div>
   <div className="marketing-steps">{steps.map(step=><article key={step.n}><span>{step.n}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
  </section>

  <section className="marketing-benefit"><div><div className="eyebrow">BUILT FOR REAL ADMISSIONS WORK</div><h2>Spend less time chasing updates. More time helping students.</h2><p>Whether your team handles a few enquiries a day or manages busy admission seasons, KursoFlow gives everyone a shared picture of what has happened and what comes next.</p></div><ul><li><CheckCircle2/> Know who is handling each enquiry</li><li><CheckCircle2/> Keep WhatsApp and website enquiries organised</li><li><CheckCircle2/> Track callbacks and follow-up work</li><li><CheckCircle2/> Keep institute information ready for replies</li></ul></section>

  <section id="pricing" className="marketing-pricing">
   <div className="marketing-section-heading"><div className="eyebrow">SIMPLE, INSTITUTE-READY PRICING</div><h2>A plan that fits the way your institute works.</h2><p>Tell us about your team and enquiry volume. We will help you choose the right setup before you commit.</p></div>
   <div className="marketing-price-card"><div><span className="marketing-price-label">KURSOFLOW FOR INSTITUTES</span><h3>Let’s find the right plan for your team.</h3><p>Pricing depends on your team size, number of workspaces and the channels you want to connect. Contact us for current plan details in INR.</p><div className="marketing-price-points"><span><CheckCircle2/> Guided setup discussion</span><span><CheckCircle2/> Plan based on your institute needs</span><span><CheckCircle2/> Clear pricing before you proceed</span></div></div><Link className="btn primary" href="mailto:support@kurso.in?subject=KursoFlow%20pricing%20enquiry">Ask about pricing <ArrowRight size={17}/></Link></div>
  </section>

  <section className="marketing-faq"><div className="marketing-section-heading"><div className="eyebrow">COMMON QUESTIONS</div><h2>Is KursoFlow right for your institute?</h2></div><div className="marketing-faq-list"><article><h3>Who can use KursoFlow?</h3><p>Coaching centres, colleges, training institutes and education teams that handle student enquiries and admissions follow-ups.</p></article><article><h3>Does it replace WhatsApp?</h3><p>No. KursoFlow helps your team manage connected WhatsApp conversations alongside other enquiries in an organised workspace.</p></article><article><h3>Does AI send replies automatically?</h3><p>AI can help prepare reply drafts using your institute information. Your team reviews and controls what gets sent.</p></article><article><h3>How do we get pricing?</h3><p>Write to <a href="mailto:support@kurso.in">support@kurso.in</a> with your institute name and team requirements. We will share the applicable plan details.</p></article></div></section>

  <section className="marketing-cta"><div><h2>Ready to bring your admissions work into one place?</h2><p>Start setting up your institute workspace with KursoFlow.</p></div><Link className="btn primary" href="/login">Get started <ArrowRight size={17}/></Link></section>
  <footer><span>© {new Date().getFullYear()} {BRAND.name}</span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/enquire">Public enquiry form</Link><a href="mailto:support@kurso.in">support@kurso.in</a></footer>
 </main>;
}
