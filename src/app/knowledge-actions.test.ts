import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getTenantContext: vi.fn(),
  readWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
  generateTextWithProvider: vi.fn(),
}));

vi.mock('@/lib/supabase-auth', () => ({ getTenantContext: mocks.getTenantContext }));
vi.mock('@/lib/store', () => ({
  readWorkspace: mocks.readWorkspace,
  updateWorkspace: mocks.updateWorkspace,
}));
vi.mock('@/lib/ai/provider', () => ({ generateTextWithProvider: mocks.generateTextWithProvider }));
vi.mock('@/lib/knowledge-document', () => ({
  extractDocxText: vi.fn(),
  extractPdfText: vi.fn(),
}));
vi.mock('@/lib/public-network', () => ({ isPublicAddress: vi.fn(() => true) }));

import {
  deleteKnowledgeSource,
  importKnowledgeFile,
  importKnowledgeText,
  importKnowledgeWebsite,
  reviewKnowledgeItem,
} from './knowledge-actions';

const denied = {
  ok: false,
  error: 'Only institute owners, admins and managers can manage Knowledge Hub content.',
};
const item = { question: 'What courses are available?', answer: 'Several courses are available.', category: 'Course' };

describe('Knowledge Hub server-action authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTenantContext.mockResolvedValue(null);
  });

  it('rejects every Knowledge Hub mutation without an authenticated institute', async () => {
    const results = await Promise.all([
      importKnowledgeText('Guide', 'x'.repeat(80)),
      importKnowledgeFile('guide.txt', new File(['x'.repeat(80)], 'guide.txt')),
      importKnowledgeWebsite('https://example.com'),
      reviewKnowledgeItem('item-id', item, 'approve'),
      deleteKnowledgeSource('source-id'),
    ]);

    expect(results).toHaveLength(5);
    for (const result of results) expect(result).toEqual({ ok: false, error: 'Sign in required.' });
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
    expect(mocks.generateTextWithProvider).not.toHaveBeenCalled();
  });

  it('rejects every Knowledge Hub mutation for agents before processing content', async () => {
    mocks.getTenantContext.mockResolvedValue({
      user: { id: '11111111-1111-4111-8111-111111111111', email: 'agent@example.test' },
      accessToken: 'test-token',
      organizationId: '22222222-2222-4222-8222-222222222222',
      organizationName: 'Test Institute',
      role: 'agent',
    });

    const results = await Promise.all([
      importKnowledgeText('Guide', 'x'.repeat(80)),
      importKnowledgeFile('guide.txt', new File(['x'.repeat(80)], 'guide.txt')),
      importKnowledgeWebsite('https://example.com'),
      reviewKnowledgeItem('item-id', item, 'approve'),
      deleteKnowledgeSource('source-id'),
    ]);

    for (const result of results) expect(result).toEqual(denied);
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
    expect(mocks.generateTextWithProvider).not.toHaveBeenCalled();
  });

  it('fails closed when the institute membership lookup is unavailable', async () => {
    mocks.getTenantContext.mockRejectedValue(new Error('Supabase unavailable'));

    const result = await importKnowledgeText('Guide', 'x'.repeat(80));

    expect(result).toEqual({
      ok: false,
      error: 'Could not verify institute permissions. Please sign in again.',
    });
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
    expect(mocks.generateTextWithProvider).not.toHaveBeenCalled();
  });

  it('rejects invalid item IDs and decisions from authenticated managers', async () => {
    mocks.getTenantContext.mockResolvedValue({
      user: { id: '11111111-1111-4111-8111-111111111111', email: 'manager@example.test' },
      accessToken: 'test-token',
      organizationId: '22222222-2222-4222-8222-222222222222',
      organizationName: 'Test Institute',
      role: 'manager',
    });

    const review = await reviewKnowledgeItem(
      'not-a-uuid',
      item,
      'unexpected' as 'save',
    );
    const deletion = await deleteKnowledgeSource('not-a-uuid');

    expect(review).toEqual({ ok: false, error: 'Check the question and answer.' });
    expect(deletion).toEqual({ ok: false, error: 'Could not delete this source.' });
    expect(mocks.updateWorkspace).not.toHaveBeenCalled();
  });

  it('allows managers past the role gate and continues input validation', async () => {
    mocks.getTenantContext.mockResolvedValue({
      user: { id: '11111111-1111-4111-8111-111111111111', email: 'manager@example.test' },
      accessToken: 'test-token',
      organizationId: '22222222-2222-4222-8222-222222222222',
      organizationName: 'Test Institute',
      role: 'manager',
    });

    const result = await importKnowledgeText('', 'too short');
    expect(result).toEqual({ ok: false, error: 'Choose a text document under 100 KB.' });
    expect(mocks.getTenantContext).toHaveBeenCalledOnce();
    expect(mocks.readWorkspace).not.toHaveBeenCalled();
  });
});
