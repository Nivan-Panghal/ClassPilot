import 'server-only';

type PublicInstituteInfo = {
  organization_id: string;
  organization_name: string;
  programs: string[];
};

function supabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Server-side Supabase access is not configured.');
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  // New sb_secret keys are opaque API keys, not JWTs. The legacy service-role
  // fallback is a JWT and therefore still needs the Authorization header.
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  return { url, headers };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { url, headers } = supabaseConfig();
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST', headers, body: JSON.stringify(args), cache: 'no-store',
  });
  if (!response.ok) throw new Error('Public enquiry service unavailable.');
  return response.json() as Promise<T>;
}

export async function getPublicInstituteInfo(organizationId: string): Promise<PublicInstituteInfo | null> {
  const rows = await rpc<PublicInstituteInfo[]>('classpilot_public_institute_info', { target_organization: organizationId });
  return Array.isArray(rows) ? rows[0] ?? null : null;
}

export async function submitPublicEnquiry(input: {
  organizationId: string; rateLimitKey: string; name: string; email: string; program: string; message: string;
}): Promise<'accepted' | 'rate_limited' | 'not_found'> {
  return rpc<'accepted' | 'rate_limited' | 'not_found'>('classpilot_submit_public_enquiry', {
    target_organization: input.organizationId, rate_limit_key: input.rateLimitKey,
    lead_name: input.name, lead_email: input.email, lead_program: input.program, lead_message: input.message,
  });
}
