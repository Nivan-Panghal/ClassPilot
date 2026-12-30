import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAuthConfig } from '@/lib/supabase-auth';

export const runtime = 'nodejs';
const VERIFIER_COOKIE = 'cp_oauth_code_verifier';

function getPublicAppUrl(path: string, request: Request) {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  const origin = configuredOrigin ? new URL(configuredOrigin).origin : new URL(request.url).origin;
  return new URL(path, origin);
}

export async function GET(request: Request) {
  try {
    const { url, anonKey } = getSupabaseAuthConfig();
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const callback = getPublicAppUrl('/auth/callback', request);
    const authorize = new URL('/auth/v1/authorize', url);
    authorize.searchParams.set('provider', 'google');
    authorize.searchParams.set('redirect_to', callback.toString());
    authorize.searchParams.set('code_challenge', challenge);
    authorize.searchParams.set('code_challenge_method', 's256');
    authorize.searchParams.set('apikey', anonKey);
    const response = NextResponse.redirect(authorize);
    response.cookies.set(VERIFIER_COOKIE, verifier, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/auth/callback',
      maxAge: 600,
    });
    return response;
  } catch {
    return NextResponse.redirect(getPublicAppUrl('/login?error=google', request));
  }
}
