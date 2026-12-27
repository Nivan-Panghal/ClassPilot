export const stages = ['New', 'Contacted', 'Interested', 'Follow-up required', 'Visit scheduled', 'Admission in progress', 'Converted', 'Lost'] as const;
export const sections = ['overview', 'inbox', 'leads', 'programs', 'tasks', 'assistant', 'knowledge', 'automations', 'analytics', 'team', 'integrations', 'settings', 'operations', 'setup', 'whatsapp'] as const;
export type Section = typeof sections[number];
export type Lead = { id: string; name: string; email: string; phone: string; program: string; source: string; stage: string; assigned: string; notes: string; created: string; currentClass?: string; targetExam?: string; preferredBatch?: string; admissionTimeline?: string };
export type Program = { id: string; name: string; description: string; duration: string; fee: string; mode: string };
export type Task = { id: string; title: string; due: string; priority: string; lead: string; done: number; description: string };
export type WorkspaceNotification = { id:string; taskId:string; title:string; body:string; created:string; read?:boolean };
export type Knowledge = { id: string; question: string; answer: string; enabled: number; category?: string; status?: 'pending'|'approved'|'rejected'; sourceId?: string; sourceName?: string };
export type KnowledgeSource = { id:string; name:string; type:'website'|'document'; url?:string; importedAt:string; status:'processed'|'needs_review'; itemCount:number; contentHash?:string; pageCount?:number };
export type Member = { id: string; name: string; email: string; role: string };
export type Conversation = { id: string; name: string; channel: string; status: string; lead: string; updated: string; phoneNumberId?: string };
export type LeadActivity = { id:string; lead:string; kind:'created'|'updated'|'stage'|'message'|'conversation'|'follow_up'|'qualification'; title:string; detail:string; created:string };
export type Message = {
  id: string;
  conversation: string;
  body: string;
  sender: string;
  created: string;
  providerId?: string;
  status?: string;\n  statusUpdatedAt?: string;
};
export type WhatsAppWebhookEventRecord = { eventKey: string; kind: 'message'|'status'; receivedAt: string };
export type WhatsAppPendingMessageStatus = { providerMessageId: string; status: string; timestamp: string };
export type Rule = { id: string; name: string; trigger: string; enabled: number; action?:'create_task'; delayHours?:number; taskTitle?:string };
export type Org = { name: string; type: string; description: string; location: string; email: string; website: string; timezone: string; language: string; assistantName: string };
export type WhatsAppPlan = { mode: 'development'|'production'; businessReady: boolean; numberReady: boolean; existingApp: boolean; testMessageReported?: boolean };
export type AuditEvent = {id:string;actor:string;role:string;action:string;entity:string;recordId:string;summary:string;created:string};
export type Workspace = {
  auditEvents?: AuditEvent[];
  retentionPolicy?: {auditDays:90|180|365};
  org: Org;
  leads: Lead[];
  programs: Program[];
  tasks: Task[];
  knowledge: Knowledge[];
  knowledgeSources?: KnowledgeSource[];
  team: Member[];
  conversations: Conversation[];
  messages: Message[];
  activities?: LeadActivity[];
  notifications?: WorkspaceNotification[];
  rules: Rule[];
  whatsappPlan?: WhatsAppPlan;
  whatsappWebhookEvents?: WhatsAppWebhookEventRecord[];
  whatsappMessageStatuses?: WhatsAppPendingMessageStatus[];
};
export const defaultWhatsAppPlan:WhatsAppPlan = {mode:'development',businessReady:false,numberReady:false,existingApp:false};
export function setupSteps(data: Workspace) {
  return [
    { label: 'Configure institute', detail: 'Add your institute details', section: 'settings' as Section, done: Boolean(data.org.email) },
    { label: 'Add programs', detail: 'Set up your course catalogue', section: 'programs' as Section, done: data.programs.length > 0 },
    { label: 'Add knowledge', detail: 'Create FAQs for your assistant', section: 'knowledge' as Section, done: data.knowledge.length > 0 },
    { label: 'Add your team', detail: 'Add staff to your workspace', section: 'team' as Section, done: data.team.length > 1 },
    { label: 'Connect WhatsApp', detail: 'Prepare your institute’s business account', section: 'whatsapp' as Section, done: false },
  ];
}
export function answerFromKnowledge(question: string, knowledge: Knowledge[]): string {
  const words = question.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const ranked = knowledge.filter(k => k.enabled).map(k => ({ k, score: words.filter(w => `${k.question} ${k.answer}`.toLowerCase().includes(w)).length })).sort((a,b) => b.score-a.score);
  return ranked[0]?.score ? ranked[0].k.answer : 'I don’t have an approved answer for that yet. Please contact the institute for help.';
}
