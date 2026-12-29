import { describe, expect, it } from 'vitest';
import { isPublicAddress } from './public-network';

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111', '2001:4860:4860::8888'])(
    'accepts public address %s', address => expect(isPublicAddress(address)).toBe(true),
  );
  it.each([
    '0.0.0.0', '10.0.0.1', '100.64.0.1', '127.0.0.1', '169.254.1.1',
    '172.16.0.1', '192.0.0.8', '192.0.2.10', '192.168.1.1',
    '198.18.0.1', '198.51.100.10', '203.0.113.10', '224.0.0.1',
    '255.255.255.255', '::1', 'fc00::1', 'fe80::1', '2001:db8::1',
    '2001:0:1::1', '2001:2::1', '2002::1', '3fff::1',
  ])('rejects private, reserved or special-use address %s', address => {
    expect(isPublicAddress(address)).toBe(false);
  });
  it('rejects malformed input', () => {
    expect(isPublicAddress('not-an-ip')).toBe(false);
    expect(isPublicAddress('')).toBe(false);
  });
});
