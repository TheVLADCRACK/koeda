import { SessionsView } from '@/components/settings/sessions-view';
import { currentSession } from '@/lib/auth-page';
import { getMembership } from '@/lib/membership';
import { loadSessions } from '@/lib/team-data';

export default async function SessionsPage() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const data = await loadSessions(m, session.user.id, session.session.id);
  return <SessionsView {...data} isOwner={m.member.isOwner} />;
}
