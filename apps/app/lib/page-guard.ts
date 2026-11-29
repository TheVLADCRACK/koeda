import { can, type Permission } from '@koeda/core';
import { notFound } from 'next/navigation';
import { currentSession } from './auth-page';
import { getMembership } from './membership';

/**
 * Page du back-office réservée à une permission (le layout (app) a déjà vérifié session et onboarding).
 * La page est introuvable sans la permission ; l'API refuse aussi chaque action.
 */
export async function requirePagePermission(permission: Permission) {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const actor = { isOwner: m.member.isOwner, permissions: m.member.permissions };
  if (!can(actor, permission)) notFound();
  return { session, m, actor };
}
