import { describe, expect, it } from 'vitest';
import { callingCode, checkPhone } from './phone.ts';

describe('checkPhone', () => {
  it('accepte un numéro camerounais et le met en E.164', () => {
    expect(checkPhone('6 77 12 34 56', 'CM')).toEqual({ ok: true, e164: '+237677123456' });
    expect(checkPhone('+237 677123456', 'CM')).toEqual({ ok: true, e164: '+237677123456' });
  });

  it('signale un numéro incomplet', () => {
    expect(checkPhone('6 77 12 34', 'CM')).toEqual({ ok: false, reason: 'too_short' });
  });

  it("refuse un numéro d'un autre pays et une saisie vide", () => {
    expect(checkPhone('+225 07 07 07 07 07', 'CM').ok).toBe(false);
    expect(checkPhone('  ', 'CM')).toEqual({ ok: false, reason: 'empty' });
  });

  it("donne l'indicatif du pays", () => {
    expect(callingCode('CM')).toBe('237');
    expect(callingCode('NG')).toBe('234');
  });
});

describe('affichage', () => {
  it('formate un numéro enregistré', async () => {
    const { nationalPhone, displayPhone } = await import('./phone.ts');
    expect(nationalPhone('+237677123456')).toBe('6 77 12 34 56');
    expect(displayPhone('+237677123456')).toBe('+237 6 77 12 34 56');
  });
});

describe('saisie du numéro du livreur', () => {
  it('met en forme et reconnaît un numéro collé avec indicatif', async () => {
    const { formatAsYouType, splitInternational } = await import('./phone.ts');
    expect(formatAsYouType('677123456', 'CM')).toBe('6 77 12 34 56');
    expect(splitInternational('+237 6 77 12 34 56')).toEqual({ country: 'CM', national: '677123456' });
    expect(splitInternational('677123456')).toBeNull();
  });
});
