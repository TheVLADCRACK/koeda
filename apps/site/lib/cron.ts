import 'server-only';
import { eq, lt, sql } from 'drizzle-orm';
import { dropOldSalts } from './analytics';
import { publishDue, revalidateBlog } from './blog';
import { db, schema } from './db';
import { links, type DocNode } from './doc';
import { env } from './env';
import { getPricing } from './pricing';
import { syncSearchConsole } from './search-console';

/** Agrège les données brutes par jour et par dimension (idempotent : recalcule les 3 derniers jours), puis purge. */
export async function aggregate() {
  const pv = schema.analyticsPageviews;
  const dims: [string, string][] = [['total', `'all'`], ['path', 'path'], ['post', `coalesce(post_id::text, '')`], ['source', 'source'], ['campaign', `coalesce(utm_campaign, '')`], ['country', `coalesce(country, '')`], ['device', 'device'], ['browser', 'browser']];
  for (const [dim, expr] of dims) {
    await db.execute(sql.raw(`
      insert into analytics_daily (day, dimension, value, visitors, pageviews)
      select day, '${dim}', ${expr}, count(distinct visitor), count(*) from analytics_pageviews
      where day >= current_date - 3 group by day, ${expr}
      on conflict (day, dimension, value) do update set visitors = excluded.visitors, pageviews = excluded.pageviews`));
  }
  // Événements : par jour (total) et par emplacement pour les clics d'inscription.
  await db.execute(sql.raw(`
    insert into analytics_daily (day, dimension, value, signup_clicks, whatsapp, demos, apk, simulations)
    select day, 'total', 'all', count(*) filter (where name='signup_click'), count(*) filter (where name='whatsapp_click'),
      count(*) filter (where name='demo_request'), count(*) filter (where name='apk_download'), count(*) filter (where name='simulation')
    from analytics_events where day >= current_date - 3 group by day
    on conflict (day, dimension, value) do update set signup_clicks = excluded.signup_clicks, whatsapp = excluded.whatsapp,
      demos = excluded.demos, apk = excluded.apk, simulations = excluded.simulations`));
  await db.execute(sql.raw(`
    insert into analytics_daily (day, dimension, value, signup_clicks)
    select day, 'placement', coalesce(placement, ''), count(*) from analytics_events where name='signup_click' and day >= current_date - 3 group by day, placement
    on conflict (day, dimension, value) do update set signup_clicks = excluded.signup_clicks`));
  await db.execute(sql.raw(`
    insert into analytics_daily (day, dimension, value, signups)
    select occurred_at::date, 'total', 'all', count(*) from conversion_events where name='CompleteRegistration' and occurred_at >= current_date - 3 group by 1
    on conflict (day, dimension, value) do update set signups = excluded.signups`));
  const days = env().ANALYTICS_RAW_RETENTION_DAYS;
  await db.delete(pv).where(lt(pv.day, sql`current_date - ${days}::int`));
  await db.delete(schema.analyticsEvents).where(lt(schema.analyticsEvents.day, sql`current_date - ${days}::int`));
  await db.delete(schema.conversionDispatchLog).where(lt(schema.conversionDispatchLog.createdAt, sql`now() - interval '90 days'`));
  await db.delete(schema.notFoundLog).where(lt(schema.notFoundLog.lastAt, sql`now() - interval '90 days'`));
  await db.delete(schema.adminLoginLog).where(lt(schema.adminLoginLog.createdAt, sql`now() - interval '13 months'`));
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, sql`now() - interval '1 day'`));
  await dropOldSalts();
  return 'ok';
}

/** Vérifie les liens des articles publiés (internes et externes). Requêtes HEAD légères, 8 s maximum chacune. */
export async function checkLinks() {
  const site = env().NEXT_PUBLIC_SITE_URL;
  const posts = await db.select({ id: schema.posts.id, content: schema.posts.content }).from(schema.posts).where(eq(schema.posts.status, 'published'));
  let broken = 0;
  for (const p of posts) {
    const urls = [...new Set(links(p.content as DocNode).filter((h) => /^(https?:|\/)/.test(h)))];
    const bad: { url: string; status: number | null; error: string | null }[] = [];
    for (const u of urls) {
      const abs = u.startsWith('/') ? `${site}${u}` : u;
      try {
        let res = await fetch(abs, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'KoedaLinkChecker/1.0' } });
        if (res.status === 405 || res.status === 403) res = await fetch(abs, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'KoedaLinkChecker/1.0' } });
        if (res.status >= 400) bad.push({ url: u, status: res.status, error: null });
      } catch (e) {
        bad.push({ url: u, status: null, error: (e as Error).message.slice(0, 200) });
      }
    }
    await db.delete(schema.brokenLinks).where(eq(schema.brokenLinks.postId, p.id));
    if (bad.length) await db.insert(schema.brokenLinks).values(bad.map((b) => ({ postId: p.id, ...b })));
    broken += bad.length;
  }
  return `${posts.length} articles, ${broken} lien(s) mort(s)`;
}

export const TASKS: Record<string, { run: () => Promise<string | number>; lockMin: number }> = {
  publish: { run: publishDue, lockMin: 4 },
  aggregate: { run: aggregate, lockMin: 20 },
  'search-console': { run: syncSearchConsole, lockMin: 20 },
  links: { run: checkLinks, lockMin: 60 },
  pricing: { run: async () => ((await getPricing()) ? 'ok' : 'indisponible'), lockMin: 5 },
  // Après un import d'articles hors de l'admin (scripts/import-articles.ts) : pages du blog, sitemap, flux.
  revalidate: { run: async () => (revalidateBlog(), 'ok'), lockMin: 1 },
};

/** Verrou en base : une même tâche ne tourne jamais deux fois en même temps. */
export async function runTask(name: string) {
  const task = TASKS[name];
  if (!task) return { status: 404, body: 'Tâche inconnue' };
  const locked = await db.insert(schema.cronRuns).values({ task: name, lockedUntil: sql`now() + make_interval(mins => ${task.lockMin})` })
    .onConflictDoUpdate({ target: schema.cronRuns.task, set: { lockedUntil: sql`now() + make_interval(mins => ${task.lockMin})` }, setWhere: sql`${schema.cronRuns.lockedUntil} is null or ${schema.cronRuns.lockedUntil} < now()` })
    .returning({ task: schema.cronRuns.task });
  if (!locked.length) return { status: 409, body: 'Déjà en cours' };
  try {
    const out = await task.run();
    await db.update(schema.cronRuns).set({ lockedUntil: null, lastOkAt: new Date(), lastError: null }).where(eq(schema.cronRuns.task, name));
    return { status: 200, body: `ok : ${out}` };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 500);
    console.error(`[cron] ${name} en échec`, msg);
    await db.update(schema.cronRuns).set({ lockedUntil: null, lastError: msg }).where(eq(schema.cronRuns.task, name));
    return { status: 500, body: 'échec' };
  }
}
