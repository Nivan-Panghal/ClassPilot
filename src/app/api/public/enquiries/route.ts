import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { submitPublicEnquiry } from '@/lib/public-enquiry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const MAX_BODY_BYTES = 8192;
const inputSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  program: z.string().trim().max(160).default(''),
  message: z.string().trim().max(2000).default(''),
  website: z.string().max(200).optional(),
});

async function readBody(request: NextRequest): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function rateLimitKey(request: NextRequest, organizationId: string): string {
  const secret = process.env.PUBLIC_ENQUIRY_RATE_LIMIT_SECRET || '';
  if (secret.length < 32) throw new Error('Public enquiry rate limiting is not configured.');
  // Cloudflare sets CLIENT_IP_HEADER (cf-connecting-ip) itself. Without it, use
  // Render's first X-Forwarded-For entry. Store only an HMAC, never the raw IP.
  const trustedHeader = process.env.CLIENT_IP_HEADER;
  const candidate = trustedHeader
    ? (request.headers.get(trustedHeader) || '').trim()
    : (request.headers.get('x-forwarded-for') || '').split(',').map((part) => part.trim()).filter(Boolean).at(0) || '';
  const ip = isIP(candidate) ? candidate : 'unknown';
  return createHmac('sha256', secret).update(`${organizationId}:${ip}`).digest('hex');
}

export async function POST(request: NextRequest) {
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  let expectedOrigin = '';
  try { expectedOrigin = new URL(configuredAppUrl).origin; } catch { /* Fail closed below. */ }
  if (!expectedOrigin || (process.env.NODE_ENV === 'production' && !expectedOrigin.startsWith('https://'))) {
    return Response.json({ error: 'Public enquiry origin is not configured.' }, { status: 503 });
  }
  if (request.headers.get('origin') !== expectedOrigin) {
    return Response.json({ error: 'Request origin is not allowed.' }, { status: 403 });
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site') {
    return Response.json({ error: 'Cross-site requests are not allowed.' }, { status: 403 });
  }
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) {
    return Response.json({ error: 'Request too large.' }, { status: 413 });
  }
  let raw: string;
  try { raw = await readBody(request); }
  catch (error) {
    const tooLarge = error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE';
    return Response.json({ error: tooLarge ? 'Request too large.' : 'Invalid request body.' }, { status: tooLarge ? 413 : 400 });
  }
  let body: unknown;
  try { body = JSON.parse(raw); }
  catch { return Response.json({ error: 'Invalid request body.' }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: 'Check the enquiry details and try again.' }, { status: 400 });
  if (parsed.data.website?.trim()) return Response.json({ ok: true });

  try {
    const status = await submitPublicEnquiry({
      organizationId: parsed.data.organizationId,
      rateLimitKey: rateLimitKey(request, parsed.data.organizationId),
      name: parsed.data.name, email: parsed.data.email,
      program: parsed.data.program, message: parsed.data.message,
    });
    if (status === 'accepted') return Response.json({ ok: true });
    if (status === 'rate_limited') return Response.json({ error: 'Too many enquiries were submitted. Please wait a minute and try again.' }, { status: 429 });
    return Response.json({ error: 'This institute enquiry link is unavailable.' }, { status: 404 });
  } catch {
    console.error('[public-enquiry] Submission failed.');
    return Response.json({ error: 'Could not submit the enquiry right now. Please try again later.' }, { status: 503 });
  }
}
