'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

/** 6 cases ; le collage du code entier est accepté (CDC § 7.7). */
export function OtpInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const t = useTranslations('verify');
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // Code effacé (erreur, renvoi) : on repart de la première case.
  useEffect(() => {
    if (!value && refs.current.includes(document.activeElement as HTMLInputElement)) refs.current[0]?.focus();
  }, [value]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  function set(index: number, raw: string) {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    const next = (value.slice(0, index) + typed).slice(0, 6);
    onChange(next);
    refs.current[Math.min(next.length, 5)]?.focus();
  }

  return (
    <div className="otp num" role="group" aria-label={t('codeLabel')}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={i === 0 ? 6 : 1}
          autoFocus={autoFocus && i === 0}
          aria-label={t('digit', { n: i + 1 })}
          onChange={(e) => set(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            set(0, e.clipboardData.getData('text'));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d && i > 0) {
              onChange(value.slice(0, i - 1));
              refs.current[i - 1]?.focus();
            } else if (e.key === 'Backspace') {
              e.preventDefault();
              onChange(value.slice(0, i));
            }
          }}
        />
      ))}
    </div>
  );
}
