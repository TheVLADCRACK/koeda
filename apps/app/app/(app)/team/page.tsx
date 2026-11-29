import { can } from '@koeda/core';
import { notFound } from 'next/navigation';
import { TeamView } from '@/components/team/team-view';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';
import { loadTeam } from '@/lib/team-data';

export default async function TeamPage() {
  const session = (await currentSession())!; // garanti par le layout (app)
  const m = (await getMembership(session.user.id))!;
  const actor = { isOwner: m.member.isOwner, permissions: m.member.permissions };
  if (!can(actor, 'settings.team')) notFound(); // le serveur refuse aussi chaque action (routes/team.ts)
  const data = await loadTeam(m, session.user.id);
  return <TeamView {...data} actor={{ ...actor, memberId: m.member.id }} country={m.agency.countryCode} agencyName={m.agency.name} />;
}
