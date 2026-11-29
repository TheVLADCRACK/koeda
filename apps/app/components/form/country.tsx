'use client';
import { callingCode } from '@koeda/core';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type InputHTMLAttributes } from 'react';
import type { CountryOption } from '@/lib/countries';

export function Flag({ code }: { code: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- SVG statique de 1 à 6 Ko, déjà à la bonne taille
  return <img className="flag" src={`/flags/${code}.svg`} alt="" width={20} height={14} />;
}

const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function useCountryNames(countries: CountryOption[]) {
  const locale = useLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    return countries
      .map((c) => ({ ...c, name: names.of(c.code) ?? c.code }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [countries, locale]);
}

export function currencyLabel(currency: string, locale: string) {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value ?? currency;
}

/** Liste des 54 pays avec recherche à la saisie (« cam » → Cameroun). Combobox ARIA, au clavier. */
export function CountryField({
  countries,
  value,
  onChange,
  help,
}: {
  countries: CountryOption[];
  value: string;
  onChange: (code: string) => void;
  help?: string;
}) {
  const t = useTranslations();
  const id = useId();
  const options = useCountryNames(countries);
  const selected = options.find((c) => c.code === value);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const open = query !== null;
  const filtered = open ? options.filter((c) => normalize(c.name).includes(normalize(query))) : [];

  function choose(code: string) {
    onChange(code);
    setQuery(null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      setQuery('');
      setActive(0);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(filtered.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
      setActive(next);
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = filtered[active];
      if (pick) choose(pick.code);
    } else if (e.key === 'Escape') {
      setQuery(null);
    }
  }

  const inputProps: InputHTMLAttributes<HTMLInputElement> = {
    role: 'combobox',
    'aria-expanded': open,
    'aria-controls': `${id}-list`,
    'aria-autocomplete': 'list',
    'aria-activedescendant': open && filtered[active] ? `${id}-${filtered[active].code}` : undefined,
  };

  return (
    <div className="field combo">
      <label htmlFor={id}>{t('fields.country')}</label>
      <div className="input">
        {selected && !open && <Flag code={selected.code} />}
        <input
          id={id}
          {...inputProps}
          autoComplete="off"
          placeholder={open ? t('common.searchCountry') : undefined}
          value={open ? query : (selected?.name ?? '')}
          onFocus={() => {
            setQuery('');
            setActive(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onBlur={() => setQuery(null)}
          onKeyDown={onKeyDown}
          aria-describedby={help ? `${id}-help` : undefined}
        />
        <span className="suf" aria-hidden="true">
          <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
        </span>
      </div>
      {open && (
        <ul className="combo-list" id={`${id}-list`} role="listbox" ref={listRef} aria-label={t('fields.country')}>
          {filtered.length === 0 && <li className="combo-opt muted">{t('common.noCountry')}</li>}
          {filtered.map((c, i) => (
            <li
              key={c.code}
              id={`${id}-${c.code}`}
              role="option"
              aria-selected={c.code === value}
              className={`combo-opt${i === active ? ' active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault(); // garde le focus le temps du choix
                choose(c.code);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <Flag code={c.code} /> {c.name}
            </li>
          ))}
        </ul>
      )}
      {help && <span id={`${id}-help`} className="help">{help}</span>}
    </div>
  );
}

export function PhoneField({
  label,
  country,
  value,
  onChange,
  onBlur,
  error,
  autoComplete,
}: {
  label: string;
  country: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`input${error ? ' err' : ''}`}>
        <span className="pre num">
          <Flag code={country} /> +{callingCode(country)}
        </span>
        <input
          id={id}
          className="num"
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete ?? 'tel-national'}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d\s+().-]/g, ''))}
          onBlur={onBlur}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : undefined}
        />
      </div>
      {error && <span id={`${id}-err`} className="help err">{error}</span>}
    </div>
  );
}
