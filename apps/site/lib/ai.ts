import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { eq } from 'drizzle-orm';
import { decrypt } from './crypto';
import { db, schema } from './db';
import { env } from './env';

// Rédaction assistée des articles (admin seulement). Clé chiffrée dans les intégrations, sinon AI_API_KEY du .env.
const SYSTEM = `Tu aides à rédiger le blog de Koeda, logiciel de gestion pour agences de livraison en Afrique francophone.
Écris en français naturel, au vouvoiement, avec des phrases de longueurs variées et des exemples concrets du terrain (Douala, Yaoundé, Abidjan, Cotonou, Lomé).
N'invente aucun chiffre, aucune statistique, aucun témoignage : si un fait demande une source, signale-le entre crochets [À VÉRIFIER].
Réponds uniquement avec le texte demandé, en paragraphes séparés par une ligne vide, sans titre ni mise en forme Markdown.`;

async function client() {
  const [row] = await db.select().from(schema.integrations).where(eq(schema.integrations.key, 'ai')).limit(1);
  const apiKey = row ? decrypt(row.ciphertext) : env().AI_API_KEY;
  if (!apiKey) throw new Error('Clé de rédaction IA non configurée (Intégrations).');
  return { anthropic: new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 }), model: row?.meta.model || 'claude-opus-5-5' };
}

export async function aiComplete(instruction: string, context: string) {
  const { anthropic, model } = await client();
  const response = await anthropic.beta.messages.create({
    model,
    max_tokens: 4000,
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: `${context}\n\nDemande : ${instruction}` }],
  });
  if (response.stop_reason === 'refusal') throw new Error('Demande refusée par le modèle.');
  const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
  if (!text) throw new Error('Réponse vide.');
  return text;
}
