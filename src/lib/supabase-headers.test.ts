import { describe, expect, it } from 'vitest';
import { buildSupabaseHeaders } from './supabase-headers';

describe('Supabase API request headers', () => {
  it('sends a secret API key only in the apikey header for server admin calls', () => {
    expect(buildSupabaseHeaders('sb_secret_test')).toEqual({
      apikey: 'sb_secret_test',
    });
  });

  it('sends the publishable key and the real user JWT in separate headers', () => {
    expect(buildSupabaseHeaders('sb_publishable_test', 'user.jwt.token')).toEqual({
      apikey: 'sb_publishable_test',
      Authorization: 'Bearer user.jwt.token',
    });
  });

  it('never turns an empty token into a bearer credential', () => {
    expect(buildSupabaseHeaders('sb_secret_test', '')).toEqual({
      apikey: 'sb_secret_test',
    });
  });
});
