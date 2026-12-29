export type KnowledgeRole = 'owner' | 'admin' | 'manager' | 'agent';

export function canManageKnowledge(role: string): role is Exclude<KnowledgeRole, 'agent'> {
  return role === 'owner' || role === 'admin' || role === 'manager';
}
