export function buildSupabaseHeaders(apiKey: string, userAccessToken?: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  // New sb_publishable_ and sb_secret_ keys are opaque API keys, not JWTs.
  // Only a real Supabase Auth access token belongs in Authorization.
  if (userAccessToken) headers.Authorization = `Bearer ${userAccessToken}`;
  return headers;
}

/**
 * Build headers for a server-side Supabase admin request.
 * The API gateway maps sb_secret_ keys to the service_role Postgres role
 * and mints the short-lived JWT itself. Never send the opaque key as Bearer.
 * Legacy service_role JWTs remain supported during migration.
 */
export function buildSupabaseAdminHeaders(apiKey: string): Record<string, string> {
  return buildSupabaseHeaders(apiKey, apiKey.startsWith('sb_secret_') ? undefined : apiKey);
}
