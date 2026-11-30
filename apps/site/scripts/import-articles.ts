// Importe les articles de content/articles/*.md dans la base du site, publiés, avec couverture dans Neon Storage.
// Rejouable : un article déjà présent (même adresse) est mis à jour, sa couverture gardée sauf avec --covers.
// Usage : npm run import:articles -w @koeda/site [-- --only=slug] [--covers] [--draft] [--check (contrôle seul, rien n'est écrit)]
// Couverture : photo Unsplash (UNSPLASH_ACCESS_KEY) ou Pexels (PEXELS_API_KEY) par leurs API officielles si une clé
// est présente, sinon illustration vectorielle générée aux couleurs de Koeda.
import { readdir, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { plainText, readingMinutes, slugify, wordCount } from '@/lib/doc';
import { parseArticle } from '@/lib/markdown';
import { env } from '@/lib/env';
import { processImage } from '@/lib/images';
import { seoChecks, seoScore } from '@/lib/seo-score';
import { putObject } from '@/lib/storage';

const { values: opts } = parseArgs({ options: { only: { type: 'string' }, covers: { type: 'boolean' }, draft: { type: 'boolean' }, check: { type: 'boolean' }, site: { type: 'string' } } });
const DIR = new URL('../content/articles/', import.meta.url);

type Front = Record<string, string>;

// ---------- Couverture ----------

const PALETTES: Record<string, [string, string, string]> = {
  'gestion-agence': ['#2b44d9', '#ebeefc', '#0e1747'],
  livreurs: ['#1fb866', '#e8f8ef', '#0e1747'],
  'paiement-livraison': ['#f59e0b', '#fef4e2', '#0e1747'],
  'e-commerce-whatsapp': ['#16a34a', '#eaf7ee', '#0e1747'],
  expeditions: ['#7c3aed', '#f1ebfd', '#0e1747'],
  outils: ['#0891b2', '#e6f6fa', '#0e1747'],
  'equipe-paie': ['#db2777', '#fcebf3', '#0e1747'],
};

/** Illustration 1600 × 900 : trajet en pointillés, repères et colis, variée d'un article à l'autre. */
export function coverSvg(slug: string, category: string) {
  const [accent, soft, ink] = PALETTES[category] ?? PALETTES['gestion-agence']!;
  let seed = [...slug].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pts = Array.from({ length: 5 }, (_, i) => [180 + i * 310 + rnd() * 80, 200 + rnd() * 500]);
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x!.toFixed(0)} ${y!.toFixed(0)}`).join(' ');
  const blobs = Array.from({ length: 6 }, () => `<circle cx="${(rnd() * 1600).toFixed(0)}" cy="${(rnd() * 900).toFixed(0)}" r="${(60 + rnd() * 160).toFixed(0)}" fill="${accent}" opacity="${(0.05 + rnd() * 0.08).toFixed(2)}"/>`).join('');
  const pins = pts.map(([x, y], i) =>
    i === 0 || i === pts.length - 1
      ? `<g transform="translate(${x!.toFixed(0)} ${y!.toFixed(0)})"><path d="M0 0c-22-30-40-48-40-72a40 40 0 0 1 80 0c0 24-18 42-40 72z" fill="${i ? accent : ink}"/><circle cy="-72" r="15" fill="#fff"/></g>`
      : `<circle cx="${x!.toFixed(0)}" cy="${y!.toFixed(0)}" r="14" fill="#fff" stroke="${accent}" stroke-width="6"/>`,
  ).join('');
  const box = (x: number, y: number, s: number) =>
    `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(rnd() * 16 - 8).toFixed(1)})"><rect width="${s}" height="${s * 0.8}" rx="14" fill="#fff" stroke="${ink}" stroke-width="5"/><path d="M${s * 0.4} 0v${s * 0.8}M${s * 0.6} 0v${s * 0.8}" stroke="${accent}" stroke-width="8"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="${soft}"/>${blobs}<path d="${path}" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 22"/>${pins}${box(1150 + rnd() * 200, 560 + rnd() * 140, 150)}${box(120 + rnd() * 200, 600 + rnd() * 120, 110)}</svg>`;
}

type Photo = { buf: Buffer; source: string; sourceUrl: string; author: string; license: string; credit: string };

