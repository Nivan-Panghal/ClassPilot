import type { Lead, Rule, Task } from './domain';
import { INDIA_TIME_ZONE } from './dates';

export function buildLeadCreatedAutomationTasks(
  rules: Rule[],
  lead: Lead,
  now: Date,
  createId: () => string,
): Task[] {
  return rules
    .filter((rule) => rule.enabled === 1 && rule.trigger === 'Lead created' && (rule.action ?? 'create_task') === 'create_task')
    .map((rule) => {
      const requestedDelay = Number(rule.delayHours);
      const delayHours = Number.isFinite(requestedDelay) && requestedDelay > 0
        ? Math.min(720, Math.max(1, Math.floor(requestedDelay)))
        : 24;
      const dueDate = new Date(now.getTime() + delayHours * 60 * 60 * 1000);
      const due = new Intl.DateTimeFormat('en-CA', {
        timeZone: INDIA_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dueDate);
      const ruleName = rule.name.trim() || 'Admissions follow-up';
      return {
        id: createId(),
        title: rule.taskTitle?.trim() || ruleName || 'Follow up with ' + lead.name,
        due,
        priority: 'Medium',
        lead: lead.id,
        done: 0,
        description: 'Automatically created by the "' + ruleName + '" rule.',
      };
    });
}
