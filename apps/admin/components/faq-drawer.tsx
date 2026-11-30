'use client';
import { Add01Icon, Alert02Icon, Cancel01Icon, Edit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, useTransition } from 'react';
import { deleteFaq, saveFaq } from '@/lib/support';

export type Faq = { id: string | null; category: string; position: number; qfr: string; qen: string; afr: string; aen: string; published: boolean };

/** Éditeur d'une question (C-17) dans un tiroir : français et anglais, catégorie, ordre ; publiée aussitôt. */
export function FaqDrawer({ faq, categories, label = 'Nouvelle question' }: { faq: Faq; categories: string[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(faq);
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const isNew = !faq.id;
  const close = () => (setOpen(false), setF(faq), setError(null));
  return (
    <>
      {isNew ? (
        <button type="button" className={`btn ${label === 'Nouvelle question' ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setOpen(true)}><HugeiconsIcon icon={Add01Icon} className="ico" />{label}</button>
      ) : (
        <button type="button" className="ibtn" aria-label={`Modifier « ${faq.qfr} »`} onClick={() => setOpen(true)}><HugeiconsIcon icon={Edit02Icon} className="ico" /></button>
      )}
      {open && (
        <>
          <div className="drawer-bg" onClick={close} />
          <aside className="drawer" style={{ textAlign: 'left' }} role="dialog" aria-modal="true" aria-label={isNew ? 'Nouvelle question' : 'Modifier la question'} onKeyDown={(e) => e.key === 'Escape' && close()}>
            <div className="drawer-h">
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 18 }}>{isNew ? 'Nouvelle question' : 'Modifier la question'}</b>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Publiée aussitôt, sans redéploiement</div>
              </div>
              <button type="button" className="ibtn" aria-label="Fermer" onClick={close}><HugeiconsIcon icon={Cancel01Icon} className="ico" /></button>
            </div>
            <div className="drawer-b" style={{ textAlign: 'left' }}>
              {error && <div className="banner err" style={{ marginBottom: 12 }}>{error}</div>}
              <span className="seg2" role="group" aria-label="Langue" style={{ marginBottom: 12 }}>
                {(['fr', 'en'] as const).map((l) => (
                  <a key={l} role="button" tabIndex={0} className={lang === l ? 'on2' : undefined} aria-pressed={lang === l} onClick={() => setLang(l)} onKeyDown={(e) => e.key === 'Enter' && setLang(l)} style={{ cursor: 'pointer' }}>{l === 'fr' ? 'Français' : 'English'}</a>
                ))}
              </span>
              <div className="field">
                <label htmlFor="faq-q">Question</label>
                <div className="input"><input id="faq-q" maxLength={200} value={lang === 'fr' ? f.qfr : f.qen} onChange={(e) => setF({ ...f, [lang === 'fr' ? 'qfr' : 'qen']: e.target.value })} /></div>
              </div>
              <div className="field">
                <label htmlFor="faq-a">Réponse</label>
                <textarea id="faq-a" className="ta" style={{ minHeight: 120 }} maxLength={3000} value={lang === 'fr' ? f.afr : f.aen} onChange={(e) => setF({ ...f, [lang === 'fr' ? 'afr' : 'aen']: e.target.value })} />
              </div>
              <div className="row2">
                <div className="field">
                  <label htmlFor="faq-c">Catégorie</label>
                  <div className="input"><input id="faq-c" list="faq-cats" maxLength={60} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></div>
                  <datalist id="faq-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
                </div>
                <div className="field">
                  <label htmlFor="faq-o">Ordre</label>
                  <div className="input"><input id="faq-o" className="num" type="number" min={0} max={999} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} /></div>
                </div>
              </div>
              <label className="check"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /><span>Publiée (visible des agences)</span></label>
              {(!f.qen.trim() || !f.aen.trim()) && <div className="banner warn"><HugeiconsIcon icon={Alert02Icon} className="ico ic-in" /> Version anglaise manquante : la question s&apos;affiche en français pour les agences en anglais.</div>}
            </div>
            <div className="drawer-f">
              {faq.id ? (
                <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => window.confirm('Supprimer cette question ? Elle disparaît aussitôt pour les agences.') && start(async () => { await deleteFaq(faq.id!); setOpen(false); })}>Supprimer</button>
              ) : <span />}
              <span style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={close}>Annuler</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await saveFaq(f);
                      if (!r.ok) return setError(r.error);
                      setOpen(false);
                      if (isNew) setF(faq);
                    })
                  }
                >
                  Publier
                </button>
              </span>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