async function stockPhoto(query: string): Promise<Photo | null> {
  const ua = { 'user-agent': 'koeda-site-import' };
  if (process.env.UNSPLASH_ACCESS_KEY) {
    const auth = { ...ua, Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` };
    const r = await fetch(`https://api.unsplash.com/search/photos?orientation=landscape&per_page=1&query=${encodeURIComponent(query)}`, { headers: auth });
    const p = r.ok ? ((await r.json()) as { results: { urls: { raw: string }; links: { html: string; download_location: string }; user: { name: string } }[] }).results[0] : undefined;
    if (p) {
      await fetch(p.links.download_location, { headers: auth }); // exigé par les règles de l'API Unsplash
      const img = await fetch(`${p.urls.raw}&w=1600&fm=jpg&q=80`);
      if (img.ok) return { buf: Buffer.from(await img.arrayBuffer()), source: 'unsplash', sourceUrl: p.links.html, author: p.user.name, license: 'Licence Unsplash', credit: `Photo : ${p.user.name} sur Unsplash` };
    }
  }
  if (process.env.PEXELS_API_KEY) {
    const r = await fetch(`https://api.pexels.com/v1/search?orientation=landscape&per_page=1&query=${encodeURIComponent(query)}`, { headers: { ...ua, Authorization: process.env.PEXELS_API_KEY } });
    const p = r.ok ? ((await r.json()) as { photos: { url: string; photographer: string; src: { large2x: string } }[] }).photos[0] : undefined;
    if (p) {
      const img = await fetch(p.src.large2x);
      if (img.ok) return { buf: Buffer.from(await img.arrayBuffer()), source: 'pexels', sourceUrl: p.url, author: p.photographer, license: 'Licence Pexels', credit: `Photo : ${p.photographer} sur Pexels` };
    }
  }
  return null;
}

/** Connexion au stockage parfois lente depuis un poste local : jusqu'à 4 essais espacés. */
async function retry<T>(fn: () => Promise<T>, n = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= n) throw e;
      console.warn(`  stockage : nouvel essai (${i})`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

async function uploadCover(front: Front) {
  const photo = front.photo ? await stockPhoto(front.photo).catch((e) => (console.warn(`  photo indisponible : ${e}`), null)) : null;
  const buf = photo?.buf ?? Buffer.from(coverSvg(front.slug!, front.category!));
  const img = await processImage(buf);
  const id = randomUUID();
  const key = `media/${id}`;
  for (const f of img.files) await retry(() => putObject(`${key}/${f.w}.webp`, f.data, 'image/webp'));
  const [row] = await db.insert(schema.media).values({
    id, key, width: img.width, height: img.height, sizes: img.sizes, bytes: img.files.reduce((s, f) => s + f.data.length, 0),
    alt: front.coverAlt!, source: photo?.source ?? 'personnelle', sourceUrl: photo?.sourceUrl ?? null, author: photo?.author ?? 'Koeda',
    license: photo?.license ?? 'Illustration Koeda', credit: photo?.credit ?? null, originalName: `${front.slug}.webp`,
  }).returning({ id: schema.media.id });
  return row!.id;
}

// ---------- Import ----------

async function main() {
  const p = schema.posts;
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.md')).sort();
  const [author] = await db.select({ id: schema.authors.id }).from(schema.authors).where(eq(schema.authors.slug, 'equipe-koeda'));
  if (!author) throw new Error('Auteur « equipe-koeda » absent : lancez d\'abord npm run db:seed.');
  const cats = new Map((await db.select({ id: schema.categories.id, slug: schema.categories.slug }).from(schema.categories)).map((c) => [c.slug, c.id]));
  const host = new URL(env().NEXT_PUBLIC_SITE_URL).host;
  const start = Date.now();
  const weak: string[] = [];

  for (const [i, f] of files.entries()) {
    const { front, doc, faq } = parseArticle(await readFile(new URL(f, DIR), 'utf8'));
    const slug = slugify(front.slug!);
    if (opts.only && opts.only !== slug) continue;
    if (opts.check) {
      const doc2 = doc, text2 = plainText(doc2);
      const checks = seoChecks({ title: front.title!, excerpt: front.excerpt!, slug, focusKeyword: front.keyword!, seoTitle: front.seoTitle!, seoDescription: front.seoDescription!, content: doc2, faqCount: faq.length, hasCover: true, siteHost: host });
      const ko = checks.filter((c) => !c.ok).map((c) => `${c.label}${c.hint ? ` [${c.hint}]` : ''}`);
      console.log(`${ko.length ? '✗' : '✓'} ${slug}  ${wordCount(text2)} mots${ko.length ? `  →  ${ko.join(', ')}` : ''}`);
      continue;
    }
    const categoryId = cats.get(front.category!);
    if (!categoryId) throw new Error(`${f} : catégorie inconnue ${front.category}`);
    const [old] = await db.select({ id: p.id, coverId: p.coverId, publishedAt: p.publishedAt }).from(p).where(and(eq(p.lang, 'fr'), eq(p.slug, slug)));
    const coverId = old?.coverId && !opts.covers ? old.coverId : await uploadCover({ ...front, slug });

    const text = plainText(doc);
    const words = wordCount(text);
    const seo = { title: front.title!, excerpt: front.excerpt!, slug, focusKeyword: front.keyword!, seoTitle: front.seoTitle!, seoDescription: front.seoDescription!, content: doc };
    const checks = seoChecks({ ...seo, faqCount: faq.length, hasCover: true, siteHost: host });
    const score = seoScore(checks);
    if (score < 100) weak.push(`${slug} (${score}) : ${checks.filter((c) => !c.ok).map((c) => `${c.label}${c.hint ? ` [${c.hint}]` : ''}`).join(', ')}`);
    // Ordre du plan éditorial : le premier fichier est le plus récent.
    const publishedAt = old?.publishedAt ?? new Date(start - i * 60_000);
    const row = {
      ...seo, secondaryKeywords: (front.keywords ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      status: opts.draft ? ('draft' as const) : ('published' as const), publishedAt: opts.draft ? null : publishedAt,
      categoryId, authorId: author.id, coverId, internalNotes: front.notes ?? null,
      wordCount: words, readingMinutes: readingMinutes(words), seoScore: score, searchText: text.slice(0, 20000), updatedAt: new Date(),
    };

    await db.transaction(async (tx) => {
      const id = old?.id ?? randomUUID();
      if (old) await tx.update(p).set(row).where(eq(p.id, id));
      else await tx.insert(p).values({ id, lang: 'fr', ...row });
      await tx.delete(schema.postFaq).where(eq(schema.postFaq.postId, id));
      if (faq.length) await tx.insert(schema.postFaq).values(faq.map((q, n) => ({ postId: id, position: n, ...q })));
      await tx.delete(schema.postTags).where(eq(schema.postTags.postId, id));
      for (const name of new Set((front.tags ?? '').split(',').map((s) => s.trim()).filter(Boolean))) {
        const tslug = slugify(name);
        if (!tslug || tslug === 'admin') continue;
        const [tag] = await tx.insert(schema.tags).values({ lang: 'fr', slug: tslug, name }).onConflictDoUpdate({ target: [schema.tags.lang, schema.tags.slug], set: { name } }).returning({ id: schema.tags.id });
        await tx.insert(schema.postTags).values({ postId: id, tagId: tag!.id }).onConflictDoNothing();
      }
      await tx.insert(schema.postRevisions).values({ postId: id, snapshot: { ...row, faq, tags: front.tags ?? '' } });
    });
    console.log(`${old ? 'mis à jour' : 'créé     '}  ${slug}  ${words} mots  SEO ${score}`);
  }
  if (weak.length) console.warn(`\nScore SEO incomplet :\n${weak.join('\n')}`);
  // Le site en ligne recalcule ses pages (sinon : au plus tard dans l'heure, ou au prochain déploiement).
  const site = opts.site ?? env().NEXT_PUBLIC_SITE_URL;
  const r = await fetch(`${site}/api/cron/revalidate`, { headers: { Authorization: `Bearer ${env().CRON_SECRET}` } }).catch(() => null);
  console.log(r?.ok ? `\nTerminé. Pages du blog mises à jour sur ${site}.` : `\nTerminé. ${site} injoignable : pages du blog mises à jour au plus tard dans l'heure.`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
