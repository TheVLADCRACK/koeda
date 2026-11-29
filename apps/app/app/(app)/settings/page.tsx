import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';

export default async function Settings() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  redirect(m.member.isOwner ? '/settings/general' : '/settings/account');
}
