import 'server-only';
import { eq } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';

export type Pricing = {
  currency: string;
  plans: Record<'essentiel' | 'pro' | 'business', number>;
  trialDays: number;
  yearlyDiscount: number;
  fetchedAt: string;
};

/**
 * Tarifs lus dans l'app (source de vérité, jamais recopiés à la main). Si l'app ne répond pas,
 * dernière valeur valide gardée en base du site : la page tarifs reste servie même si le VPS tombe.
 */
export async function getPricing(): Promise<Pricing | null> {
  // Adresse déduite de celle de l'app (NEXT_PUBLIC_APP_URL) : une seule variable à renseigner.
  const url = `${env().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/api/public/pricing`;
  {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000), next: { revalidate: 3600 } });
      if (res.ok) {
        const data = (await res.json()) as Omit<Pricing, 'fetchedAt'>;
        if (data.plans?.essentiel > 0 && data.plans.pro > 0 && data.plans.business > 0) {
          const value = { ...data, fetchedAt: new Date().toISOString() };
          await db
            .insert(schema.settings)
            .values({ key: 'pricing', value })
            .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } })
            .catch((e) => console.error('[tarifs] copie de secours non enregistrée', e.cause?.message ?? e.message));
          return value;
        }
      }
      console.warn('[tarifs] réponse inattendue de l\'app', res.status);
    } catch (e) {
      console.warn('[tarifs] app injoignable, copie de secours utilisée', (e as Error).message);
    }
  }
  try {
    const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'pricing')).limit(1);
    return (row?.value as Pricing | undefined) ?? null;
  } catch (e) {
    console.error('[tarifs] copie de secours illisible', (e as Error).message);
    return null;
  }
}

/** Prix annuel = 12 mois avec la remise (même règle que planPrice de @koeda/core). */
export const yearly = (monthly: number, discount: number) => Math.round(monthly * 12 * (1 - discount));
export const fcfa = (n: number, lang: 'fr' | 'en') => `${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(n).replace(/ | /g, ' ')} F`;
