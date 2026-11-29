import { checkPhone } from '@koeda/core';
import { z } from 'zod';
import { getDb } from './db';

// Champs Koeda demandés à l'inscription (A-02) ou après Google / Apple (A-03). CDC § 7.1.
const contactSchema = z.object({
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  phone: z.string().max(32),
  whatsapp: z.string().max(32).optional(),
  whatsappSameAsPhone: z.boolean(),
  acceptTerms: z.literal(true),
  marketingOptIn: z.boolean(),
  locale: z.enum(['fr', 'en']),
});

const nameSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
});

export type ProfileError = { field: string; reason: string };

export type Contact = {
  countryCode: string;
  phone: string;
  whatsapp: string;
  marketingOptIn: boolean;
  locale: 'fr' | 'en';
  termsAcceptedAt: Date;
};

async function countryExists(code: string) {
  const { rowCount } = await getDb().pool.query('select 1 from ref.countries where code = $1', [code]);
  return rowCount === 1;
}

export async function parseContact(input: unknown): Promise<Contact | ProfileError> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return { field: String(parsed.error.issues[0]?.path[0] ?? 'form'), reason: 'invalid' };
  }
  const c = parsed.data;
  if (!(await countryExists(c.countryCode))) return { field: 'countryCode', reason: 'invalid' };
  const phone = checkPhone(c.phone, c.countryCode);
  if (!phone.ok) return { field: 'phone', reason: phone.reason };
  const whatsapp = c.whatsappSameAsPhone ? phone : checkPhone(c.whatsapp ?? '', c.countryCode);
  if (!whatsapp.ok) return { field: 'whatsapp', reason: whatsapp.reason };
  return {
    countryCode: c.countryCode,
    phone: phone.e164,
    whatsapp: whatsapp.e164,
    marketingOptIn: c.marketingOptIn,
    locale: c.locale,
    termsAcceptedAt: new Date(),
  };
}

export async function parseSignUpProfile(input: unknown) {
  const names = nameSchema.safeParse(input);
  if (!names.success) {
    return { field: String(names.error.issues[0]?.path[0] ?? 'form'), reason: 'invalid' } as ProfileError;
  }
  const contact = await parseContact(input);
  if ('field' in contact) return contact;
  return { ...names.data, ...contact };
}

export const isProfileError = (v: object): v is ProfileError => 'field' in v && 'reason' in v;
