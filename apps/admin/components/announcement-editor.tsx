'use client';
import { Notification01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveAnnouncement, type AnnouncementInput } from '@/lib/announcements';

type Agency = { id: string; name: string; plan: string; country: string; status: string };
type Kind = AnnouncementInput['target']['kind'];
const KINDS: [Kind, string][] = [['all', 'Toutes les agences'], ['plan', 'Par formule'], ['country', 'Par pays'], ['status', 'Par statut'], ['list', 'Choisies une à une']];
const PLAN: Record<string, string> = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' };
const STATUS: Record<string, string> = { trial: 'Essai', active: 'Actif', grace: 'Grâce', blocked: 'Bloqué', suspended: 'Suspendu' };
// Pages du back-office vers lesquelles un bouton peut mener.
const LINKS: [string, string][] = [['/partners', 'Partenaires'], ['/drivers', 'Livreurs'], ['/orders', 'Pipeline'], ['/statements', 'Relevés'], ['/cash', 'Caisse'], ['/stock', 'Stock'], ['/settings/billing', 'Abonnement'], ['/team', 'Équipe']];
const isFuture = (s: string | null) => !!s && +new Date(s) > Date.now();
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;

/** C-32 : nouveau message ; ciblage, texte fr/en, bouton, période, aperçu ; destinataires figés à l'envoi. */
export function AnnouncementEditor({ agencies, initial }: { agencies: Agency[]; initial: AnnouncementInput }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = f.target;
  const field = (a: Agency) => (t.kind === 'plan' ? a.plan : t.kind === 'country' ? a.country : t.kind === 'status' ? a.status : a.id);
  const chosen = t.kind === 'all' ? agencies : agencies.filter((a) => t.values.includes(field(a)));
  const choices = t.kind === 'all' ? [] : [...new Map(agencies.map((a) => [field(a), t.kind === 'plan' ? PLAN[a.plan] : t.kind === 'country' ? country(a.country) : t.kind === 'status' ? STATUS[a.status] : a.name])).entries()];
  const toggle = (v: string) => setF({ ...f, target: { ...t, values: t.values.includes(v) ? t.values.filter((x) => x !== v) : [...t.values, v] } });
  const save = (publish: boolean) =>
    start(async () => {
      setError(null);
      const r = await saveAnnouncement({ ...f, publish });
      if (!r.ok) return setError(r.error);
      router.push(`/alerts?tab=${publish ? (isFuture(f.startsAt) ? 'scheduled' : 'live') : 'draft'}`);
    });
  const txt = (k: 'title' | 'body' | 'cta') => f[k][lang] || f[k].fr;
  return (
    <div className="lgrid">
      <div className="card">
        <div className="card-h"><h3>Nouveau message</h3></div>
        <div style={{ padding: '14px 16px' }}>
          {error && <div className="banner err" style={{ marginBottom: 12 }}>{error}</div>}
          <div className="lbl">Destinataires</div>
          <div className="reasons" role="radiogroup" aria-label="Destinataires">
            {KINDS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={t.kind === k} className={t.kind === k ? 'on3' : undefined} onClick={() => setF({ ...f, target: { kind: k, values: [] } })}>{l}</button>)}
          </div>
          {choices.length > 0 && (
            <div className="reasons" style={{ marginTop: -6 }}>
              {choices.map(([v, l]) => <button key={v} type="button" role="checkbox" aria-checked={t.values.includes(v)} className={t.values.includes(v) ? 'on3' : undefined} onClick={() => toggle(v)}>{l}</button>)}
            </div>
          )}
          <p className="muted" style={{ fontSize: 13, margin: '0 0 12px' }}>{chosen.length} agence{chosen.length > 1 ? 's' : ''} · liste figée à l&apos;envoi</p>
          <span className="seg2" role="group" aria-label="Langue" style={{ marginBottom: 10 }}>
            {(['fr', 'en'] as const).map((l) => <a key={l} role="button" tabIndex={0} className={lang === l ? 'on2' : undefined} aria-pressed={lang === l} onClick={() => setLang(l)} onKeyDown={(e) => e.key === 'Enter' && setLang(l)} style={{ cursor: 'pointer' }}>{l === 'fr' ? 'Français' : 'English'}</a>)}
          </span>
          <div className="field"><label htmlFor="an-title">Titre</label><div className="input"><input id="an-title" maxLength={80} value={f.title[lang]} onChange={(e) => setF({ ...f, title: { ...f.title, [lang]: e.target.value } })} /></div></div>
          <div className="field"><label htmlFor="an-body">Texte</label><textarea id="an-body" className="ta" maxLength={400} value={f.body[lang]} onChange={(e) => setF({ ...f, body: { ...f.body, [lang]: e.target.value } })} /></div>
          <div className="row2">
            <div className="field"><label htmlFor="an-cta">Bouton <span className="muted">(facultatif)</span></label><div className="input"><input id="an-cta" maxLength={40} value={f.cta[lang]} onChange={(e) => setF({ ...f, cta: { ...f.cta, [lang]: e.target.value } })} /></div></div>
            <div className="field"><label htmlFor="an-url">Mène à</label><div className="input"><select id="an-url" value={f.ctaUrl} onChange={(e) => setF({ ...f, ctaUrl: e.target.value })}><option value="">—</option>{LINKS.map(([u, l]) => <option key={u} value={u}>{l}</option>)}</select></div></div>
          </div>
          <div className="row2">
            <div className="field"><label htmlFor="an-start">Début</label><div className="input num"><input id="an-start" type="datetime-local" value={f.startsAt ?? ''} onChange={(e) => setF({ ...f, startsAt: e.target.value || null })} /></div></div>
            <div className="field"><label htmlFor="an-end">Fin</label><div className="input num"><input id="an-end" type="datetime-local" value={f.endsAt ?? ''} onChange={(e) => setF({ ...f, endsAt: e.target.value || null })} /></div></div>
          </div>
          {!f.title.en.trim() && <p className="muted" style={{ fontSize: 12, margin: '0 0 10px' }}>Sans version anglaise, les agences en anglais voient le texte français.</p>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => save(false)}>Brouillon</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={pending || !chosen.length} onClick={() => save(true)}>{isFuture(f.startsAt) ? 'Programmer' : 'Envoyer maintenant'}</button>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-h"><h3>Aperçu dans le back-office</h3></div>
        <div style={{ padding: '14px 16px' }}>
          <div className="aprev">
            <div className="halo2" style={{ margin: '0 0 10px' }}><HugeiconsIcon icon={Notification01Icon} className="ico" /></div>
            <b>{txt('title') || 'Titre du message'}</b>
            <p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{txt('body') || 'Le texte du message s’affiche ici.'}</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <span className="btn btn-secondary btn-sm">{lang === 'fr' ? 'Plus tard' : 'Later'}</span>
              {txt('cta') && <span className="btn btn-primary btn-sm">{txt('cta')}</span>}
            </div>
          </div>
          <p className="muted" style={{ fontSize: 12, margin: '10px 0 0' }}>S&apos;ouvre une fois, à la prochaine ouverture du back-office, pour chaque utilisateur des agences visées.</p>
        </div>
      </div>
    </div>
  );
}
