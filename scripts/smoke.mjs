import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const port = 3217;
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)], {stdio:'pipe',env:{...process.env,DATABASE_URL:''}});
let output='';
server.stdout.on('data', chunk=>{output+=chunk;});
server.stderr.on('data', chunk=>{output+=chunk;});
try {
  let ready=false;
  for(let i=0;i<60;i++) {
    if(server.exitCode!==null) throw new Error(output);
    try { const r=await fetch('http://127.0.0.1:'+port+'/welcome'); if(r.ok){ready=true;break;} } catch {}
    await delay(500);
  }
  assert.ok(ready,'Server did not start: '+output);
  const home=await fetch('http://127.0.0.1:'+port+'/');
  const homeBody=await home.text();
  const initialized=homeBody.includes('WORKSPACE OVERVIEW');
  const checks=initialized
    ? [['/','Overview'],['/workspace/leads','Track enquiries'],['/workspace/setup','Setup guide'],['/workspace/whatsapp','Connection status'],['/enquire','Enquire at'],['/welcome','From first enquiry']]
    : [['/','Create your institute workspace'],['/start','Create your institute workspace'],['/workspace/leads','Create your institute workspace'],['/welcome','From first enquiry']];
  for(const [path,expected] of checks) {
    const response=await fetch('http://127.0.0.1:'+port+path);
    assert.equal(response.status,200,path);
    assert.ok((await response.text()).includes(expected),path+' missing expected content');
    console.log('PASS',path);
  }
} finally {server.kill();}
