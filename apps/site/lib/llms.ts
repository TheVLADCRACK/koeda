import 'server-only';
import { desc } from 'drizzle-orm';
import { dict } from '@/content';
import { db, schema } from './db';
import { plainText, type DocNode } from './doc';
import { getPricing } from './pricing';
import { SITE_URL } from './site';
import { published } from './blog';

const money = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n).replace(/ | /g, ' ')} F CFA`;

/** llms.txt (format llmstxt.org) : titre, résumé, sections de liens vers les pages clés et les meilleurs articles. */
export async function llmsTxt() {
  const t = dict('fr');
  const posts = await db.select({ slug: schema.posts.slug, title: schema.posts.title, excerpt: schema.posts.excerpt }).from(schema.posts).where(published()).orderBy(desc(schema.posts.publishedAt)).limit(30).catch(() => []);
  const link = (title: string, path: string, note: string) => `- [${title}](${SITE_URL}${path}): ${note}`;
  return [
    '# Koeda',
    '',
    `> ${t.meta.defaultDescription}`,
    '',
    "Koeda est un logiciel en ligne (SaaS) pour les agences de livraison d'Afrique francophone : saisie des commandes par collage du message WhatsApp, pipeline de livraison, application Android pour les livreurs, caisse du soir, relevés et reversements aux e-commerçants (partenaires), stock déposé, expéditions inter-villes, statistiques. Développé par Nerix à Yaoundé (Cameroun).",
    '',
    '## Produit',
    link('Fonctionnalités', '/fonctionnalites', t.features.sub),
    link('Tarifs', '/tarifs', 'Formules Essentiel, Pro et Business, essai gratuit de 14 jours, paiement par Mobile Money'),
    link('Comment ça marche', '/comment-ca-marche', t.how.sub),
    link('Application livreur', '/livreur', "Téléchargement de l'APK Android et guide d'installation"),
    link('Simulateur de pertes', '/simulateur', t.simulator.sub),
    link('Aide et FAQ', '/aide', t.help.sub),
    '',
    '## Blog',
    ...(posts.length ? posts.map((p) => link(p.title, `/blog/${p.slug}`, p.excerpt.slice(0, 160))) : ['- Les premiers articles arrivent bientôt.']),
    '',
    '## Optional',
    link('Version longue pour les assistants IA', '/llms-full.txt', 'Description complète, offres, FAQ et articles publiés en texte brut'),
    link('English version', '/en', 'Site in English'),
    '',
  ].join('\n');
}

/** llms-full.txt : description complète, offres et prix à jour, FAQ et contenu des articles publiés. */
export async function llmsFullTxt() {
  const t = dict('fr');
  const pricing = await getPricing().catch(() => null);
  const posts = await db.select({ slug: schema.posts.slug, title: schema.posts.title, excerpt: schema.posts.excerpt, content: schema.posts.content, updatedAt: schema.posts.updatedAt }).from(schema.posts).where(published()).orderBy(desc(schema.posts.publishedAt)).catch(() => []);
  const out = [`# Koeda — ${t.meta.tagline}`, '', t.meta.defaultDescription, '', `Site : ${SITE_URL}`, '', '## Fonctionnalités', ''];
  for (const s of t.features.sections) out.push(`### ${s.title}`, s.body, ...s.points.map((p) => `- ${p}`), '');
  out.push('## Offres et prix', '');
  if (pricing) {
    for (const id of ['essentiel', 'pro', 'business'] as const) {
      const p = t.pricing.plans[id];
      out.push(`### ${p.name} — ${money(pricing.plans[id])} par mois`, p.for, ...p.features.map((f) => `- ${f}`), '');
    }
    out.push(`Paiement annuel : ${Math.round(pricing.yearlyDiscount * 100)} % de remise. Essai gratuit de ${pricing.trialDays} jours. ${t.pricing.unavailable}`, '');
  } else out.push(`Voir ${SITE_URL}/tarifs`, '');
  out.push('## Questions fréquentes', '');
  for (const g of t.help.groups) for (const i of g.items) out.push(`### ${i.q}`, i.a, '');
  out.push('## Articles du blog', '');
  for (const p of posts) out.push(`### ${p.title}`, `${SITE_URL}/blog/${p.slug} (mis à jour le ${p.updatedAt.toISOString().slice(0, 10)})`, '', p.excerpt, '', plainText(p.content as DocNode), '');
  return out.join('\n');
}
