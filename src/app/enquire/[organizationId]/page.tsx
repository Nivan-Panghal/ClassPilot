import { notFound } from 'next/navigation';
import { EnquiryForm } from '@/components/enquiry-form';
import { getPublicInstituteInfo } from '@/lib/public-enquiry';

export const dynamic = 'force-dynamic';

export default async function PublicInstituteEnquiry({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) notFound();
  let institute: Awaited<ReturnType<typeof getPublicInstituteInfo>>;
  try {
    institute = await getPublicInstituteInfo(organizationId);
  } catch {
    notFound();
  }
  if (!institute) notFound();
  return <EnquiryForm organizationId={institute.organization_id} name={institute.organization_name} programs={institute.programs ?? []}/>;
}
