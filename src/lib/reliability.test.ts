import {describe,expect,it} from 'vitest';
import {workspaceRetryDelay} from './reliability';
describe('workspace retry backoff',()=>{
 it('uses increasing bounded delays for optimistic write conflicts',()=>{
  expect([0,1,2,3].map(workspaceRetryDelay)).toEqual([40,120,240,240]);
 });
 it('handles invalid attempts safely',()=>{
  expect(workspaceRetryDelay(-1)).toBe(40);
  expect(workspaceRetryDelay(Number.NaN)).toBe(40);
 });
});
