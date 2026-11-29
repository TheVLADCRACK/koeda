import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { getAuth } from './auth';
import { getMembership } from './membership';
import { can, subscriptionState, type Permission } from '@koeda/core';

export type ApiEnv = { Variables: { requestId: string } };

/** Format d'erreur unique (docs/TECHNICAL.md § 8) : { code, message, ref }, jamais de détail interne. */
export function fail(c: Context<ApiEnv>, status: ContentfulStatusCode, code: string, message: string, extra?: object) {
  return c.json({ code, message, ref: c.get('requestId'), ...extra }, status);
}

export async function sessionOf(c: Context<ApiEnv>) {
  return getAuth().api.getSession({ headers: c.req.raw.headers });
}

/** Session + agence de l'utilisateur ; l'agence vient toujours de la session (CLAUDE.md, règles d'architecture). */
export async function requireMember(c: Context<ApiEnv>) {
  const session = await sessionOf(c);
  if (!session) return { error: fail(c, 401, 'unauthenticated', 'Connectez-vous.') } as const;
  const m = await getMembership(session.user.id);
  if (!m) return { error: fail(c, 403, 'forbidden', 'Aucune agence.') } as const;
  // Agence suspendue par la plateforme (A-40) : plus aucune écriture.
  const open = c.req.method === 'GET' || c.req.path.startsWith('/api/support'); // le support reste joignable
  if (!open && m.suspended) return { error: fail(c, 403, 'agency_suspended', 'Agence suspendue : contactez le support.') } as const;
  // Blocage à J+7 (CDC § 8.15.3) : plus aucune écriture, sauf pour se réabonner.
  if (!open && !c.req.path.startsWith('/api/billing') && subscriptionState(m.subscription, Date.now()).status === 'blocked') {
    return { error: fail(c, 402, 'subscription_blocked', 'Abonnement expiré : renouvelez pour continuer.') } as const;
  }
  return { session, m, actor: { isOwner: m.member.isOwner, permissions: m.member.permissions } } as const;
}

/** Membre de l'agence avec la permission demandée, sinon réponse d'erreur. */
export async function requirePermission(c: Context<ApiEnv>, permission: Permission) {
  const r = await requireMember(c);
  if ('error' in r) return r;
  if (!can(r.actor, permission)) return { error: fail(c, 403, 'forbidden', 'Permission manquante.') } as const;
  return r;
}

/** Corps JSON validé par un schéma Zod, sinon réponse 400 avec le champ fautif. */
export async function parseBody<T>(c: Context<ApiEnv>, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[] }[] } } }) {
  const r = schema.safeParse(await c.req.json().catch(() => null));
  if (r.success) return { data: r.data } as const;
  return { error: fail(c, 400, 'invalid_body', 'Champ invalide.', { field: r.error.issues[0]?.path.map(String).join('.') ?? 'form' }) } as const;
}

export const isUniqueViolation = (error: unknown) => (error as { cause?: { code?: string } }).cause?.code === '23505';
