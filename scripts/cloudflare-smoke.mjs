import { spawn } from 'node:child_process';

const port = Number(process.env.CF_SMOKE_PORT || 8787);
const baseUrl = `http://127.0.0.1:${port}`;
const child = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['wrangler', 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port)],
  { stdio: ['ignore', 'pipe', 'pipe'], env: process.env },
);

let output = '';
child.stdout.on('data', chunk => { output += chunk.toString(); });
child.stderr.on('data', chunk => { output += chunk.toString(); });
let stopping = false;
const stop = () => { if (!stopping) { stopping = true; child.kill('SIGTERM'); } };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

try {
  const deadline = Date.now() + 60_000;
  let response;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Wrangler exited early (code ${child.exitCode}).\n${output}`);
    try {
      response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) break;
    } catch { /* Wait for the local Workers runtime to start. */ }
    await new Promise(resolve => setTimeout(resolve, 1_000));
  }
  if (!response?.ok) throw new Error(`Cloudflare local runtime did not return a healthy response.\n${output}`);
  const body = await response.json();
  if (body?.ok !== true) throw new Error(`Unexpected health response: ${JSON.stringify(body)}`);
  console.log('Cloudflare Workers local runtime smoke test passed.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally { stop(); }
