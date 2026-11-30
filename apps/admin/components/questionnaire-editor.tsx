'use client';
import { Add01Icon, ArrowDown01Icon, ArrowUp01Icon, Cancel01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, useTransition } from 'react';
import { publishQuestionnaire, type QuestionDraft } from '@/lib/questionnaire';

const blank = (): QuestionDraft => ({ key: null, label: { fr: '', en: '' }, options: [{ key: null, label: { fr: '', en: '' } }, { key: null, label: { fr: '', en: '' } }] });

/** « Nouvelle version » (C-26) : édition de toutes les questions dans un tiroir, publiée d'un coup. */
export function QuestionnaireEditor({ current, canWrite }: { current: QuestionDraft[]; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const [qs, setQs] = useState(current);
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const close = () => (setOpen(false), setQs(current), setError(null));
  const set = (i: number, q: QuestionDraft) => setQs(qs.map((x, j) => (j === i ? q : x)));
  const move = (i: number, d: -1 | 1) => {
    const n = [...qs];
    [n[i], n[i + d]] = [n[i + d]!, n[i]!];
    setQs(n);
  };
  if (!canWrite) return null;
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><HugeiconsIcon icon={Add01Icon} className="ico" />Nouvelle version</button>
      {open && (
        <>
          <div className="drawer-bg" onClick={close} />
          <aside className="drawer" style={{ textAlign: 'left' }} role="dialog" aria-modal="true" aria-label="Nouvelle version du questionnaire" onKeyDown={(e) => e.key === 'Escape' && close()}>
            <div className="drawer-h">
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 18 }}>Nouvelle version</b>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>Posée aux nouvelles agences dès la publication</div>
              </div>
              <button type="button" className="ibtn" aria-label="Fermer" onClick={close}><HugeiconsIcon icon={Cancel01Icon} className="ico" /></button>
            </div>
            <div className="drawer-b" style={{ textAlign: 'left' }}>
              {error && <div className="banner err" style={{ marginBottom: 12 }}>{error}</div>}
              <span className="seg2" role="group" aria-label="Langue" style={{ marginBottom: 12 }}>
                {(['fr', 'en'] as const).map((l) => (
                  <button key={l} type="button" className={lang === l ? 'on2' : undefined} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'fr' ? 'Français' : 'English'}</button>
                ))}
              </span>
              {qs.map((q, i) => (
                <fieldset key={i} className="card" style={{ padding: 12, marginBottom: 12, border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <span className="qn">{i + 1}</span>
                    <span className="grow" />
                    <button type="button" className="ibtn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}><HugeiconsIcon icon={ArrowUp01Icon} className="ico" /></button>
                    <button type="button" className="ibtn" aria-label="Descendre" disabled={i === qs.length - 1} onClick={() => move(i, 1)}><HugeiconsIcon icon={ArrowDown01Icon} className="ico" /></button>
                    <button type="button" className="ibtn" aria-label="Retirer la question" disabled={qs.length === 1} onClick={() => setQs(qs.filter((_, j) => j !== i))}><HugeiconsIcon icon={Delete02Icon} className="ico" /></button>
                  </div>
                  <div className="field">
                    <label htmlFor={`q-${i}`}>Question</label>
                    <div className="input"><input id={`q-${i}`} maxLength={160} value={q.label[lang]} placeholder={lang === 'en' ? q.label.fr : undefined} onChange={(e) => set(i, { ...q, label: { ...q.label, [lang]: e.target.value } })} /></div>
                  </div>
                  <div className="lbl" style={{ margin: '4px 0 6px' }}>Réponses (choix unique)</div>
                  {q.options.map((o, k) => (
                    <div key={k} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                      <div className="input grow"><input aria-label={`Réponse ${k + 1}`} maxLength={160} value={o.label[lang]} placeholder={lang === 'en' ? o.label.fr : undefined} onChange={(e) => set(i, { ...q, options: q.options.map((x, m) => (m === k ? { ...x, label: { ...x.label, [lang]: e.target.value } } : x)) })} /></div>
                      <button type="button" className="ibtn" aria-label={`Retirer la réponse ${k + 1}`} disabled={q.options.length <= 2} onClick={() => set(i, { ...q, options: q.options.filter((_, m) => m !== k) })}><HugeiconsIcon icon={Delete02Icon} className="ico" /></button>
                    </div>
                  ))}
                  {q.options.length < 10 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => set(i, { ...q, options: [...q.options, { key: null, label: { fr: '', en: '' } }] })}><HugeiconsIcon icon={Add01Icon} className="ico" />Ajouter une réponse</button>}
                </fieldset>
              ))}
              {qs.length < 10 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQs([...qs, blank()])}><HugeiconsIcon icon={Add01Icon} className="ico" />Ajouter une question</button>}
              <div className="banner info" style={{ marginTop: 12 }}>Les agences déjà inscrites gardent leurs réponses et leur version. Anglais vide : le français s&apos;affiche.</div>
            </div>
            <div className="drawer-f">
              <span />
              <span style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={close}>Annuler</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await publishQuestionnaire(qs);
                      if (!r.ok) return setError(r.error);
                      setOpen(false);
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
