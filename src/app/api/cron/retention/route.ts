import {NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {pruneAllOrganizationAuditHistory} from '@/lib/audit-retention';

export const dynamic='force-dynamic';
export const runtime='nodejs';

function authorized(request:NextRequest){
  const secret=process.env.CRON_SECRET||'';
  const supplied=request.headers.get('authorization')?.replace(/^Bearer\\s+/i,'')||'';
  if(secret.length<32||supplied.length!==secret.length)return false;
  return timingSafeEqual(Buffer.from(supplied),Buffer.from(secret));
}

export async function GET(request:NextRequest){
  if(!authorized(request))return NextResponse.json({error:'Unauthorized'},{status:401});
  try{
    const result=await pruneAllOrganizationAuditHistory();
    return NextResponse.json({ok:true,...result});
  }catch{
    return NextResponse.json({error:'Could not run scheduled audit retention.'},{status:503});
  }
}
