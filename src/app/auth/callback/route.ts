import { NextRequest, NextResponse } from 'next/server';
import { authEndpoint } from '@/lib/supabase-auth';

export const runtime = 'nodejs';
const VERIFIER_COOKIE = 'cp_oauth_code_verifier';
const ACCESS_COOKIE = 'cp_access_token';
const REFRESH_COOKIE = 'cp_refresh_token';

type SessionTokens = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
};

function publicUrl(path: string, request: NextRequest) {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  const origin = configuredOrigin ? new URL(configuredOrigin).origin : request.nextUrl.origin;
  return new URL(path, origin);
}

function clearVerifier(response: NextResponse) {
  response.cookies.set(VERIFIER_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/auth/callback',
    maxAge: 0,
  });
}

function loginError(request: NextRequest) {
  const response = NextResponse.redirect(publicUrl('/login?error=google', request));
  clearVerifier(response);
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const verifier = request.cookies.get(VERIFIER_COOKIE)?.value;
  const providerError = request.nextUrl.searchParams.get('error');

  if (!code || !verifier || providerError) return loginError(request);

  try {
    const exchange = await authEndpoint('/token?grant_type=pkce', {
      auth_code: code,
      code_verifier: verifier,
    });
    const session = await exchange.json().catch(() => null) as SessionTokens | null;

    if (!exchange.ok || !session?.access_token || !session?.refresh_token) {
      return loginError(request);
    }

    const response = NextResponse.redirect(publicUrl('/start', request));
    const secure = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure,
      sameSite: 'lax' as const,
      path: '/',
    };
    response.cookies.set(ACCESS_COOKIE, session.access_token, {
      ...cookieOptions,
      maxAge: Math.max(60, session.expires_in ?? 3600),
    });
    response.cookies.set(REFRESH_COOKIE, session.refresh_token, {
      ...cookieOptions,
      maxAge: 60 * 60 * 24 * 30,
    });
    clearVerifier(response);
    return response;
  } catch {
    return loginError(request);
  }
}
