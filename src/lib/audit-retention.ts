import 'server-only';
import { buildSupabaseAdminHeaders } from '@/lib/supabase-headers';

export async function pruneAllOrganizationAuditHistory() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  // Prefer the modern opaque secret API key. The Supabase API gateway maps it
  // to service_role; buildSupabaseAdminHeaders sends it only as apikey.
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('SUPABASE_SECRET_KEY is required for scheduled audit retention.');

  const response = await fetch(url + '/rest/v1/rpc/classpilot_prune_audit_history', {
    method: 'POST',
    headers: { ...buildSupabaseAdminHeaders(key), 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Audit retention RPC failed (' + response.status + ').');
  const rows = await response.json() as Array<{ organizations_processed: number; events_removed: number }>;
  return rows?.[0] ?? { organizations_processed: 0, events_removed: 0 };
}
