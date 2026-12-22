import { describe, expect, it } from 'vitest';
import { answerFromKnowledge, setupSteps, type Workspace } from './domain';
import { formatCsv, parseCsv } from './csv';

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
