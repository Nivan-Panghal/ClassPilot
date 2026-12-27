import { describe, expect, it } from 'vitest';
import { followUpRunAt } from './follow-up-date';

describe('follow-up scheduling dates', () => {
  it('schedules reminders for 9:00 AM India time', () => {
    expect(followUpRunAt('2099-12-27')).toBe('2099-12-27T03:30:00.000Z');
  });

  it('rejects malformed and impossible calendar dates', () => {
    expect(() => followUpRunAt('27-12-2026')).toThrow('Invalid follow-up date');
    expect(() => followUpRunAt('2026-02-30')).toThrow('Invalid follow-up date');
    expect(() => followUpRunAt('2026-13-01')).toThrow('Invalid follow-up date');
  });
});
