import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { partnerLinksOf } from './partner';
import { currentSession } from './auth-page';
import { getMembership, onboardingStep, type OnboardingStep } from './membership';

const ORDER: OnboardingStep[] = ['agency', 'questions', 'drivers', 'partners', 'first-order', 'notifications'];
const OPTIONAL: OnboardingStep[] = ['drivers', 'partners', 'first-order'];

/** Aiguillage des pages : chaque utilisateur est renvoyé à l'étape où il en est. */
export async function requireStep(expected: OnboardingStep) {
  const session = await currentSession();
  if (!session) redirect('/login');
  if (!session.user.phone) redirect('/complete-profile');
  const membership = await getMembership(session.user.id);
  // Compte partenaire (pas d'agence) : son espace ; invitation en attente : la rattacher d'abord.
  if (!membership) {
    const invite = (await cookies()).get('koeda_pinv')?.value;
    if (invite) redirect(`/p/join?token=${encodeURIComponent(invite)}`);
    if ((await partnerLinksOf(session.user.id)).length) redirect('/p');
  }
  const step = await onboardingStep(session.user.id, membership);
  // « Retour » : une étape facultative déjà passée se rouvre ; les étapes obligatoires faites, non.
  const back = OPTIONAL.includes(expected) && step !== 'done' && ORDER.indexOf(expected) < ORDER.indexOf(step);
  if (step !== expected && !back) redirect(step === 'done' ? '/' : `/onboarding/${step}`);
  return { session, membership };
}
