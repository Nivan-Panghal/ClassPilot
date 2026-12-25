import { NextRequest } from 'next/server';
import { constantTimeStringEqual, verifyWhatsAppSignature } from '@/lib/whatsapp/security';
import { parseWhatsAppWebhook, type ParsedWhatsAppEvent } from '@/lib/whatsapp/payload';
import { processWhatsAppEvents } from '@/lib/whatsapp/processor';
import { findWhatsAppRoute } from '@/lib/whatsapp/routing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 1024 * 1024;

function webhookToken(): string {
  return process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || process.env.META_WEBHOOK_VERIFY_TOKEN || '';
}

async function readRawBody(request: NextRequest): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(combined);
}

export async function GET(request: NextRequest) {
  const expectedToken = webhookToken();
  if (!expectedToken) return new Response('Webhook verification is not configured.', { status: 503 });
  const mode = request.nextUrl.searchParams.get('hub.mode') || '';
  const suppliedToken = request.nextUrl.searchParams.get('hub.verify_token') || '';
  const challenge = request.nextUrl.searchParams.get('hub.challenge') || '';
  if (mode !== 'subscribe' || !challenge || !constantTimeStringEqual(suppliedToken, expectedToken)) {
    return new Response('Forbidden', { status: 403 });
  }
  return new Response(challenge, {
    status: 200,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.META_APP_SECRET || '';
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!appSecret || !serviceRoleKey) {
    return Response.json({ error: 'WhatsApp webhook is not fully configured.' }, { status: 503 });
  }
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) return Response.json({ error: 'Payload too large.' }, { status: 413 });

  let rawBody: string;
  try {
    rawBody = await readRawBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') return Response.json({ error: 'Payload too large.' }, { status: 413 });
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  if (!verifyWhatsAppSignature(rawBody, request.headers.get('x-hub-signature-256'), appSecret)) {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let payload: unknown;
  try { payload = JSON.parse(rawBody); }
  catch { return Response.json({ error: 'Invalid JSON payload.' }, { status: 400 }); }

  const events = parseWhatsAppWebhook(payload);
  if (!events.length) return Response.json({ accepted: true, processed: 0, duplicates: 0, unrouted: 0 });

  // Route each phone number independently. A signed webhook may contain events
  // for several WABAs/numbers; never infer an organization from user input.
  const groups = new Map<string, ParsedWhatsAppEvent[]>();
  for (const event of events) {
    if (!/^\d{5,32}$/.test(event.phoneNumberId) || !/^\d{5,32}$/.test(event.wabaId)) continue;
    const key = event.phoneNumberId;
    const group = groups.get(key) || [];
    group.push(event);
    groups.set(key, group);
  }

  let processed = 0;
  let duplicates = 0;
  let unrouted = events.length - [...groups.values()].reduce((count, group) => count + group.length, 0);
  try {
    for (const [phoneNumberId, group] of groups) {
      const route = await findWhatsAppRoute(phoneNumberId);
      if (route) {
        const matching = group.filter(event => event.wabaId === route.waba_id);
        unrouted += group.length - matching.length;
        if (!matching.length) continue;
        const result = await processWhatsAppEvents(matching, route.organization_id);
        processed += result.processed;
        duplicates += result.duplicates;
        continue;
      }

      // Backward-compatible development test bridge only. It remains explicitly
      // pinned to one organization and one number until that test is migrated.
      const testWaba = process.env.WHATSAPP_TEST_WABA_ID || process.env.WHATSAPP_DEV_WABA_ID || '';
      const testPhone = process.env.WHATSAPP_TEST_PHONE_NUMBER_ID || process.env.WHATSAPP_DEV_PHONE_NUMBER_ID || '';
      const testOrganization = process.env.WHATSAPP_TEST_ORGANIZATION_ID || '';
      if (testOrganization && phoneNumberId === testPhone && group.every(event => event.wabaId === testWaba)) {
        const result = await processWhatsAppEvents(group, testOrganization);
        processed += result.processed;
        duplicates += result.duplicates;
      } else {
        unrouted += group.length;
      }
    }
    console.info('[whatsapp-webhook] Events handled.',{received:events.length,processed,duplicates,unrouted});
    return Response.json({accepted:true,processed,duplicates,unrouted});
  } catch {
    console.error('[whatsapp-webhook] Event routing or processing failed.');
    return Response.json({error:'Webhook processing failed. Meta may retry this event.'},{status:500});
  }
}
