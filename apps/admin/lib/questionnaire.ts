'use server';
import { schema } from '@koeda/db';
import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { audit } from './audit';
import { getDb } from './db';
import { requireAdmin } from './guard';

const text = z.object({ fr: z.string().trim().min(1).max(160), en: z.string().trim().max(160) });
const key = z.string().regex(/^[\w<>+-]{1,24}$/);
const input = z
  .array(z.object({ key: key.nullable(), label: text, options: z.array(z.object({ key: key.nullable(), label: text })).min(2).max(10) }))
  .min(1)
  .max(10);
export type QuestionDraft = z.input<typeof input>[number];

/** Clé stable d'une nouvelle question ou réponse, unique dans sa liste. */
const fresh = (prefix: string, taken: Set<string>) => {
  let k = `${prefix}${randomUUID().slice(0, 6)}`;
  while (taken.has(k)) k = `${prefix}${randomUUID().slice(0, 6)}`;
  taken.add(k);
  return k;
};

/**
 * Nouvelle version du questionnaire (C-26, CDC 7.2 et 7.6) : les questions en cours sont désactivées, la version
 * publiée les remplace pour les nouvelles agences ; les réponses déjà données gardent la leur. Les clés sont conservées
 * (statistiques de C-33 et de l'analytique, ex. « source »). L'anglais vide reprend le français.
 */
export async function publishQuestionnaire(raw: QuestionDraft[]): Promise<{ ok: true; version: number } | { ok: false; error: string }> {
  const admin = await requireAdmin('super');
  const v = input.safeParse(raw);
  if (!v.success) return { ok: false, error: 'Chaque question a un intitulé en français et 2 à 10 réponses (10 questions au plus).' };
  const q = schema.onboardingQuestions;
  const qKeys = new Set(v.data.map((x) => x.key).filter((k): k is string => !!k));
  if (qKeys.size !== v.data.filter((x) => x.key).length) return { ok: false, error: 'Deux questions portent la même clé.' };
  const rows = v.data.map((x) => {
    const oKeys = new Set(x.options.map((o) => o.key).filter((k): k is string => !!k));
    return {
      key: x.key ?? fresh('q', qKeys),
      label: { fr: x.label.fr, en: x.label.en || x.label.fr },
      options: x.options.map((o) => ({ key: o.key ?? fresh('o', oKeys), label: { fr: o.label.fr, en: o.label.en || o.label.fr } })),
    };
  });
  const version = await getDb().db.transaction(async (tx) => {
    await tx.select({ id: q.id }).from(q).where(eq(q.active, true)).for('update'); // deux publications simultanées : l'une attend l'autre
    const [{ max } = { max: 0 }] = await tx.select({ max: sql<number>`coalesce(max(${q.version}), 0)::int` }).from(q);
    const next = max + 1;
    await tx.update(q).set({ active: false }).where(eq(q.active, true));
    await tx.insert(q).values(rows.map((r, i) => ({ id: randomUUID(), key: r.key, version: next, position: i + 1, active: true, label: r.label, options: r.options })));
    await audit(admin, 'questionnaire.published', null, { version: next, questions: rows.length }, tx);
    return next;
  });
  revalidatePath('/settings/questionnaire');
  return { ok: true, version };
}
