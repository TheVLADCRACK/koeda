import { BUILTIN_TEMPLATES, nationalPhone } from '@koeda/core';
import { schema } from '@koeda/db';
import { count, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { AccountView } from '@/components/settings/account-view';
import { currentSession } from '@/lib/auth-page';
import { getDb } from '@/lib/db';
import { env, hasApple, hasGoogle } from '@/lib/env';
import { getMembership } from '@/lib/membership';

export default async function AccountPage() {
  const session = (await currentSession())!;
  const m = (await getMembership(session.user.id))!;
  const t = await getTranslations();
  const { db } = getDb();
  const [[{ n } = { n: 0 }], providers] = await Promise.all([
    db.select({ n: count() }).from(schema.session).where(eq(schema.session.userId, session.user.id)),
    db.select({ id: schema.account.id, providerId: schema.account.providerId }).from(schema.account).where(eq(schema.account.userId, session.user.id)),
  ]);
  const byProvider = new Map(providers.map((p) => [p.providerId, p.id]));
  const e = env();
  const u = session.user;
  const label = m.member.roleLabel;
  const role = m.member.isOwner
    ? t('team.owner')
    : label && label in BUILTIN_TEMPLATES
      ? t(`templates.${label}` as never)
      : (label ?? t('shell.member'));
  return (
    <AccountView
      profile={{
        firstName: u.firstName ?? '',
        lastName: u.lastName ?? '',
        phone: u.phone ? nationalPhone(u.phone) : '',
        email: u.email,
        country: u.countryCode ?? m.agency.countryCode,
        roleLine: t('account.role', { role, agency: m.agency.name }),
        sessionCount: n,
        hasPassword: byProvider.has('credential'),
        google: hasGoogle(e) ? { accountId: byProvider.get('google') ?? null } : null,
        apple: hasApple(e) ? { accountId: byProvider.get('apple') ?? null } : null,
      }}
    />
  );
}
