import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';
import type { Workspace } from './domain';
import { INDIA_TIME_ZONE } from './dates';

export function emptyWorkspace():Workspace {
  return {
    org:{name:'',type:'Training institute',description:'',location:'',email:'',website:'',timezone:INDIA_TIME_ZONE,language:'English',assistantName:'ClassPilot Assistant'},
    leads:[],programs:[],tasks:[],knowledge:[],team:[],conversations:[],messages:[],activities:[],rules:[]
  };
}

let local:DatabaseSync|undefined;
let remote:ReturnType<typeof postgres>|undefined;
function localDb() {
  if(local) return local;
  const dir=join(process.cwd(),'.data');
  mkdirSync(dir,{recursive:true});
  const d=new DatabaseSync(join(dir,'classpilot.sqlite'));
  d.exec('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
  d.prepare('INSERT OR IGNORE INTO workspace (id,payload) VALUES (1,?)').run(JSON.stringify(emptyWorkspace()));
  local=d;
  return d;
}
function remoteDb() {
  if(!remote) {
    if(!process.env.DATABASE_URL) throw new Error('Database URL is missing.');
    remote=postgres(process.env.DATABASE_URL,{max:1,prepare:false});
  }
  return remote;
}
export function storageMode() { return process.env.DATABASE_URL?'postgres':'local'; }
export async function readWorkspace():Promise<Workspace> {
  if(storageMode()==='postgres') {
    const rows=await remoteDb()<[{payload:Workspace}]>`SELECT payload FROM classpilot.workspace_documents WHERE id = 'default'`;
    return rows[0]?.payload??emptyWorkspace();
  }
  const row=localDb().prepare('SELECT payload FROM workspace WHERE id=1').get() as {payload:string};
  return JSON.parse(row.payload) as Workspace;
}
export async function readSnapshot() {
  return {data:await readWorkspace(),asOf:Date.now(),mode:storageMode()};
}
export async function updateWorkspace(change:(data:Workspace)=>void) {
  if(storageMode()==='postgres') {
    const sql=remoteDb();
    await sql.begin(async tx=>{
      await tx`INSERT INTO classpilot.workspace_documents (id,payload) VALUES ('default', ${tx.json(JSON.parse(JSON.stringify(emptyWorkspace())))}) ON CONFLICT (id) DO NOTHING`;
      const rows=await tx<[{payload:Workspace}]>`SELECT payload FROM classpilot.workspace_documents WHERE id = 'default' FOR UPDATE`;
      const data=rows[0].payload;
      change(data);
      await tx`UPDATE classpilot.workspace_documents SET payload = ${tx.json(JSON.parse(JSON.stringify(data)))}, updated_at = now() WHERE id = 'default'`;
    });
    return;
  }
  const d=localDb();
  d.exec('BEGIN IMMEDIATE');
  try {
    const row=d.prepare('SELECT payload FROM workspace WHERE id=1').get() as {payload:string};
    const data=JSON.parse(row.payload) as Workspace;
    change(data);
    d.prepare('UPDATE workspace SET payload=? WHERE id=1').run(JSON.stringify(data));
    d.exec('COMMIT');
  } catch(error) {d.exec('ROLLBACK');throw error;}
}
