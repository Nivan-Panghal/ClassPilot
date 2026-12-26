import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { pruneAllOrganizationAuditHistory } from './audit-retention';

describe('automated audit retention RPC', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('uses SUPABASE_SECRET_KEY as an API key, never as a bearer JWT', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co/');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_modern');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'legacy_should_not_win');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ organizations_processed: 3, events_removed: 12 }],
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(pruneAllOrganizationAuditHistory()).resolves.toEqual({
      organizations_processed: 3,
      events_removed: 12,
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://project.supabase.co/rest/v1/rpc/classpilot_prune_audit_history');
    expect((options.headers as Record<string, string>).apikey).toBe('sb_secret_modern');
    expect((options.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('supports the legacy service-role JWT only as a migration fallback', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'eyJlegacy');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal('fetch', fetchMock);

    await pruneAllOrganizationAuditHistory();

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Record<string, string>).apikey).toBe('eyJlegacy');
    expect((options.headers as Record<string, string>).Authorization).toBe('Bearer eyJlegacy');
  });

  it('fails with a clear configuration error when no admin key exists', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    await expect(pruneAllOrganizationAuditHistory()).rejects.toThrow('SUPABASE_SECRET_KEY is required');
  });
});
