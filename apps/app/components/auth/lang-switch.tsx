'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Flag } from '../form/country';

/** `short` : « FR ▾ » (onboarding, A-06) ; sinon « Français ▾ » (connexion, inscription). */
export function LangSwitch({ short }: { short?: boolean }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="lang">
      <Flag code={locale === 'en' ? 'GB' : 'FR'} />
      <span className="sr-only">{t('language')}</span>
      <select
        value={locale}
        disabled={pending}
        onChange={(e) => {
          document.cookie = `NEXT_LOCALE=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
          start(() => router.refresh());
        }}
      >
        <option value="fr">{short ? 'FR' : 'Français'}</option>
        <option value="en">{short ? 'EN' : 'English'}</option>
      </select>
    </label>
  );
}
