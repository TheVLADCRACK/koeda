import { Tick02Icon, WarehouseIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { lockup, mapCity } from '@koeda/ui/illustrations';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Svg } from '../svg';
import { LangSwitch } from './lang-switch';

/**
 * Écran partagé des maquettes A-01 à A-05 et P-01 : formulaire à gauche, illustration à droite (masquée sur mobile).
 * `dots` : une seule colonne sur fond pointillé (P-02).
 */
export async function AuthShell({ art, dots, children }: { art?: 'login' | 'signup' | 'partner'; dots?: boolean; children: ReactNode }) {
  const t = await getTranslations();
  return (
    <main className={`auth${art ? '' : ' single'}`}>
      <div className={`auth-form${dots ? ' pat-dots' : ''}`}>
        <div className="auth-top">
          <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 22, width: 'auto', color: 'var(--text)' }} />
          <LangSwitch />
        </div>
        {children}
        <p className="legal">
          {t('common.protected')} · <a className="link" href="#">{t('common.terms')}</a> ·{' '}
          <a className="link" href="#">{t('common.privacy')}</a>
        </p>
      </div>
      {art && (
        <div className="auth-art" aria-hidden="true">
          <Svg art={mapCity} className="map" />
          <div className="art-in">
            {art === 'login' ? (
              <>
                <h2>{t('login.artTitle')}</h2>
                <p>{t('login.artText')}</p>
                <div className="stack">
                  <div className="float">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <b>{t('login.artCard1Shop')}</b>
                      <span className="pill" style={{ background: 'var(--info-soft)', color: 'var(--info-text)' }}>
                        {t('login.artCard1Status')}
                      </span>
                    </div>
                    <div className="muted num">{t('login.artCard1Line')}</div>
                  </div>
                  <div className="float">
                    <span className="help" style={{ fontWeight: 500 }}>{t('login.artCard2Label')}</span>
                    <div className="num" style={{ fontSize: 24, fontWeight: 600, marginTop: 4, lineHeight: '30px' }}>
                      {t('login.artCard2Value')}
                    </div>
                    <span className="num" style={{ color: 'var(--success-text)', fontSize: 12, fontWeight: 500 }}>
                      {t('login.artCard2Trend')}
                    </span>
                  </div>
                  <div className="float" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span className="avatar">
                      <HugeiconsIcon icon={Tick02Icon} className="ico" />
                    </span>
                    <div>
                      <b>{t('login.artCard3Title')}</b>
                      <div className="muted num" style={{ fontSize: 12 }}>{t('login.artCard3Line')}</div>
                    </div>
                  </div>
                </div>
              </>
            ) : art === 'partner' ? (
              <>
                <h2>{t('partner.art.title')}</h2>
                <p>{t('partner.art.text')}</p>
                <div className="stack">
                  <div className="float">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <b>{t('partner.art.card1')}</b>
                      <span className="st liv">{t('partner.art.card1Status')}</span>
                    </div>
                    <div className="muted num">{t('partner.art.card1Line')}</div>
                  </div>
                  <div className="float">
                    <span className="cap">{t('partner.art.card2Label')}</span>
                    <div className="num" style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>{t('partner.art.card2Value')}</div>
                    <span className="muted" style={{ fontSize: 12 }}>{t('partner.art.card2Line')}</span>
                  </div>
                  <div className="float">
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span className="avatar"><HugeiconsIcon icon={WarehouseIcon} className="ico ic-in" /></span>
                      <div>
                        <b>{t('partner.art.card3')}</b>
                        <div className="muted num" style={{ fontSize: 12 }}>{t('partner.art.card3Line')}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2>{t('signup.artTitle')}</h2>
                <p>{t('signup.artText')}</p>
                <div className="stack">
                  {([1, 2, 3] as const).map((n) => (
                    <div className="float" key={n}>
                      <b>{t(`signup.artStep${n}`)}</b>
                      <div className="muted">{t(`signup.artStep${n}Text`)}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
