import { describe,expect,it } from 'vitest';
import { buildDailyEnquiryTrend,getFirstResponseMinutes } from './reporting';
const now=Date.parse('2026-12-27T12:00:00.000Z');
describe('reporting helpers',()=>{
 it('builds a complete daily series and counts only enquiries in range',()=>{
  const rows=buildDailyEnquiryTrend([{created:'2026-12-26T10:00:00.000Z',stage:'New'},{created:'2026-12-26T11:00:00.000Z',stage:'Converted'},{created:'2026-12-20T10:00:00.000Z',stage:'New'}],7,now);
  expect(rows).toHaveLength(7);expect(rows.find(row=>row.date==='2026-12-26')?.count).toBe(2);expect(rows.reduce((sum,row)=>sum+row.count,0)).toBe(2);
 });
 it('clamps invalid ranges and excludes future records',()=>{
  const rows=buildDailyEnquiryTrend([{created:'2026-12-28T00:00:00.000Z',stage:'New'}],0,now);
  expect(rows).toHaveLength(1);expect(rows[0].count).toBe(0);
 });
 it('measures first agent reply for visitor messages in the selected period',()=>{
  const rows=getFirstResponseMinutes([{conversation:'a',sender:'Visitor',created:'2026-12-26T10:00:00.000Z'},{conversation:'a',sender:'Agent',created:'2026-12-26T10:15:00.000Z'},{conversation:'b',sender:'Visitor',created:'2026-12-20T10:00:00.000Z'},{conversation:'b',sender:'Agent',created:'2026-12-20T10:30:00.000Z'}],Date.parse('2026-12-25T00:00:00.000Z'),now);
  expect(rows).toEqual([15]);
 });
 it('ignores unanswered visitor messages',()=>{
  expect(getFirstResponseMinutes([{conversation:'a',sender:'Visitor',created:'2026-12-26T10:00:00.000Z'}],0,now)).toEqual([]);
 });
});
