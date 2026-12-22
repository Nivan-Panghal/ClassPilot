import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const port = 3217;
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)], {stdio:'pipe'});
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
  for(const [path,expected] of [['/','Overview'],['/workspace/leads','Track enquiries'],['/workspace/setup','Setup guide'],['/enquire','Enquire at'],['/welcome','Every enquiry']]) {
    const response=await fetch('http://127.0.0.1:'+port+path);
    assert.equal(response.status,200,path);
    assert.ok((await response.text()).includes(expected),path+' missing expected content');
    console.log('PASS',path);
  }
} finally {server.kill();}
