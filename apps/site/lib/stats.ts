import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from './db';

// Statistiques de l'admin, calculées à la demande sur les données brutes (13 mois), sans cookie ni IP.
export type Range = { from: string; to: string; days: number };

export function rangeOf(p: { d?: string; from?: string; to?: string }): Range {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (p.from && p.to && /^\d{4}-\d{2}-\d{2}$/.test(p.from) && /^\d{4}-\d{2}-\d{2}$/.test(p.to) && p.from <= p.to) {
    return { from: p.from, to: p.to, days: Math.round((Date.parse(p.to) - Date.parse(p.from)) / 864e5) + 1 };
  }
  const days = [7, 30, 90].includes(Number(p.d)) ? Number(p.d) : 30;
  const to = new Date();
  return { from: iso(new Date(to.getTime() - (days - 1) * 864e5)), to: iso(to), days };
}
export const previous = (r: Range): Range => {
  const to = new Date(Date.parse(r.from) - 864e5);
  return { from: new Date(to.getTime() - (r.days - 1) * 864e5).toISOString().slice(0, 10), to: to.toISOString().slice(0, 10), days: r.days };
};

const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)).rows as T[];

export async function totals(r: Range) {
  const [pv] = await rows<{ visitors: number; pageviews: number }>(sql`select count(distinct (day, visitor))::int visitors, count(*)::int pageviews from analytics_pageviews where day between ${r.from} and ${r.to}`);
  const [ev] = await rows<{ signup_clicks: number; whatsapp: number; demos: number; apk: number; simulations: number }>(sql`select count(*) filter (where name='signup_click')::int signup_clicks, count(*) filter (where name='whatsapp_click')::int whatsapp,
    count(*) filter (where name='demo_request')::int demos, count(*) filter (where name='apk_download')::int apk, count(*) filter (where name='simulation')::int simulations
    from analytics_events where day between ${r.from} and ${r.to}`);
  const [cv] = await rows<{ signups: number }>(sql`select count(*)::int signups from conversion_events where name='CompleteRegistration' and occurred_at::date between ${r.from} and ${r.to}`);
  return { ...pv!, ...ev!, signups: cv!.signups };
}

export async function daily(r: Range) {
  return rows<{ day: string; visitors: number; signup_clicks: number }>(sql`
    select to_char(d, 'YYYY-MM-DD') as day,
      (select count(distinct visitor)::int from analytics_pageviews p where p.day = d::date) visitors,
      (select count(*)::int from analytics_events e where e.day = d::date and e.name = 'signup_click') signup_clicks
    from generate_series(${r.from}::date, ${r.to}::date, interval '1 day') d order by d`);
}

export async function breakdown(r: Range, col: 'path' | 'source' | 'utm_campaign' | 'country' | 'device' | 'browser', limit = 10) {
  return rows<{ k: string; v: number }>(sql`select coalesce(${sql.raw(col)}, '—') k, count(distinct (day, visitor))::int v from analytics_pageviews
    where day between ${r.from} and ${r.to} group by 1 order by 2 desc limit ${limit}`);
}

export async function placements(r: Range) {
  return rows<{ k: string; v: number }>(sql`select coalesce(placement, '—') k, count(*)::int v from analytics_events where name='signup_click' and day between ${r.from} and ${r.to} group by 1 order by 2 desc`);
}

/** Articles : vues, durée moyenne, profondeur, clics d'inscription et comptes créés attribués. */
export async function articles(r: Range) {
  return rows<{ id: string; title: string; slug: string; views: number; avg_s: number; depth: number; clicks: number; signups: number }>(sql`
    select p.id, p.title, p.slug,
      (select count(*)::int from analytics_pageviews v where v.post_id = p.id and v.day between ${r.from} and ${r.to}) views,
      (select coalesce(round(avg(duration_ms) / 1000), 0)::int from analytics_pageviews v where v.post_id = p.id and v.day between ${r.from} and ${r.to} and duration_ms is not null) avg_s,
      (select coalesce(round(avg(depth)), 0)::int from analytics_pageviews v where v.post_id = p.id and v.day between ${r.from} and ${r.to} and depth is not null) depth,
      (select count(*)::int from analytics_events e where e.post_id = p.id and e.name = 'signup_click' and e.day between ${r.from} and ${r.to}) clicks,
      (select count(*)::int from conversion_events c where c.post_id = p.id and c.occurred_at::date between ${r.from} and ${r.to}) signups
    from posts p where p.status = 'published' order by signups desc, views desc limit 30`);
}

/** Search Console : articles qui montent/baissent (clics, période vs précédente) et requêtes en page 2. */
export async function searchConsole(r: Range) {
  const prev = previous(r);
  const trend = await rows<{ page: string; clicks: number; prev: number; impressions: number; position: number }>(sql`
    select page, sum(clicks) filter (where day between ${r.from} and ${r.to})::int clicks, sum(clicks) filter (where day between ${prev.from} and ${prev.to})::int prev,
      sum(impressions) filter (where day between ${r.from} and ${r.to})::int impressions,
      round((sum(position * impressions) filter (where day between ${r.from} and ${r.to}) / nullif(sum(impressions) filter (where day between ${r.from} and ${r.to}), 0))::numeric, 1)::float position
    from search_console_daily where day between ${prev.from} and ${r.to} group by page order by clicks desc nulls last limit 50`);
  const page2 = await rows<{ query: string; page: string; impressions: number; position: number }>(sql`
    select query, page, sum(impressions)::int impressions, round((sum(position * impressions) / nullif(sum(impressions), 0))::numeric, 1)::float position
    from search_console_daily where day between ${r.from} and ${r.to} and query <> '' group by query, page
    having sum(position * impressions) / nullif(sum(impressions), 0) between 11 and 20 order by impressions desc limit 25`);
  return { trend, page2 };
}

/** Articles à rafraîchir : non modifiés depuis 6 mois et trafic en baisse (30 derniers jours vs 30 précédents). */
export async function staleArticles() {
  return rows<{ id: string; title: string; now: number; before: number }>(sql`
    select p.id, p.title,
      (select count(*)::int from analytics_pageviews v where v.post_id = p.id and v.day >= current_date - 30) now,
      (select count(*)::int from analytics_pageviews v where v.post_id = p.id and v.day between current_date - 60 and current_date - 31) before
    from posts p where p.status = 'published' and p.updated_at < now() - interval '6 months'
    and (select count(*) from analytics_pageviews v where v.post_id = p.id and v.day >= current_date - 30) < (select count(*) from analytics_pageviews v where v.post_id = p.id and v.day between current_date - 60 and current_date - 31)
    limit 10`);
}
