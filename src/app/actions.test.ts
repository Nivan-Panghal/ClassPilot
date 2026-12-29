import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  readWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
  getTenantContext: vi.fn(),
  generateTextWithProvider: vi.fn(),
}));

vi.mock('@/lib/store', () => ({
  readWorkspace: mocks.readWorkspace,
  updateWorkspace: mocks.updateWorkspace,
}));
vi.mock('@/lib/supabase-auth', () => ({
  getTenantContext: mocks.getTenantContext,
}));
vi.mock('@/lib/ai/provider', () => ({
  generateTextWithProvider: mocks.generateTextWithProvider,
}));
vi.mock('@/lib/follow-up-jobs', () => ({
  cancelFollowUpJob: vi.fn(),
  scheduleFollowUpJob: vi.fn(),
  followUpRunAt: vi.fn(),
}));

import {
  addMessage,
  createFollowUp,
  generateAiReply,
  importLeads,
  removeRecord,
  saveRecord,
  saveWhatsAppPlan,
  sendWhatsAppMessage,
  updateConversation,
} from './actions';

describe('workspace server actions require an authenticated institute membership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTenantContext.mockResolvedValue(null);
    mocks.readWorkspace.mockRejectedValue(new Error('An authenticated institute membership is required.'));
    mocks.updateWorkspace.mockRejectedValue(new Error('An authenticated institute membership is required.'));
  });

  it('blocks preparation checklist writes without a tenant', async () => {
    const result = await saveWhatsAppPlan({
      mode: 'development', businessReady: true, numberReady: true, existingApp: false,
    });
    expect(result).toEqual({ ok: false, error: 'Could not save the preparation checklist.' });
    expect(mocks.updateWorkspace).toHaveBeenCalledOnce();
  });

  it('blocks record creation and deletion without a tenant', async () => {
    const fields = {
      name: 'Student', email: '', phone: '9876543210', program: 'Course',
      source: 'Website', stage: 'New', assigned: '', notes: '',
      currentClass: '', targetExam: '', preferredBatch: '', admissionTimeline: '',
    };
    expect((await saveRecord('leads', '', fields)).ok).toBe(false);
    expect((await removeRecord('leads', '11111111-1111-4111-8111-111111111111')).ok).toBe(false);
    expect(mocks.updateWorkspace).toHaveBeenCalledTimes(2);
  });

  it('blocks message and conversation mutations without a tenant', async () => {
    expect((await addMessage('conversation-id', 'Hello')).ok).toBe(false);
    expect((await updateConversation('conversation-id', 'Resolved')).ok).toBe(false);
    expect(mocks.updateWorkspace).toHaveBeenCalledTimes(2);
  });

  it('blocks follow-up creation and bulk imports without a tenant', async () => {
    expect((await createFollowUp('conversation-id', '2027-01-15', 'Call back')).ok).toBe(false);
    expect((await importLeads([])).ok).toBe(false);
    expect(mocks.updateWorkspace).toHaveBeenCalledTimes(2);
  });

  it('does not invoke the AI provider when workspace authentication fails', async () => {
    const result = await generateAiReply('conversation-id');
    expect(result).toEqual({
      ok: false,
      error: 'Could not generate an AI draft. Check the configured AI provider and try again.',
    });
    expect(mocks.generateTextWithProvider).not.toHaveBeenCalled();
  });

  it('rejects WhatsApp sending before loading credentials when no tenant is signed in', async () => {
    expect(await sendWhatsAppMessage('conversation-id', 'Hello')).toEqual({
      ok: false, error: 'Sign in to send WhatsApp messages.',
    });
    expect(mocks.getTenantContext).toHaveBeenCalledOnce();
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
  });
});
