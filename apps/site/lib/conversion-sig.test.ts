import { describe, expect, it } from 'vitest';
import { signConversion, verifyConversion } from './conversion-sig';

const secret = 'x'.repeat(40);
const raw = JSON.stringify({ kv: 'abc', eventId: 'e1' });

describe('verifyConversion', () => {
  it('accepte une signature valide dans la fenêtre', () => {
    const ts = String(Date.now());
    expect(verifyConversion(secret, ts, signConversion(secret, ts, raw), raw)).toBe(true);
  });
  it('refuse un corps modifié, un mauvais secret, un horodatage périmé', () => {
    const ts = String(Date.now());
    const sig = signConversion(secret, ts, raw);
    expect(verifyConversion(secret, ts, sig, raw + ' ')).toBe(false);
    expect(verifyConversion('y'.repeat(40), ts, sig, raw)).toBe(false);
    const old = String(Date.now() - 6 * 60_000);
    expect(verifyConversion(secret, old, signConversion(secret, old, raw), raw)).toBe(false);
    expect(verifyConversion(secret, null, sig, raw)).toBe(false);
  });
});
