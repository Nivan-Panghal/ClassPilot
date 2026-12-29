import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Legal({params}:{params:Promise<{legal:string}>}) {
  const {legal}=await params;
  if(!['privacy','terms'].includes(legal)) notFound();
  return <main className="enquiry-page"><section className="card enquiry-form"><h1>{legal==='privacy'?'Privacy policy':'Terms of service'}</h1><p>Placeholder for founder and legal review. This document is not ready for public use.</p><Link className="btn secondary" href="/welcome">Back to {BRAND.name}</Link></section></main>;
}
