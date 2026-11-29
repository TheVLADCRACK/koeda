import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { requestId } from 'hono/request-id';
import { getAuth } from './auth';
import { env } from './env';
import type { ApiEnv } from './http';
import { account as accountRoutes } from './routes/account';
import { agency as agencyRoutes } from './routes/agency';
import { invitations } from './routes/invitations';
import { network } from './routes/network';
import { onboarding } from './routes/onboarding';
import { orders } from './routes/orders';
import { reminders } from './routes/reminders';
import { customers } from './routes/customers';
import { cash } from './routes/cash';
import { money } from './routes/money';
import { stock } from './routes/stock';
import { hr } from './routes/hr';
import { billing, kpayWebhook } from './routes/billing';
import { partnerAccess, partnerSpaceApi } from './routes/partner-space';
import { support } from './routes/support';
import { notifications } from './routes/notifications';
import { driver } from './routes/driver';
import { sessions } from './routes/sessions';
import { team } from './routes/team';
import { getDb } from './db';
import { currentMaintenance, reportError } from './ops';
import { isProfileError, parseContact } from './profile';


// Format d'erreur unique (docs/TECHNICAL.md § 8) : { code, message, ref }, jamais de pile.
export const api = new Hono<ApiEnv>().basePath('/api');
api.use(requestId());
api.use(bodyLimit({ maxSize: 64 * 1024 }));
// App livreur (Capacitor) : origine propre à l'app ; jeton Bearer, jamais de cookie.
api.use('/driver/*', cors({ origin: ['https://localhost', 'capacitor://localhost', 'http://localhost:5173'], allowHeaders: ['authorization', 'content-type'], allowMethods: ['GET', 'POST'], credentials: false, maxAge: 86400 }));

// CSRF : toute écriture doit venir de notre propre origine (Better Auth fait ce contrôle pour /auth/*).
api.use(async (c, next) => {
  // Webhook KPay : appel serveur à serveur, authentifié par sa signature HMAC.
  if (c.req.method === 'GET' || c.req.method === 'HEAD' || c.req.path.startsWith('/api/auth/') || c.req.path === '/api/kpay/webhook' || c.req.path.startsWith('/api/driver/')) return next();
  if (c.req.header('origin') !== new URL(env().BETTER_AUTH_URL).origin) {
    return c.json({ code: 'forbidden_origin', message: 'Requête refusée.', ref: c.get('requestId') }, 403);
  }
  return next();
});

// Better Auth : connexion, inscription, codes, sessions (docs/tools/better-auth.md § 3).
api.on(['GET', 'POST'], '/auth/*', (c) => getAuth().handler(c.req.raw));

// Maintenance (C-21) : plateforme entière → plus aucune écriture ; paiements → seulement le paiement d'abonnement.
api.use(async (c, next) => {
  if (c.req.method === 'GET' || c.req.path.startsWith('/api/auth/') || c.req.path === '/api/kpay/webhook') return next();
  const m = await currentMaintenance();
  if (m && (m.scope === 'platform' || c.req.path === '/api/billing/pay')) {
    return c.json({ code: 'maintenance', message: m.message.fr, ref: c.get('requestId') }, 503);
  }
  return next();
});

api.onError(async (error, c) => {
  const ref = c.get('requestId');
  console.error(JSON.stringify({ level: 'error', ref, path: c.req.path, message: error.message }));
  // Regroupée dans la console (C-19) ; le code KOE-… relie l'écran de l'utilisateur à l'erreur.
  const code = await reportError({ message: error.message, stack: error.stack, route: `${c.req.method} ${c.req.path}`, requestId: ref });
  return c.json({ code: 'internal_error', message: 'Une erreur est survenue. Réessayez.', ref: code }, 500);
});

api.notFound((c) =>
  c.json({ code: 'not_found', message: 'Ressource introuvable.', ref: c.get('requestId') }, 404),
);

api.get('/health', async (c) => {
  try {
    await getDb().pool.query('select 1');
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', ref: c.get('requestId'), message: 'base injoignable', cause: String(error) }));
    return c.json({ code: 'db_unavailable', message: 'Service momentanément indisponible.', ref: c.get('requestId') }, 503);
  }
});

// A-03 : après Google ou Apple, pays, téléphones et conditions (CDC § 7.1).
api.post('/account/complete', async (c) => {
  const ref = c.get('requestId');
  const session = await getAuth().api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ code: 'unauthenticated', message: 'Connectez-vous.', ref }, 401);
  const contact = await parseContact(await c.req.json().catch(() => null));
  if (isProfileError(contact)) {
    return c.json({ code: 'invalid_profile', message: 'Champ invalide.', ref, field: contact.field, reason: contact.reason }, 400);
  }
  await getDb()
    .db.update(schema.user)
    .set({ ...contact, updatedAt: new Date() })
    .where(eq(schema.user.id, session.user.id));
  return c.json({ status: 'ok' });
});

api.route('/onboarding', onboarding);
api.route('/team', team);
api.route('/invitations', invitations);
api.route('/sessions', sessions);
api.route('/account', accountRoutes);
api.route('/agency', agencyRoutes);
api.route('/', network);
api.route('/', orders);
api.route('/reminders', reminders);
api.route('/customer-flags', customers);
api.route('/cash', cash);
api.route('/', money);
api.route('/stock', stock);
api.route('/hr', hr);
api.route('/billing', billing);
api.route('/kpay', kpayWebhook);
api.route('/', partnerAccess);
api.route('/p', partnerSpaceApi);
api.route('/support', support);
api.route('/notifications', notifications);
api.route('/driver', driver);
