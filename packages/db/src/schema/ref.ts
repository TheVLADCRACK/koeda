import { boolean, char, jsonb, pgSchema, smallint, text, unique, uuid } from 'drizzle-orm/pg-core';

// Référentiels plateforme (CDC § 6.1), éditables depuis la console. Noms affichés : Intl.DisplayNames.
export const ref = pgSchema('ref');

export const currencies = ref.table('currencies', {
  code: char('code', { length: 3 }).primaryKey(), // ISO 4217
  decimals: smallint('decimals').notNull(),
});

export const countries = ref.table('countries', {
  code: char('code', { length: 2 }).primaryKey(), // ISO 3166-1 alpha-2
  currencyCode: char('currency_code', { length: 3 })
    .notNull()
    .references(() => currencies.code),
});

export const timezones = ref.table('timezones', {
  id: text('id').primaryKey(), // IANA, ex. Africa/Douala
  countryCode: char('country_code', { length: 2 })
    .notNull()
    .references(() => countries.code),
});

// Villes proposées à l'inscription : capitales des 54 pays + grandes villes du pays pilote.
// Une ville tapée par une agence reste sur l'agence ; la console voit celles absentes de la liste.
export const cities = ref.table(
  'cities',
  {
    id: uuid('id').primaryKey(),
    countryCode: char('country_code', { length: 2 })
      .notNull()
      .references(() => countries.code),
    name: text('name').notNull(),
  },
  (t) => [unique('cities_country_name').on(t.countryCode, t.name)],
);

/** Questionnaire d'onboarding versionné (CDC § 7.6) : modifier une question crée une nouvelle version. */
export type Localized = { fr: string; en: string };
export const onboardingQuestions = ref.table(
  'onboarding_questions',
  {
    id: uuid('id').primaryKey(),
    key: text('key').notNull(), // stable d'une version à l'autre
    version: smallint('version').notNull(),
    position: smallint('position').notNull(),
    active: boolean('active').notNull().default(true),
    label: jsonb('label').$type<Localized>().notNull(),
    options: jsonb('options').$type<{ key: string; label: Localized }[]>().notNull(),
  },
  (t) => [unique('onboarding_questions_key_version').on(t.key, t.version)],
);

/** Opérateurs Mobile Money couverts par KPay (docs/tools/k-pay, catalogue des providers). */
export const mobileMoneyOperators = ref.table('mobile_money_operators', {
  code: text('code').primaryKey(), // code provider KPay, ex. MTN_MOMO_CMR
  countryCode: char('country_code', { length: 2 })
    .notNull()
    .references(() => countries.code),
  name: text('name').notNull(),
});
