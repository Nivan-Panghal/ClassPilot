import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const port = 3217;
const baseUrl = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)], {
  stdio: 'pipe',
  env: { ...process.env, DATABASE_URL: '' },
});
let output = '';
server.stdout.on('data', chunk => { output += chunk; });
server.stderr.on('data', chunk => { output += chunk; });

try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(output);
    try {
      const response = await fetch(baseUrl + '/api/health');
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(500);
  }
  assert.ok(ready, 'Server did not start: ' + output);

  const routes = [
    ['/', 'More organised enquiries.'],
    ['/welcome', 'More organised enquiries.'],
    ['/login', 'Sign in to KursoFlow', '/login'],
    ['/start', 'Sign in to KursoFlow', '/login'],
    ['/workspace/leads', 'Sign in to KursoFlow', '/login'],
    ['/enquire', 'Institute enquiry form'],
  ];

  for (const [path, expected, expectedFinalPath] of routes) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 200, path);
    if (expectedFinalPath) {
      assert.equal(new URL(response.url).pathname, expectedFinalPath, path + ' redirected to an unexpected route');
    }
    assert.ok((await response.text()).includes(expected), path + ' missing expected content');
    console.log('PASS', path);
  }

  const health = await fetch(baseUrl + '/api/health');
  assert.equal(health.status, 200, '/api/health');
  assert.deepEqual(await health.json(), { ok: true });
  console.log('PASS', '/api/health');
} finally {
  server.kill();
  await new Promise(resolve => {
    if (server.exitCode !== null) return resolve();
    server.once('exit', resolve);
  });
}
