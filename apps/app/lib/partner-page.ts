import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { currentSession } from './auth-page';
import { AGENCY_COOKIE, partnerSpace } from './partner';

/** Garde des pages /p : partenaire connecté, agence choisie (cookie) parmi les siennes. */
export const requirePartnerPage = cache(async () => {
  const session = await currentSession();
  if (!session) redirect('/p/login');
  const space = await partnerSpace(session.user.id, (await cookies()).get(AGENCY_COOKIE)?.value);
  if (!space) redirect('/');
  return { session, ...space };
});
