'use client';
import { ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** « Changer de jour » (décision du porteur du 23/11) : petit calendrier, pas le widget natif du navigateur. */
export function DayPicker({ day, label, max }: { day: string; label: string; max: string }) {
  const router = useRouter();
  const path = usePathname();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date(`${day.slice(0, 7)}-01T00:00:00Z`));
  const ref = useRef<HTMLDivElement>(null);
  const maxDate = new Date(`${max}T00:00:00Z`);
  const minDate = new Date(maxDate.getTime() - 59 * 86_400_000); // 60 derniers jours, max compris

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);

  const first = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
  const startOffset = (first.getUTCDay() + 6) % 7; // semaine commençant le lundi
  const daysInMonth = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const weekdays = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, i + 1))));
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);

  function pick(d: Date) {
    router.replace(`${path}?day=${iso(d)}`);
    setOpen(false);
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen((v) => !v)}>
        <HugeiconsIcon icon={Calendar03Icon} className="ico" />
        {label}
      </button>
      {open && (
        <div className="daycal">
          <div className="daycal-h">
            <button type="button" className="menu-btn" aria-label="−" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1)))}>
              <HugeiconsIcon icon={ArrowLeft01Icon} className="ico" />
            </button>
            <b style={{ textTransform: 'capitalize' }}>{monthLabel}</b>
            <button type="button" className="menu-btn" aria-label="+" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)))}>
              <HugeiconsIcon icon={ArrowRight01Icon} className="ico" />
            </button>
          </div>
          <div className="daycal-grid">
            {weekdays.map((w, i) => <span key={i} className="muted">{w}</span>)}
            {[...Array(startOffset)].map((_, i) => <span key={`b${i}`} />)}
            {[...Array(daysInMonth)].map((_, i) => {
              const d = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), i + 1));
              const disabled = d < minDate || d > maxDate;
              return (
                <button key={i} type="button" disabled={disabled} className={iso(d) === day ? 'on' : ''} onClick={() => pick(d)}>
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
