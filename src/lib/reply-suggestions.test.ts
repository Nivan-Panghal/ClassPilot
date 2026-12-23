import { describe, expect, it } from 'vitest';
import { suggestReply } from './reply-suggestions';

const knowledge=[
  {id:'1',question:'What are the course fees?',answer:'The course fee is ₹12,000.',enabled:1},
  {id:'2',question:'When do classes start?',answer:'Classes start in July.',enabled:0}
];
describe('reply suggestions',()=>{
  it('returns an approved answer and its source',()=>{
    expect(suggestReply('What are the course fees?',knowledge)).toEqual({source:knowledge[0].question,draft:knowledge[0].answer});
  });
  it('does not suggest disabled knowledge',()=>expect(suggestReply('When do classes start?',knowledge)).toBeNull());
  it('returns nothing for an unrelated question',()=>expect(suggestReply('Where is the library?',knowledge)).toBeNull());
});
