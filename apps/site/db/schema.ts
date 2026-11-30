// Schéma de la base koeda-site (Neon). Indépendant de packages/db : aucune donnée de l'application ici.
// Les utilisateurs et sessions sont dans le schéma neon_auth (géré par Neon Auth) ; on n'y référence que user_id (texte).
import { sql } from 'drizzle-orm';
import {
  bigserial, boolean, check, date, index, integer, jsonb, pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const ts = (n: string) => timestamp(n, { withTimezone: true });
const created = () => ts('created_at').notNull().defaultNow();
const notAdmin = (col: unknown) => sql`${col} <> 'admin'`;

export const authors = pgTable('authors', {
  id: id(),
  userId: text('user_id'),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  role: text('role'),
  bio: text('bio'),
  avatarKey: text('avatar_key'),
  sameAs: jsonb('same_as').$type<string[]>().notNull().default([]),
  createdAt: created(),
});

export const categories = pgTable(
  'categories',
  {
    id: id(),
    lang: text('lang').notNull().default('fr'),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    intro: text('intro'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    position: integer('position').notNull().default(0),
    createdAt: created(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('categories_lang_slug').on(t.lang, t.slug), check('categories_slug_admin', notAdmin(t.slug))],
);

export const tags = pgTable(
  'tags',
  { id: id(), lang: text('lang').notNull().default('fr'), slug: text('slug').notNull(), name: text('name').notNull() },
  (t) => [uniqueIndex('tags_lang_slug').on(t.lang, t.slug), check('tags_slug_admin', notAdmin(t.slug))],
);

export const media = pgTable(
  'media',
  {
    id: id(),
    key: text('key').notNull().unique(), // préfixe des fichiers dans le bucket (media/<uuid>)
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sizes: jsonb('sizes').$type<number[]>().notNull(), // largeurs générées en WebP
    bytes: integer('bytes').notNull(),
    alt: text('alt').notNull().default(''),
    source: text('source').notNull().default('personnelle'), // unsplash | pexels | personnelle | capture
    sourceUrl: text('source_url'),
    author: text('author'),
    license: text('license'),
    credit: text('credit'),
    originalName: text('original_name'),
    createdAt: created(),
  },
  (t) => [index('media_created').on(t.createdAt)],
);

export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export const posts = pgTable(
  'posts',
  {
    id: id(),
    lang: text('lang').notNull().default('fr'),
    translationOf: uuid('translation_of'),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull().default(''),
    content: jsonb('content').notNull().default({ type: 'doc', content: [] }),
    status: text('status').$type<PostStatus>().notNull().default('draft'),
    publishedAt: ts('published_at'),
    scheduledAt: ts('scheduled_at'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    authorId: uuid('author_id').references(() => authors.id, { onDelete: 'set null' }),
    coverId: uuid('cover_id').references(() => media.id, { onDelete: 'set null' }),
    focusKeyword: text('focus_keyword'),
    secondaryKeywords: jsonb('secondary_keywords').$type<string[]>().notNull().default([]),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    canonical: text('canonical'),
    noindex: boolean('noindex').notNull().default(false),
    readingMinutes: smallint('reading_minutes').notNull().default(1),
    wordCount: integer('word_count').notNull().default(0),
    seoScore: smallint('seo_score').notNull().default(0),
    isTest: boolean('is_test').notNull().default(false),
    internalNotes: text('internal_notes'),
    searchText: text('search_text').notNull().default(''),
    createdAt: created(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('posts_lang_slug').on(t.lang, t.slug),
    index('posts_status_pub').on(t.status, t.publishedAt),
    index('posts_category').on(t.categoryId),
    check('posts_slug_admin', notAdmin(t.slug)),
    check('posts_status', sql`${t.status} in ('draft','scheduled','published','archived')`),
  ],
);

export const postTags = pgTable(
  'post_tags',
  {
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] })],
);

export const postFaq = pgTable(
  'post_faq',
  {
    id: id(),
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
  },
  (t) => [index('post_faq_post').on(t.postId)],
);

export const postRevisions = pgTable(
  'post_revisions',
  {
    id: id(),
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    snapshot: jsonb('snapshot').notNull(), // titre, chapeau, contenu, SEO, FAQ au moment de l'enregistrement
    authorEmail: text('author_email'),
    createdAt: created(),
  },
  (t) => [index('post_revisions_post').on(t.postId, t.createdAt)],
);

export const postComments = pgTable(
  'post_comments',
  {
    id: id(),
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    quote: text('quote').notNull(),
    body: text('body').notNull(),
    authorEmail: text('author_email').notNull(),
    resolvedAt: ts('resolved_at'),
    createdAt: created(),
  },
  (t) => [index('post_comments_post').on(t.postId)],
);

export const redirects = pgTable(
  'redirects',
  {
    id: id(),
    fromPath: text('from_path').notNull().unique(),
    toPath: text('to_path').notNull(),
    origin: text('origin').notNull().default('manual'), // auto | manual
    hits: integer('hits').notNull().default(0),
    lastHitAt: ts('last_hit_at'),
    createdAt: created(),
  },
  (t) => [check('redirects_no_loop', sql`${t.fromPath} <> ${t.toPath}`)],
);

export const brokenLinks = pgTable(
  'broken_links',
  {
    id: id(),
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    status: integer('status'),
    error: text('error'),
    checkedAt: ts('checked_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('broken_links_post_url').on(t.postId, t.url)],
);

export const notFoundLog = pgTable(
  'not_found_log',
  {
    path: text('path').primaryKey(),
    hits: integer('hits').notNull().default(1),
    referrer: text('referrer'),
    firstAt: created(),
    lastAt: ts('last_at').notNull().defaultNow(),
  },
);

export type ContactStatus = 'new' | 'contacted' | 'converted' | 'dropped';
export const contactRequests = pgTable(
  'contact_requests',
  {
    id: id(),
    name: text('name').notNull(),
    company: text('company').notNull(),
    city: text('city').notNull(),
    country: text('country').notNull(),
    whatsapp: text('whatsapp').notNull(),
    drivers: text('drivers').notNull(),
    message: text('message'),
    status: text('status').$type<ContactStatus>().notNull().default('new'),
    visitId: text('visit_id'),
    note: text('note'),
    createdAt: created(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [index('contact_requests_status').on(t.status, t.createdAt)],
);

export type ApkStatus = 'draft' | 'published' | 'withdrawn';
export const apkReleases = pgTable(
  'apk_releases',
  {
    id: id(),
    version: text('version').notNull().unique(),
    versionCode: integer('version_code').notNull().unique(),
    key: text('key').notNull(),
    bytes: integer('bytes').notNull(),
    sha256: text('sha256').notNull(),
    notes: text('notes').notNull().default(''),
    minAndroid: text('min_android').notNull().default('8.0'),
    status: text('status').$type<ApkStatus>().notNull().default('draft'),
    publishedAt: ts('published_at'),
    createdAt: created(),
  },
  (t) => [index('apk_releases_status').on(t.status, t.versionCode)],
);

export const integrations = pgTable('integrations', {
  key: text('key').primaryKey(), // ai | search_console | email | turnstile
  ciphertext: text('ciphertext').notNull(), // AES-256-GCM, jamais renvoyé au navigateur
  last4: text('last4').notNull(),
  meta: jsonb('meta').$type<Record<string, string>>().notNull().default({}),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const pixels = pgTable('pixels', {
  platform: text('platform').primaryKey(), // meta | tiktok | snapchat | linkedin | google_ads | ga4
  pixelId: text('pixel_id').notNull().default(''),
  tokenCiphertext: text('token_ciphertext'),
  tokenLast4: text('token_last4'),
  extra: jsonb('extra').$type<Record<string, string>>().notNull().default({}),
  enabled: boolean('enabled').notNull().default(false),
  testMode: boolean('test_mode').notNull().default(false),
  testCode: text('test_code'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

// Mesure d'audience sans cookie : visitor = hachage du jour (IP + navigateur + sel quotidien), jamais l'IP.
export const analyticsPageviews = pgTable(
  'analytics_pageviews',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: ts('at').notNull().defaultNow(),
    day: date('day').notNull(),
    visitor: text('visitor').notNull(),
    visitId: text('visit_id'),
    path: text('path').notNull(),
    postId: uuid('post_id'),
    referrerHost: text('referrer_host'),
    source: text('source').notNull(),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    country: text('country'),
    device: text('device').notNull(),
    browser: text('browser').notNull(),
    durationMs: integer('duration_ms'),
    depth: smallint('depth'),
  },
  (t) => [index('pv_day').on(t.day), index('pv_post_day').on(t.postId, t.day), index('pv_visit').on(t.visitId)],
);

export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: ts('at').notNull().defaultNow(),
    day: date('day').notNull(),
    visitor: text('visitor').notNull(),
    visitId: text('visit_id'),
    name: text('name').notNull(), // signup_click | whatsapp_click | apk_download | simulation | demo_request | demo_open
    placement: text('placement'),
    path: text('path').notNull(),
    postId: uuid('post_id'),
    source: text('source'),
    utmCampaign: text('utm_campaign'),
    eventId: text('event_id'),
  },
  (t) => [index('ev_day_name').on(t.day, t.name), index('ev_visit').on(t.visitId)],
);

export const analyticsDaily = pgTable(
  'analytics_daily',
  {
    day: date('day').notNull(),
    dimension: text('dimension').notNull(), // total | path | post | source | campaign | country | device | browser | placement
    value: text('value').notNull(),
    visitors: integer('visitors').notNull().default(0),
    pageviews: integer('pageviews').notNull().default(0),
    signupClicks: integer('signup_clicks').notNull().default(0),
    signups: integer('signups').notNull().default(0),
    whatsapp: integer('whatsapp').notNull().default(0),
    demos: integer('demos').notNull().default(0),
    apk: integer('apk').notNull().default(0),
    simulations: integer('simulations').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.dimension, t.value] })],
);

export const conversionEvents = pgTable(
  'conversion_events',
  {
    id: id(),
    eventId: text('event_id').notNull().unique(), // déduplication navigateur / serveur et rejeu
    name: text('name').notNull(), // CompleteRegistration | Lead | Download
    visitId: text('visit_id'),
    plan: text('plan'),
    country: text('country'),
    path: text('path'),
    placement: text('placement'),
    source: text('source'),
    utmCampaign: text('utm_campaign'),
    postId: uuid('post_id'),
    occurredAt: ts('occurred_at').notNull(),
    createdAt: created(),
  },
  (t) => [index('conv_name_at').on(t.name, t.occurredAt)],
);

export const conversionDispatchLog = pgTable(
  'conversion_dispatch_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    eventId: text('event_id').notNull(),
    platform: text('platform').notNull(),
    ok: boolean('ok').notNull(),
    status: integer('status'),
    response: text('response'),
    createdAt: created(),
  },
  (t) => [index('dispatch_created').on(t.createdAt)],
);

export const searchConsoleDaily = pgTable(
  'search_console_daily',
  {
    day: date('day').notNull(),
    page: text('page').notNull(),
    query: text('query').notNull().default(''),
    clicks: integer('clicks').notNull().default(0),
    impressions: integer('impressions').notNull().default(0),
    ctr: real('ctr').notNull().default(0),
    position: real('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.page, t.query] }), index('gsc_page').on(t.page)],
);

export const adminLoginLog = pgTable(
  'admin_login_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    email: text('email').notNull(),
    step: text('step').notNull(), // password | code | reset
    ok: boolean('ok').notNull(),
    ipPrefix: text('ip_prefix'),
    device: text('device'),
    createdAt: created(),
  },
  (t) => [index('login_log_email').on(t.email, t.createdAt)],
);

// Sessions Neon Auth qui ont passé les deux étapes (mot de passe puis code e-mail).
export const adminMfaSessions = pgTable('admin_mfa_sessions', {
  sessionId: text('session_id').primaryKey(),
  email: text('email').notNull(),
  device: text('device'),
  ipPrefix: text('ip_prefix'),
  excludeFromStats: boolean('exclude_from_stats').notNull().default(true),
  verifiedAt: created(),
});

// Limitation de débit simple en base (pas de Redis sur Hostinger) : fenêtre fixe par clé.
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  resetAt: ts('reset_at').notNull(),
});

export const cronRuns = pgTable('cron_runs', {
  task: text('task').primaryKey(),
  lockedUntil: ts('locked_until'),
  lastOkAt: ts('last_ok_at'),
  lastError: text('last_error'),
});
