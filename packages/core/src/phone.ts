import {
  AsYouType,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
  type CountryCode,
} from 'libphonenumber-js/min';

export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'empty' | 'too_short' | 'too_long' | 'invalid' };

/** Valide un numéro saisi pour un pays et le rend au format E.164 (docs/DATABASE.md § 1). */
export function checkPhone(input: string, country: string): PhoneCheck {
  if (!input.trim()) return { ok: false, reason: 'empty' };
  const length = validatePhoneNumberLength(input, country as CountryCode);
  if (length === 'TOO_SHORT') return { ok: false, reason: 'too_short' };
  if (length === 'TOO_LONG') return { ok: false, reason: 'too_long' };
  if (length) return { ok: false, reason: 'invalid' };
  const phone = parsePhoneNumberFromString(input, country as CountryCode);
  if (!phone || phone.country !== country) return { ok: false, reason: 'invalid' };
  if (!phone.isValid()) return { ok: false, reason: 'invalid' };
  return { ok: true, e164: phone.number };
}

export function callingCode(country: string): string {
  return getCountryCallingCode(country as CountryCode);
}

/** Numéro E.164 affiché au format du pays (« 6 77 12 34 56 »), pour l'éditer ou le lire. */
export function nationalPhone(e164: string): string {
  return parsePhoneNumberFromString(e164)?.formatNational() ?? e164;
}

/** Numéro E.164 affiché au format international lisible (« +237 6 77 12 34 56 »). */
export function displayPhone(e164: string): string {
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}

/** Numéro national mis en forme pendant la saisie (« 6 77 12 34 56 »), pour le pays choisi. */
export function formatAsYouType(input: string, country: string): string {
  return new AsYouType(country as CountryCode).input(input.replace(/[^\d]/g, ''));
}

/** Numéro collé avec son indicatif (« +237 6 77… ») : pays et chiffres nationaux, ou null s'il n'est pas reconnu. */
export function splitInternational(input: string): { country: string; national: string } | null {
  if (!input.trim().startsWith('+') && !input.trim().startsWith('00')) return null;
  const phone = parsePhoneNumberFromString(input.trim().replace(/^00/, '+'));
  return phone?.country ? { country: phone.country, national: phone.nationalNumber } : null;
}
