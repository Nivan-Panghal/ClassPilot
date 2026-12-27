import { describe, expect, it } from 'vitest';
import { buildLeadCreatedAutomationTasks } from './automation-rules';
import type { Lead, Rule } from './domain';

const lead: Lead = {
  id: 'lead-1', name: 'Asha', email: '', phone: '', program: '', source: 'Website',
  stage: 'New', assigned: '', notes: '', created: '2026-01-01T00:00:00.000Z',
};
const rule = (overrides: Partial<Rule> = {}): Rule => ({
  id: 'rule-1', name: 'Welcome follow-up', trigger: 'Lead created', enabled: 1,
  action: 'create_task', delayHours: 24, taskTitle: '', ...overrides,
});

describe('lead-created automation rules', () => {
  it('creates one linked follow-up per enabled lead-created rule', () => {
    const tasks = buildLeadCreatedAutomationTasks(
      [rule(), rule({ id: 'rule-2', name: 'Disabled', enabled: 0 }), rule({ id: 'rule-3', trigger: 'New message' })],
      lead,
      new Date('2026-12-27T00:00:00.000Z'),
      () => 'task-1',
    );
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      id: 'task-1', lead: 'lead-1', title: 'Welcome follow-up', priority: 'Medium', done: 0,
      description: 'Automatically created by the "Welcome follow-up" rule.',
    });
    expect(tasks[0].due).toBe('2026-12-28');
  });

  it('clamps invalid and excessive delays to safe supported bounds', () => {
    const tasks = buildLeadCreatedAutomationTasks(
      [rule({ delayHours: 0 }), rule({ id: 'rule-2', delayHours: 900 })],
      lead,
      new Date('2026-12-27T00:00:00.000Z'),
      (() => { let id = 0; return () => 'task-' + (++id); })(),
    );
    expect(tasks.map((task) => task.due)).toEqual(['2026-12-28', '2027-01-26']);
  });

  it('uses a custom task title after trimming whitespace', () => {
    const [task] = buildLeadCreatedAutomationTasks(
      [rule({ taskTitle: '  Call the family  ' })],
      lead,
      new Date('2026-12-27T00:00:00.000Z'),
      () => 'task-1',
    );
    expect(task.title).toBe('Call the family');
  });
});
