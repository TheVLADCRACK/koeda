import { schema, NO_AGENCY } from '@koeda/db';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/shell';
import { PartnerJoin } from '@/components/partner/access';
import { currentSession, publicAuthConfig } from '@/lib/auth-page';
import { getDb } from '@/lib/db';
import { hashInviteToken } from '@/lib/invite-token';
import { getMembership } from '@/lib/membership';

/** P-01 : invitation de l'agence ; le jeton n'est lu qu'à travers son empreinte (RLS app.partner_invite). */
export default async function PartnerJoinPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  const t = await getTranslations('partner.join');
  const session = await currentSession();
  const invite =
    token.length >= 20 && token.length <= 100
      ? await getDb().db.transaction(async (tx) => {
          await tx.execute(sql`select set_config('app.partner_invite', ${hashInviteToken(token)}, true), set_config('app.agency_id', ${NO_AGENCY}, true), set_config('app.actor_id', ${NO_AGENCY}, true)`);
          const pi = schema.partnerInvitations;
          const [inv] = await tx.select().from(pi).where(and(isNull(pi.acceptedAt), isNull(pi.revokedAt), gt(pi.expiresAt, new Date())));
          if (!inv) return null;
          await tx.execute(sql`select set_config('app.agency_id', ${inv.agencyId}, true)`);
          const [a] = await tx.select({ name: schema.agencies.name, country: schema.agencies.countryCode }).from(schema.agencies).where(eq(schema.agencies.id, inv.agencyId));
          const [p] = await tx.select({ name: schema.partners.displayName, whatsapp: schema.partners.whatsapp }).from(schema.partners).where(eq(schema.partners.id, inv.partnerId));
          return a && p ? { agency: a.name, country: a.country, partner: p.name, whatsapp: p.whatsapp } : null;
        })
      : null;
  const agencyAccount = session ? !!(await getMembership(session.user.id)) : false;
  return (
    <AuthShell art="partner">
      {invite && !agencyAccount ? (
        <PartnerJoin token={token} {...invite} signedIn={!!session} turnstileSiteKey={publicAuthConfig().turnstileSiteKey} />
      ) : (
        <div className="auth-inner">
          <h1>{t(agencyAccount ? 'agencyTitle' : 'expiredTitle')}</h1>
          <p className="sub">{t(agencyAccount ? 'agencyText' : 'expiredText')}</p>
          <Link className="btn btn-secondary" href="/">{t('home')}</Link>
        </div>
      )}
    </AuthShell>
  );
}
