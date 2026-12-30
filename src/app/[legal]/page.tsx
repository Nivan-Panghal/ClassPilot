import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Legal information | ' + BRAND.name,
  description: 'Draft privacy policy and terms of service for KursoFlow.',
  robots: { index: false, follow: false },
};

const updated = '30 December 2026';

function DraftNotice() {
  return <aside className="legal-notice" role="note">
    <strong>Draft for review</strong>
    <p>This document is a working draft and is not yet a final legal notice. KursoFlow must complete its provider, business, jurisdiction, retention and commercial details and obtain an appropriate legal review before accepting customers or personal data.</p>
  </aside>;
}

function PrivacyPolicy() {
  return <>
    <p className="legal-updated"><strong>Last updated:</strong> {updated}</p>
    <DraftNotice />
    <p>This draft explains how KursoFlow (the “Service”) may handle information when education and training institutes use the admissions workspace at <a href="https://flow.kurso.in">flow.kurso.in</a>. The institute that creates a workspace is responsible for deciding what enquiry and student information it submits and for providing any notices and obtaining any permissions required for its use of the Service.</p>
    <h2>1. Information the Service may process</h2>
    <ul>
      <li><strong>Account and team information:</strong> names, email addresses, authentication identifiers, roles, invitations and workspace membership details.</li>
      <li><strong>Admissions enquiries:</strong> details submitted through institute enquiry forms or entered by authorised team members, which may include a person&apos;s name, contact details, course interests, messages and follow-up history.</li>
      <li><strong>Communications:</strong> WhatsApp message content, delivery events and related identifiers when an institute connects and uses its own WhatsApp Business account.</li>
      <li><strong>Workspace content:</strong> institute-provided programmes, FAQs, knowledge materials, notes, lead records and operational settings.</li>
      <li><strong>Technical and security data:</strong> session and cookie data, request metadata, logs and information used to protect accounts, prevent abuse and troubleshoot the Service.</li>
    </ul>
    <h2>2. How information is used</h2>
    <p>Information is used to provide and maintain workspace features, authenticate users, route enquiries to the correct institute, support team collaboration, manage follow-ups, deliver connected communications, generate AI-assisted drafts when enabled, protect the Service and respond to support requests.</p>
    <h2>3. AI-assisted features</h2>
    <p>When an institute uses AI features, relevant prompts and workspace content may be sent to the AI service provider configured for the Service to generate a response or draft. AI output can be inaccurate or incomplete and must be reviewed by an authorised person before it is used. Institutes should not submit sensitive information unless they have a lawful basis and have reviewed the applicable provider terms and settings. The exact AI provider, model, processing locations and retention settings must be confirmed and disclosed before launch.</p>
    <h2>4. Service providers and integrations</h2>
    <p>The Service relies on infrastructure and integration providers, which may include Supabase for authentication and data infrastructure, Meta for WhatsApp connectivity, and a configured AI provider for AI features. These providers process information as needed to deliver their services under their own terms and privacy documentation. The final list of providers, purposes, data locations and applicable agreements must be published before launch. KursoFlow does not ask users to send passwords or authentication codes to support.</p>
    <h2>5. Institute responsibilities and individual enquiries</h2>
    <p>An institute controls the admissions information it places in its workspace and is responsible for its collection, accuracy, notices, permissions, lawful use and responses to individuals. Individuals with questions about an institute&apos;s admissions enquiry should normally contact that institute directly. KursoFlow may assist the institute in operating the Service.</p>
    <h2>6. Cookies and security</h2>
    <p>The Service uses session cookies and related technical mechanisms to keep users signed in and protect authenticated requests. Security measures include access controls, tenant separation, protected sessions and safeguards for connected credentials. No internet service can guarantee absolute security; users should protect their accounts and promptly report suspected unauthorised access.</p>
    <h2>7. Retention and deletion</h2>
    <p>Information is retained for as long as needed to provide the Service, meet the institute&apos;s instructions, protect the Service and satisfy applicable obligations. Workspace retention settings and scheduled cleanup features may apply to certain operational records. Exact default periods, backup expiry, deletion timelines and treatment of provider-held copies must be confirmed and published before launch. Deleting a workspace record may not immediately delete copies held in backups or by an integration provider.</p>
    <h2>8. International processing</h2>
    <p>Infrastructure and integration providers may process information in countries other than the user&apos;s country. The locations and transfer safeguards depend on the providers and project configuration and must be confirmed before launch.</p>
    <h2>9. Privacy requests</h2>
    <p>For an admissions record held by an institute, contact that institute first. For account or Service-level privacy questions, contact <a href="mailto:support@kurso.in">support@kurso.in</a>. The final process for identity verification, requests, complaints and applicable response timelines must be confirmed before launch.</p>
    <h2>10. Children and student information</h2>
    <p>Institutes may receive enquiries involving students who are minors. Institutes must ensure they have the authority, notices and permissions required before submitting or using a minor&apos;s information. KursoFlow should not be used to collect information from children directly unless the relevant legal requirements and safeguards have been reviewed and implemented. The Service&apos;s age-related controls and handling process must be finalised before onboarding institutes that serve minors.</p>
    <h2>11. Changes and contact</h2>
    <p>This draft may be updated as the Service and its providers change. Material changes should be reflected in a dated published policy. Contact: <a href="mailto:support@kurso.in">support@kurso.in</a>.</p>
  </>;
}

