import { sql } from 'drizzle-orm';
import { bigint, check, date, index, jsonb, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { agencies, app, members } from './app.ts';
import { user } from './auth.ts';
import { drivers } from './network.ts';

// RH et paie simple (CDC § 8.20) et journal d'activité (CDC § 8.12).

const agencyId = () =>
  uuid('agency_id')
    .notNull()
    .references(() => agencies.id, { onDelete: 'cascade' });
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const author = () => uuid('created_by').references(() => user.id, { onDelete: 'set null' });
// Une ligne concerne soit un membre de l'équipe, soit un livreur.
const person = () => ({
  memberId: uuid('member_id').references(() => members.id, { onDelete: 'cascade' }),
  driverId: uuid('driver_id').references(() => drivers.id),
});
const onePerson = (t: { memberId: unknown; driverId: unknown }) => sql`(${t.memberId} is null) <> (${t.driverId} is null)`;

/** Fiche employé : salaire fixe (facultatif), date d'entrée, notes internes. */
export const employeeFiles = app.table(
  'employee_files',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    ...person(),
    salary: bigint('salary', { mode: 'number' }),
    hiredOn: date('hired_on'),
    notes: text('notes'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('employee_files_member').on(t.memberId),
    uniqueIndex('employee_files_driver').on(t.driverId),
    check('employee_files_person', onePerson(t)),
    check('employee_files_salary', sql`${t.salary} >= 0`),
    check('employee_files_notes', sql`char_length(${t.notes}) <= 1000`),
  ],
);

/** Prime ponctuelle, en ajout seulement ; une erreur se corrige par une prime inverse. */
export const bonuses = app.table(
  'bonuses',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    ...person(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    reason: text('reason').notNull(),
    on: date('on').notNull(),
    reverses: uuid('reverses'),
    clientRequestId: uuid('client_request_id').notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('bonuses_request').on(t.agencyId, t.clientRequestId),
    index('bonuses_person').on(t.agencyId, t.on),
    check('bonuses_person', onePerson(t)),
    check('bonuses_amount', sql`${t.amount} <> 0`),
    check('bonuses_reason', sql`char_length(${t.reason}) between 3 and 200`),
  ],
);

/** Paie du mois marquée « payée » (le paiement se fait hors de Koeda) ; montant figé au moment du marquage. */
export const payrollPayments = app.table(
  'payroll_payments',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    ...person(),
    month: date('month').notNull(), // premier jour du mois
    net: bigint('net', { mode: 'number' }).notNull(),
    createdBy: author(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('payroll_member_month').on(t.memberId, t.month),
    uniqueIndex('payroll_driver_month').on(t.driverId, t.month),
    check('payroll_person', onePerson(t)),
  ],
);

/**
 * Journal d'activité : seulement ce qui n'est tracé nulle part ailleurs (équipe, permissions, sessions, réseau, paramètres).
 * Les commandes, l'argent et le stock ont déjà leur historique en ajout seulement ; le journal les lit sans les copier.
 */
export const activityLog = app.table(
  'activity_log',
  {
    id: uuid('id').primaryKey(),
    agencyId: agencyId(),
    actorId: uuid('actor_id').references(() => user.id, { onDelete: 'set null' }),
    kind: text('kind').notNull(),
    data: jsonb('data').notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [index('activity_log_agency').on(t.agencyId, t.createdAt), check('activity_log_kind', sql`char_length(${t.kind}) between 1 and 60`)],
);
