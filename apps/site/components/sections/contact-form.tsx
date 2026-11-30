'use client';

import { useState } from 'react';
import type { Dict } from '@/content';
import { Turnstile } from '../ui/turnstile';

type F = Dict['contact']['form'];

export function ContactForm({ t, privacyHref }: { t: F; privacyHref: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'error' | 'invalid'>('idle');
  const [bad, setBad] = useState<string[]>([]);
  const [token, setToken] = useState('');
  const [reset, setReset] = useState(0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === 'sending') return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    let kv: string | undefined;
    try {
      kv = (JSON.parse(sessionStorage.getItem('koeda_visit') ?? '{}') as { kv?: string }).kv;
    } catch {
      kv = undefined; // stockage indisponible : la demande part sans attribution
    }
    setState('sending');
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, kv, turnstile: token }) });
      if (res.ok) {
        setState('ok');
        window.koedaTrack?.('demo_request', 'contact');
        return;
      }
      const j = (await res.json().catch(() => ({}))) as { fields?: string[] };
      setBad(j.fields ?? []);
      setState(res.status === 400 && j.fields ? 'invalid' : 'error');
      setReset((n) => n + 1);
    } catch {
      setState('error');
    }
  }

  if (state === 'ok') return <div className="banner ok" role="status">{t.ok}</div>;
  const f = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, help?: string) => (
    <div className="field">
      <label htmlFor={`c-${name}`}>{label}</label>
      <input id={`c-${name}`} name={name} className="input" required aria-invalid={bad.includes(name)} aria-describedby={help ? `c-${name}-h` : undefined} {...props} />
      {help && <span id={`c-${name}-h`} className="help">{help}</span>}
    </div>
  );
  return (
    <form className="cform" onSubmit={submit} noValidate={false}>
      {(state === 'error' || state === 'invalid') && <div className="banner err" role="alert">{state === 'invalid' ? t.invalid : t.error}</div>}
      <div className="cform-grid">
        {f('name', t.name, { autoComplete: 'name', maxLength: 80 })}
        {f('company', t.company, { autoComplete: 'organization', maxLength: 120 })}
        {f('city', t.city, { autoComplete: 'address-level2', maxLength: 80 })}
        {f('country', t.country, { autoComplete: 'country-name', maxLength: 60, list: 'c-countries', placeholder: 'Cameroun' })}
        <datalist id="c-countries">{countryNames(t.country === 'Pays' ? 'fr' : 'en').map((c) => <option key={c} value={c} />)}</datalist>
        {f('whatsapp', t.whatsapp, { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+237 6 99 00 00 00', maxLength: 20, pattern: '\\+?[0-9 ().-]{8,20}' }, t.whatsappHelp)}
        <div className="field">
          <label htmlFor="c-drivers">{t.drivers}</label>
          <select id="c-drivers" name="drivers" className="select" required defaultValue={t.driversOptions[2]}>{t.driversOptions.map((o) => <option key={o}>{o}</option>)}</select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-message">{t.message}</label>
        <textarea id="c-message" name="message" className="textarea" maxLength={1500} />
      </div>
      <Turnstile onToken={setToken} resetKey={reset} />
      <button className="btn btn-primary" type="submit" disabled={state === 'sending' || !token}>
        {state === 'sending' ? <><span className="spin" />{t.sending}</> : t.submit}
      </button>
      <p className="help"><a className="link" href={privacyHref}>{t.privacy}</a></p>
    </form>
  );
}

// Pays proposés sous le champ (saisie libre possible) : Afrique d'abord, puis quelques pays francophones hors d'Afrique.
const CODES = 'CM CI SN BJ TG BF ML NE GN GA CG CD TD CF GQ MG RW BI DJ KM MR MA DZ TN EG NG GH KE UG TZ ZA ET AO MZ ZM ZW SL LR GM GW CV ST SC MU NA BW LS SZ MW SD SS ER SO LY FR BE CH CA US GB'.split(' ');
function countryNames(lang: 'fr' | 'en') {
  const dn = new Intl.DisplayNames([lang], { type: 'region' });
  return CODES.map((c) => dn.of(c) ?? c);
}
