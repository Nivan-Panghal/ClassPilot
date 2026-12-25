export function buildSupabaseHeaders(apiKey: string, userAccessToken?: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  // New sb_publishable_ and sb_secret_ keys are opaque API keys, not JWTs.
  // Only a real Supabase Auth access token belongs in Authorization.
  if (userAccessToken) headers.Authorization = `Bearer ${userAccessToken}`;
  return headers;
}
