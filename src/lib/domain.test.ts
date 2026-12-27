import { describe, expect, it } from 'vitest';
import { answerFromKnowledge, setupSteps, type Workspace } from './domain';
import { formatCsv, parseCsv, parseLeadCsv } from './csv';

describe('development knowledge matcher',()=>{
  const knowledge=[{id:'1',question:'What are the fees?',answer:'The fee is 100.',enabled:1},{id:'2',question:'When is enrollment?',answer:'September.',enabled:0}];
  it('returns an enabled matching answer',()=>expect(answerFromKnowledge('What are the fees?',knowledge)).toBe('The fee is 100.'));
  it('falls back when no knowledge matches',()=>expect(answerFromKnowledge('xyz',knowledge)).toContain('don’t have'));
  it('does not return disabled answers',()=>expect(answerFromKnowledge('September',knowledge)).not.toBe('September.'));
});
describe('CSV',()=>{
  it('round trips quotes, commas and line breaks',()=>{
    const rows=[['name','notes'],['A, B','A "quote"\nNext line']];
    expect(parseCsv(formatCsv(rows))).toEqual(rows);
  });
  it('reports incomplete quoted fields',()=>expect(()=>parseCsv('"unfinished')).toThrow());
});
it('derives setup progress from workspace data',()=>{
  const workspace:Workspace={org:{name:'Test',type:'Institute',description:'',location:'',email:'test@example.com',website:'',timezone:'UTC',language:'English',assistantName:'Assistant'},leads:[],programs:[],tasks:[],knowledge:[],team:[],conversations:[],messages:[],rules:[]};
  expect(setupSteps(workspace).filter(s=>s.done).map(s=>s.label)).toEqual(['Configure institute']);
});

describe('enquiry CSV import mapping',()=>{
  it('accepts common headers, case differences and a UTF-8 BOM',()=>{
    const csv=[String.fromCharCode(0xfeff)+'Full Name,Email,Mobile,Course,Status,Owner','Asha,asha@example.com, +91 98765 43210,Mathematics,Interested,Sam'].join(String.fromCharCode(13,10));
    const rows=parseLeadCsv(csv);
    expect(rows).toEqual([{
      name:'Asha',email:'asha@example.com',phone:' +91 98765 43210',program:'Mathematics',
      source:'Other',stage:'Interested',assigned:'Sam',notes:'',currentClass:'',targetExam:'',
      preferredBatch:'',admissionTimeline:'',
    }]);
  });
  it('rejects a file without a name column',()=>{
    expect(()=>parseLeadCsv(['Email,Phone','a@example.com,1234567890'].join(String.fromCharCode(10)))).toThrow('name');
  });
  it('rejects rows with more values than the header',()=>{
    expect(()=>parseLeadCsv(['Name,Email','Asha,a@example.com,unexpected'].join(String.fromCharCode(10)))).toThrow('row 2');
  });
});
