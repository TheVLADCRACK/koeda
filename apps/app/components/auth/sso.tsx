'use client';
import { apple, google } from '@koeda/ui/illustrations';
import { useTranslations } from 'next-intl';
import { authClient } from '@/lib/auth-client';
import { Svg } from '../svg';

export type Providers = { google: boolean; apple: boolean };

/** Boutons Google / Apple, affichés seulement si leurs clés sont configurées. */
export function SsoButtons({ providers, compact }: { providers: Providers; compact?: boolean }) {
  const t = useTranslations();
  const list = (['google', 'apple'] as const).filter((p) => providers[p]);
  if (list.length === 0) return null;
  const go = (provider: 'google' | 'apple') => authClient.signIn.social({ provider, callbackURL: '/' });
  const art = { google, apple };
  const buttons = list.map((p) => (
    <button key={p} type="button" className="btn btn-sso btn-block" onClick={() => go(p)}>
      <Svg art={art[p]} aria-hidden="true" />
      {compact ? (p === 'google' ? 'Google' : 'Apple') : t(`login.${p}`)}
    </button>
  ));
  return (
    <>
      {compact ? <div className="row2">{buttons}</div> : <div style={{ display: 'grid', gap: 8 }}>{buttons}</div>}
      <div className="or">{compact ? t('signup.withEmail') : t('common.or')}</div>
    </>
  );
}
