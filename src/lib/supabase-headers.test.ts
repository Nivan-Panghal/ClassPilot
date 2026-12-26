import { describe, expect, it } from 'vitest';
import { buildSupabaseAdminHeaders, buildSupabaseHeaders } from './supabase-headers';

describe('Supabase API headers', () => {
  it('sends a modern secret key only as the apikey header', () => {
    expect(buildSupabaseAdminHeaders('sb_secret_example')).toEqual({
      apikey: 'sb_secret_example',
    });
  });

  it('keeps compatibility with a legacy service-role JWT', () => {
    expect(buildSupabaseAdminHeaders('eyJlegacy-service-role')).toEqual({
      apikey: 'eyJlegacy-service-role',
      Authorization: 'Bearer eyJlegacy-service-role',
    });
  });

  it('uses a real user access token for authenticated requests', () => {
    expect(buildSupabaseHeaders('sb_publishable_example', 'user-access-token')).toEqual({
      apikey: 'sb_publishable_example',
      Authorization: 'Bearer user-access-token',
    });
  });
});