function TermsOfService() {
  return <>
    <p className="legal-updated"><strong>Last updated:</strong> {updated}</p>
    <DraftNotice />
    <p>These draft terms describe proposed conditions for using KursoFlow, an admissions enquiry and follow-up workspace for education and training institutes (the “Service”). By accessing or using the Service, an institute and its authorised users would agree to the final terms once they are published and accepted.</p>
    <h2>1. Accounts and authority</h2>
    <p>An institute must provide accurate account information, keep sign-in credentials secure and ensure each team member has an authorised account and appropriate role. The institute is responsible for activity performed through its accounts and for promptly removing access that is no longer needed.</p>
    <h2>2. Permitted use</h2>
    <p>The Service may be used to manage legitimate education and training enquiries, institute knowledge, team workflows and related communications. Users must comply with applicable laws, respect individuals&apos; rights and use connected channels only where they have the required authority and permissions.</p>
    <h2>3. Institute content and responsibilities</h2>
    <p>The institute retains responsibility for the content and personal information it submits, including admissions records, uploaded materials, messages and contact lists. The institute must have the rights and lawful basis needed to use that content and must provide required notices and obtain required permissions. Do not upload unlawful, misleading, harmful or unauthorised content.</p>
    <h2>4. WhatsApp and third-party services</h2>
    <p>WhatsApp functionality depends on an institute&apos;s own eligible Meta/WhatsApp Business setup and the availability and rules of the relevant provider. Provider terms, templates, messaging windows, fees, approvals and delivery limits apply separately. KursoFlow cannot guarantee provider approval, message delivery or uninterrupted third-party availability.</p>
    <h2>5. AI features</h2>
    <p>AI-generated suggestions are assistive only. They may be inaccurate, incomplete or unsuitable and are not a substitute for human review. The institute is responsible for reviewing and approving messages, decisions and other outputs before use. Do not rely on AI output as legal, medical, financial or other professional advice.</p>
    <h2>6. Acceptable use and security</h2>
    <p>Users must not attempt to access another institute&apos;s data, bypass access controls, interfere with the Service, probe or disrupt infrastructure, send spam, misuse personal information or use the Service for unlawful or deceptive activity. Suspected security issues should be reported to <a href="mailto:support@kurso.in">support@kurso.in</a>.</p>
    <h2>7. Availability and changes</h2>
    <p>The Service may be updated, changed or temporarily unavailable for maintenance, security or provider-related reasons. Features may change as the product develops. No uptime commitment or service-level agreement is offered by this draft.</p>
    <h2>8. Fees and cancellation</h2>
    <p>Pricing, taxes, billing cycles, payment methods, renewals, refunds, cancellation and any trial conditions must be stated in a separate published commercial schedule before paid subscriptions are offered. No fee or payment obligation is created by this draft alone.</p>
    <h2>9. Suspension and termination</h2>
    <p>Access may be restricted where reasonably necessary to protect users, investigate suspected abuse, comply with law or address a material breach. The final terms must explain notice, appeal, data export and deletion arrangements before launch.</p>
    <h2>10. Disclaimers and liability</h2>
    <p>The Service is provided subject to the final terms and applicable law. The final version must specify appropriate warranties, exclusions, liability limits and non-excludable consumer or statutory rights. No limitation in this draft is intended to remove a right that cannot lawfully be excluded.</p>
    <h2>11. Governing law and disputes</h2>
    <p>The applicable contracting entity, governing law, courts and dispute process have not yet been specified. These details must be completed and reviewed before these terms are published as binding terms.</p>
    <h2>12. Contact</h2>
    <p>For questions about these draft terms, contact <a href="mailto:support@kurso.in">support@kurso.in</a>.</p>
  </>;
}

export default async function Legal({ params }: { params: Promise<{ legal: string }> }) {
  const { legal } = await params;
  if (!['privacy', 'terms'].includes(legal)) notFound();
  const isPrivacy = legal === 'privacy';
  return <main className="legal-page">
    <div className="legal-shell">
      <header className="legal-header">
        <Link className="legal-brand" href="/welcome" aria-label={BRAND.name + ' home'}>
          <span className="legal-brand-mark"><Image src="/kursoflow-icon.png" alt="" width={34} height={34} /></span>
          <span>{BRAND.name}</span>
        </Link>
        <nav aria-label="Legal navigation">
          <Link href="/privacy" aria-current={isPrivacy ? 'page' : undefined}>Privacy</Link>
          <Link href="/terms" aria-current={!isPrivacy ? 'page' : undefined}>Terms</Link>
        </nav>
      </header>
      <article className="legal-document">
        <div className="legal-heading">
          <p className="eyebrow">{BRAND.name} <span> / LEGAL</span></p>
          <h1>{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</h1>
          <p className="legal-intro">{isPrivacy ? 'Understand what information KursoFlow handles and how it is used to provide the service.' : 'The proposed terms for using KursoFlow across your institute and team.'}</p>
        </div>
        <div className="legal-content">
          {isPrivacy ? <PrivacyPolicy /> : <TermsOfService />}
        </div>
        <footer className="legal-footer">
          <span>Questions? <a href="mailto:support@kurso.in">support@kurso.in</a></span>
          <Link href="/welcome">Back to KursoFlow <span aria-hidden="true">→</span></Link>
        </footer>
      </article>
      <p className="legal-copyright">© {new Date().getFullYear()} {BRAND.name}</p>
    </div>
  </main>;
}
