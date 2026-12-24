import { NextRequest } from 'next/server';
import { constantTimeStringEqual, verifyWhatsAppSignature } from '@/lib/whatsapp/security';
import { parseWhatsAppWebhook } from '@/lib/whatsapp/payload';
import { processWhatsAppEvents } from '@/lib/whatsapp/processor';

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
  const expectedWabaId = process.env.WHATSAPP_TEST_WABA_ID || process.env.WHATSAPP_DEV_WABA_ID || '';
  const expectedPhoneNumberId = process.env.WHATSAPP_TEST_PHONE_NUMBER_ID || process.env.WHATSAPP_DEV_PHONE_NUMBER_ID || '';
  const organizationId = process.env.WHATSAPP_TEST_ORGANIZATION_ID || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

  if (!appSecret || !expectedWabaId || !expectedPhoneNumberId || !organizationId || !serviceRoleKey) {
    return Response.json({ error: 'WhatsApp webhook is not fully configured.' }, { status: 503 });
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) return Response.json({ error: 'Payload too large.' }, { status: 413 });

  let rawBody: string;
  try {
    rawBody = await readRawBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
      return Response.json({ error: 'Payload too large.' }, { status: 413 });
    }
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  if (!verifyWhatsAppSignature(rawBody, request.headers.get('x-hub-signature-256'), appSecret)) {
    return Response.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const events = parseWhatsAppWebhook(payload);
  if (!events.length) return Response.json({ accepted: true, processed: 0, duplicates: 0 });

  const unexpectedAccount = events.some((event) => event.wabaId !== expectedWabaId);
  const unexpectedNumber = events.some((event) => event.phoneNumberId !== expectedPhoneNumberId);
  if (unexpectedAccount || unexpectedNumber) {
    return Response.json({ error: 'This webhook is not for the configured development test account.' }, { status: 403 });
  }

  // Render's filesystem is ephemeral. Require PostgreSQL before acknowledging events in production.
  if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
    return Response.json({ error: 'A persistent DATABASE_URL is required for webhook processing.' }, { status: 503 });
  }

  try {
    const result = await processWhatsAppEvents(events, organizationId);
    // Log counts only: never include message text, phone numbers, contact names, or tokens.
    console.info('[whatsapp-webhook] Events accepted.', {
      received: events.length,
      processed: result.processed,
      duplicates: result.duplicates,
    });
    return Response.json({ accepted: true, ...result });
  } catch {
    // Do not log request bodies, phone numbers, message contents, or credentials.
    console.error('[whatsapp-webhook] Event processing failed.');
    return Response.json({ error: 'Webhook processing failed. Meta may retry this event.' }, { status: 500 });
  }
}
