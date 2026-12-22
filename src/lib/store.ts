import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Workspace } from './domain';

let database: DatabaseSync | undefined;
function db() {
  if (database) return database;
  const dir = join(process.cwd(), '.data');
  mkdirSync(dir, { recursive: true });
  const d = new DatabaseSync(join(dir, 'classpilot.sqlite'));
  d.exec(`CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS revision (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL);
    INSERT OR IGNORE INTO revision VALUES (1,0);`);
  if (!d.prepare('SELECT id FROM workspace WHERE id=1').get()) {
    const now = Date.now();
    const date = (days: number) => new Date(now - days * 86400000).toISOString();
    const names = ['Aarav Mehta','Diya Sharma','Kabir Shah','Ananya Rao','Rohan Gupta','Meera Iyer','Ishaan Verma','Sara Khan','Vihaan Patel','Priya Nair','Arjun Das','Neha Joshi'];
    const programs = [
      { id:'p1', name:'Data Analytics Foundations', description:'Practical introduction to data analysis.', duration:'12 weeks', fee:'18000', mode:'Hybrid' },
      { id:'p2', name:'Business Communication', description:'Communication skills for professionals.', duration:'8 weeks', fee:'12000', mode:'Online' },
      { id:'p3', name:'Digital Design Essentials', description:'An introduction to visual design.', duration:'10 weeks', fee:'15000', mode:'In person' },
    ];
    const leads = Array.from({length:36}, (_,i) => ({ id:`l${i+1}`, name:names[i%names.length] + (i>=12 ? ` ${String.fromCharCode(65+Math.floor(i/12))}.` : ''), email:`learner${i+1}@example.com`, phone:'', program:programs[i%3].name, source:['Website','WhatsApp','Website','Referral'][i%4], stage:['New','Contacted','Interested','Follow-up required','Converted','Visit scheduled'][i%6], assigned:'Alex Morgan', notes:'', created:date(Math.floor(i * 0.75)) }));
    const data: Workspace = { org:{name:'Northstar Institute',type:'Training institute',description:'',location:'',email:'hello@example.com',website:'',timezone:'Asia/Kolkata',language:'English',assistantName:'ClassPilot Assistant'}, leads, programs,
      tasks: Array.from({length:6}, (_,i) => ({id:`t${i+1}`,title:['Follow up with Aarav','Share program details with Diya','Confirm demo with Kabir','Check in with Ananya','Review admission details','Schedule a consultation'][i],due:date(i<2 ? -i : -i-1),priority:i<2?'High':'Medium',lead:`l${i+1}`,done:0,description:''})),
      knowledge:[{id:'k1',question:'What programs are available?',answer:'Our current programs are Data Analytics Foundations, Business Communication, and Digital Design Essentials.',enabled:1}],
      team:[{id:'m1',name:'Alex Morgan',email:'alex@example.com',role:'Owner'}],
      conversations:leads.slice(0,8).map((l,i)=>({id:`c${i+1}`,name:l.name,channel:i%3===0?'WhatsApp':'Website',status:i===7?'Resolved':'Open',lead:l.id,updated:l.created})),
      messages:leads.slice(0,8).map((l,i)=>({id:`msg${i+1}`,conversation:`c${i+1}`,body:'Hello, I’d like to know more about the available programs.',sender:'Visitor',created:l.created})), rules:[] };
    d.prepare('INSERT INTO workspace VALUES (1, ?)').run(JSON.stringify(data));
  }
  database = d;
  return d;
}
export function readWorkspace(): Workspace {
  const row = db().prepare('SELECT payload FROM workspace WHERE id=1').get() as {payload:string};
  return JSON.parse(row.payload) as Workspace;
}
export function readSnapshot() {
  return {data:readWorkspace(),asOf:Date.now()};
}
export function updateWorkspace(change: (data: Workspace) => void) {
  const d = db();
  d.exec('BEGIN IMMEDIATE');
  try {
    const data = readWorkspace();
    change(data);
    d.prepare('UPDATE workspace SET payload=? WHERE id=1').run(JSON.stringify(data));
    d.exec('COMMIT');
  } catch (error) { d.exec('ROLLBACK'); throw error; }
}
