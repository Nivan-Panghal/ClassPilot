import { NextRequest, NextResponse } from 'next/server';
import { authEndpoint, setAuthCookies } from '@/lib/supabase-auth';

export const runtime = 'nodejs';
const VERIFIER_COOKIE = 'cp_oauth_code_verifier';

export async function GET(request: NextRequest) {
  const destination = new URL('/login?error=google', request.url);
  const code = request.nextUrl.searchParams.get('code');
  const verifier = request.cookies.get(VERIFIER_COOKIE)?.value;
  const providerError = request.nextUrl.searchParams.get('error');
  if (!code || !verifier || providerError) {
    const response = NextResponse.redirect(destination);
    response.cookies.delete(VERIFIER_COOKIE);
    return response;
  }
  try {
    const exchange = await authEndpoint('/token?grant_type=pkce', {
      auth_code: code,
      code_verifier: verifier,
    });
    const session = await exchange.json().catch(() => null);
    if (!exchange.ok || !session?.access_token || !session?.refresh_token) {
      const response = NextResponse.redirect(destination);
      response.cookies.delete(VERIFIER_COOKIE);
      return response;
    }
    await setAuthCookies(session);
    const response = NextResponse.redirect(new URL('/start', request.url));
    response.cookies.delete(VERIFIER_COOKIE);
    return response;
  } catch {
    const response = NextResponse.redirect(destination);
    response.cookies.delete(VERIFIER_COOKIE);
    return response;
  }
}
