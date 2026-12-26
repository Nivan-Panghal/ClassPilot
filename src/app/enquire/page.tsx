import { BRAND } from '@/lib/brand';
export default function EnquireIndex() {
  return <main className="enquiry-page"><section className="card enquiry-form">
    <div className="eyebrow">{BRAND.name.toUpperCase()}</div><h1>Institute enquiry form</h1>
    <p>Each institute has its own secure enquiry link. Please open the link shared by the institute you want to contact.</p>
  </section></main>;
}
