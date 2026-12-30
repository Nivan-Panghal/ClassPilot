import { randomBytes, createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAuthConfig } from '@/lib/supabase-auth';

export const runtime = 'nodejs';
const VERIFIER_COOKIE = 'cp_oauth_code_verifier';

export async function GET(request: Request) {
  try {
    const { url, anonKey } = getSupabaseAuthConfig();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!appUrl) throw new Error('NEXT_PUBLIC_APP_URL is not configured.');

    // Use the canonical public origin, not the incoming request host. Reverse
    // proxies can expose an internal host in request.url, which Supabase may
    // reject as an unapproved redirect and replace with its Site URL.
    const appOrigin = new URL(appUrl);
    if (appOrigin.protocol !== 'https:' && process.env.NODE_ENV === 'production') {
      throw new Error('The production app URL must use HTTPS.');
    }
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const callback = new URL('/auth/callback', appOrigin);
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
    return NextResponse.redirect(new URL('/login?error=google', request.url));
  }
}
