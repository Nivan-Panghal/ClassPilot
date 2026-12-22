import { readWorkspace } from '@/lib/store';
import { EnquiryForm } from '@/components/enquiry-form';
export const dynamic='force-dynamic';
export default function Enquire() {
  const data=readWorkspace();
  return <EnquiryForm name={data.org.name} programs={data.programs.map(p=>p.name)}/>;
}
