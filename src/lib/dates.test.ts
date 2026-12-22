import { describe, expect, it } from 'vitest';
import { formatIndiaDate, indiaDateKey, indiaDayStart, isDueTodayOrOverdue } from './dates';

describe('India calendar dates',()=>{
  const now=Date.parse('2026-12-22T19:00:00Z');
  it('rolls over at midnight in India',()=>{
    expect(indiaDateKey(now)).toBe('2026-12-23');
    expect(indiaDayStart(now)).toBe(Date.parse('2026-12-22T18:30:00Z'));
  });
  it('keeps date-only task values intact',()=>{
    expect(indiaDateKey('2026-12-23')).toBe('2026-12-23');
    expect(isDueTodayOrOverdue('2026-12-23',now)).toBe(true);
    expect(isDueTodayOrOverdue('2026-12-24',now)).toBe(false);
  });
  it('formats timestamps using the India date',()=>expect(formatIndiaDate('2026-12-22T19:00:00Z')).toContain('23'));
});
