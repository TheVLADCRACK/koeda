import { schema } from '@koeda/db';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { JoinForm } from '@/components/auth/join-form';
import { AuthShell } from '@/components/auth/shell';
import { getDb } from '@/lib/db';
import { hashInviteToken } from '@/lib/invite-token';

/** Page d'invitation (A-33) : lien valable ou page qui explique pourquoi il ne l'est plus (CDC 8.18). */
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? '';
  const t = await getTranslations('join');
  const invite =
    token.length >= 20 && token.length <= 100
      ? await getDb().db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.invite_token', ${hashInviteToken(token)}, true),
                                      set_config('app.agency_id', '00000000-0000-0000-0000-000000000000', true),
                                      set_config('app.actor_id', '00000000-0000-0000-0000-000000000000', true)`);
          const i = schema.invitations;
          const [row] = await tx
            .select({ email: i.email, agencyId: i.agencyId, invitedBy: i.invitedBy })
            .from(i)
            .where(and(isNull(i.acceptedAt), isNull(i.revokedAt), gt(i.expiresAt, new Date())));
          if (!row) return null;
          await tx.execute(sql`select set_config('app.agency_id', ${row.agencyId}, true)`);
          const [agency] = await tx.select({ name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, row.agencyId));
          const [inviter] = row.invitedBy
            ? await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, row.invitedBy))
            : [];
          return { email: row.email, agency: agency?.name ?? '', inviter: inviter?.name ?? agency?.name ?? '' };
        })
      : null;

  return (
    <AuthShell>
      <div className="auth-inner">
        {invite ? (
          <>
            <h1>{t('title', { agency: invite.agency })}</h1>
            <p className="sub">{t('subtitle', { inviter: invite.inviter })}</p>
            <JoinForm token={token} email={invite.email} />
          </>
        ) : (
          <>
            <h1>{t('invalidTitle')}</h1>
            <p className="sub">{t('invalidText')}</p>
            <Link className="btn btn-primary btn-block" href="/login">
              {t('home')}
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
}
