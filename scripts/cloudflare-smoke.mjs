import { spawn } from 'node:child_process';

const port = Number(process.env.CF_SMOKE_PORT || 8787);
const baseUrl = `http://127.0.0.1:${port}`;
const isWindows = process.platform === 'win32';
const child = spawn(
  isWindows ? 'npx.cmd' : 'npx',
  ['wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--var', 'WHATSAPP_WEBHOOK_VERIFY_TOKEN:ci-webhook-token', '--var', 'META_APP_SECRET:ci-meta-app-secret', '--var', 'SUPABASE_SECRET_KEY:sb_secret_ci_placeholder'],
  { stdio: ['ignore', 'pipe', 'pipe'], env: process.env, detached: !isWindows },
);

let output = '';
child.stdout.on('data', chunk => { output += chunk.toString(); });
child.stderr.on('data', chunk => { output += chunk.toString(); });
let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  try {
    if (!isWindows && child.pid) process.kill(-child.pid, 'SIGTERM');
    else child.kill('SIGTERM');
  } catch { child.kill('SIGTERM'); }
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

async function expectStatus(path, expected, init) {
  const response = await fetch(`${baseUrl}${path}`, { ...init, redirect: 'manual', signal: AbortSignal.timeout(8_000) });
  if (response.status !== expected) {
    throw new Error(`${path}: expected HTTP ${expected}, received ${response.status}.`);
  }
  return response;
}

try {
  const deadline = Date.now() + 60_000;
  let healthy = false;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Wrangler exited early (code ${child.exitCode}).\n${output}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2_000) });
      if (response.ok && (await response.json()).ok === true) { healthy = true; break; }
    } catch { /* Wait for the local Workers runtime to start. */ }
    await new Promise(resolve => setTimeout(resolve, 1_000));
  }
  if (!healthy) throw new Error(`Cloudflare local runtime did not become healthy.\n${output}`);

  await expectStatus('/login', 200);
  await expectStatus('/welcome', 200);
  const workspace = await expectStatus('/workspace/leads', 307);
  if (!workspace.headers.get('location')?.includes('/login')) {
    throw new Error('Unauthenticated workspace request did not redirect to login.');
  }

  await expectStatus('/api/cron/follow-ups', 401);
  await expectStatus('/api/cron/retention', 401);

  const token = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '';
  if (!token) throw new Error('Smoke test webhook verification token is missing.');
  const challenge = 'kursoflow-cloudflare-runtime-check';
  const webhookUrl = new URL('/api/webhooks/whatsapp', baseUrl);
  webhookUrl.searchParams.set('hub.mode', 'subscribe');
  webhookUrl.searchParams.set('hub.verify_token', token);
  webhookUrl.searchParams.set('hub.challenge', challenge);
  const webhook = await fetch(webhookUrl, { redirect: 'manual', signal: AbortSignal.timeout(8_000) });
  if (webhook.status !== 200 || (await webhook.text()) !== challenge) {
    throw new Error('WhatsApp webhook verification challenge failed in Workers runtime.');
  }

  await expectStatus('/api/webhooks/whatsapp', 401, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=invalid' },
    body: '{}',
  });

  await expectStatus('/api/public/enquiries', 403, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://untrusted.example' },
    body: '{}',
  });

  console.log('Cloudflare Workers runtime smoke tests passed: health, public pages, auth redirect, cron auth guards, WhatsApp verification/signature guard, and public enquiry origin guard.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  stop();
  await Promise.race([
    new Promise(resolve => child.once('exit', resolve)),
    new Promise(resolve => setTimeout(resolve, 5_000)),
  ]);
}
