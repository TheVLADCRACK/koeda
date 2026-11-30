'use client';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';

/** Copie dans le presse-papiers ; renvoie vrai si la copie a réussi. */
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch (error) {
    // Presse-papiers refusé (page non sécurisée, WebView ancienne) : ancienne méthode, encore prise en charge partout.
    const area = Object.assign(document.createElement('textarea'), { value, readOnly: true });
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (!ok) console.warn('Copie refusée par le navigateur', error);
    return ok;
  }
}

/**
 * Valeur copiable au clic (code, numéro, montant) : la valeur s'efface, « Copié » apparaît, puis la valeur revient.
 * `value` = texte copié (sans espaces de mise en forme si besoin) ; `children` = affichage.
 */
export function CopyValue({ value, children, className, onCopied }: { value: string; children: ReactNode; className?: string; onCopied?: () => void }) {
  const t = useTranslations('common');
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function copy() {
    if (!(await copyText(value))) return;
    onCopied?.();
    setOn(false);
    if (timer.current) clearTimeout(timer.current);
    requestAnimationFrame(() => setOn(true));
    timer.current = setTimeout(() => setOn(false), 1200);
  }
  return (
    <button type="button" className={`copyval${on ? ' on' : ''}${className ? ` ${className}` : ''}`} onClick={copy} title={t('copyHint')} aria-label={`${t('copyHint')} : ${value}`}>
      <span className={`cv-v${className?.includes('btn') ? ' btn-in' : ''}`}>{children}</span>
      <span className="cv-ok" aria-hidden={!on}>
        <HugeiconsIcon icon={Tick02Icon} className="ico" /> {t('copied')}
      </span>
      <span className="sr-only" aria-live="polite">{on ? t('copied') : ''}</span>
    </button>
  );
}
