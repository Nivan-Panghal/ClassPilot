import { readWorkspace } from '@/lib/store';
import { EnquiryForm } from '@/components/enquiry-form';
import { redirect } from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Enquire() {
  const data=await readWorkspace();
  if(!data.org.name) redirect('/start');
  return <EnquiryForm name={data.org.name} programs={data.programs.map(p=>p.name)}/>;
}
