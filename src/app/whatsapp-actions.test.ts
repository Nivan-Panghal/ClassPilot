import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getTenantContext: vi.fn() }));
vi.mock('@/lib/supabase-auth', () => ({ getTenantContext: mocks.getTenantContext }));

import {
  connectWhatsAppBusiness,
  disconnectWhatsAppBusiness,
  listWhatsAppConnections,
  refreshWhatsAppConnectionHealth,
} from './whatsapp-actions';

const owner = {
  user: { id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.test' },
  accessToken: 'test-access-token',
  organizationId: '22222222-2222-4222-8222-222222222222',
  organizationName: 'Example Institute',
  role: 'owner' as const,
};

describe('WhatsApp connection server-action authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTenantContext.mockResolvedValue(null);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('rejects unauthenticated callers before any provider or storage request', async () => {
    expect((await listWhatsAppConnections()).ok).toBe(false);
    expect((await refreshWhatsAppConnectionHealth('12345678901')).ok).toBe(false);
    expect((await connectWhatsAppBusiness({
      wabaId: '12345678901',
      phoneNumberId: '98765432109',
      accessToken: 'x'.repeat(30),
    })).ok).toBe(false);
    expect((await disconnectWhatsAppBusiness('12345678901')).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects agents before loading credentials or contacting Meta', async () => {
    mocks.getTenantContext.mockResolvedValue({ ...owner, role: 'agent' });

    expect((await listWhatsAppConnections()).ok).toBe(false);
    expect((await refreshWhatsAppConnectionHealth('12345678901')).ok).toBe(false);
    expect((await connectWhatsAppBusiness({
      wabaId: '12345678901',
      phoneNumberId: '98765432109',
      accessToken: 'x'.repeat(30),
    })).ok).toBe(false);
    expect((await disconnectWhatsAppBusiness('12345678901')).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects malformed connection identifiers before making network requests', async () => {
    mocks.getTenantContext.mockResolvedValue(owner);

    expect((await refreshWhatsAppConnectionHealth('invalid')).ok).toBe(false);
    expect((await disconnectWhatsAppBusiness('invalid')).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects malformed connection payloads before checking tenant credentials', async () => {
    expect((await connectWhatsAppBusiness({
      wabaId: 'not-an-id',
      phoneNumberId: 'bad',
      accessToken: 'short',
    })).ok).toBe(false);
    expect(mocks.getTenantContext).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fails closed when tenant membership lookup throws', async () => {
    mocks.getTenantContext.mockRejectedValue(new Error('Supabase unavailable'));

    expect((await listWhatsAppConnections()).ok).toBe(false);
    expect((await connectWhatsAppBusiness({
      wabaId: '12345678901',
      phoneNumberId: '98765432109',
      accessToken: 'x'.repeat(30),
    })).ok).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
