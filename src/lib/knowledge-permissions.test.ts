import { describe, expect, it } from 'vitest';
import { canManageKnowledge } from './knowledge-permissions';

describe('canManageKnowledge', () => {
  it.each(['owner', 'admin', 'manager'])('allows %s', role => {
    expect(canManageKnowledge(role)).toBe(true);
  });
  it.each(['agent', 'unknown', '', 'OWNER'])('rejects %s', role => {
    expect(canManageKnowledge(role)).toBe(false);
  });
});
