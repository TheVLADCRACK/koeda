'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { deleteFaq, deleteReply, reply, saveFaq, saveReply, setConversationStatus } from '@/lib/support';

/** Boîte de réception à jour sans recharger (nouveaux messages des agences). */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => !document.hidden && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

/** Réponse texte, réponses enregistrées en un clic, résolution de la conversation. */
export function ReplyBox({ conversationId, agency, status, replies }: { conversationId: string; agency: string; status: string; replies: { title: string; body: string }[] }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rid = useRef(crypto.randomUUID());
  const send = () =>
    start(async () => {
      const r = await reply(conversationId, text, rid.current);
      if (!r.ok) return setError(r.error); // le texte reste : une erreur ne vide jamais un formulaire
      rid.current = crypto.randomUUID();
      setText('');
      setError(null);
    });
  return (
    <div style={{ padding: 12, borderTop: '1px solid var(--border)' }}>
      {replies.length > 0 && (
        <div className="reasons" style={{ margin: '0 0 8px' }}>
          {replies.map((r) => (
            <button key={r.title} type="button" className="chip" style={{ height: 28, borderRadius: 999 }} onClick={() => setText(r.body)}>{r.title}</button>
          ))}
        </div>
      )}
      {error && <div className="banner err"><span>{error}</span></div>}
      <textarea className="ta" aria-label={`Répondre à ${agency}`} placeholder={`Répondre à ${agency}…`} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await setConversationStatus(conversationId, status === 'resolved' ? 'open' : 'resolved')))}>
          {status === 'resolved' ? 'Rouvrir' : 'Marquer résolue'}
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || !text.trim()} onClick={send}>Envoyer</button>
      </div>
    </div>
  );
}

type Faq = { id: string | null; category: string; position: number; qfr: string; qen: string; afr: string; aen: string; published: boolean };

/** Éditeur d'une question (C-17) : français et anglais, catégorie, ordre ; publiée aussitôt. */
export function FaqEditor({ faq, onDone }: { faq: Faq; onDone?: () => void }) {
  const [f, setF] = useState(faq);
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      {msg && <div className={`banner ${msg.ok ? 'ok' : 'err'}`}><span>{msg.text}</span></div>}
      <span className="seg2" role="radiogroup" aria-label="Langue">
        {(['fr', 'en'] as const).map((l) => (
          <label key={l}><input type="radio" name={`lang-${faq.id ?? 'new'}`} checked={lang === l} onChange={() => setLang(l)} />{l === 'fr' ? 'Français' : 'English'}</label>
        ))}
      </span>
      <div className="field" style={{ marginTop: 10 }}>
        <label htmlFor={`q-${faq.id}`}>Question</label>
        <div className="input"><input id={`q-${faq.id}`} maxLength={200} value={lang === 'fr' ? f.qfr : f.qen} onChange={(e) => setF({ ...f, [lang === 'fr' ? 'qfr' : 'qen']: e.target.value })} /></div>
      </div>
      <div className="field">
        <label htmlFor={`a-${faq.id}`}>Réponse</label>
        <textarea id={`a-${faq.id}`} className="ta" maxLength={3000} value={lang === 'fr' ? f.afr : f.aen} onChange={(e) => setF({ ...f, [lang === 'fr' ? 'afr' : 'aen']: e.target.value })} />
      </div>
      <div className="form2">
        <div className="field">
          <label htmlFor={`c-${faq.id}`}>Catégorie</label>
          <div className="input"><input id={`c-${faq.id}`} maxLength={60} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></div>
        </div>
        <div className="field">
          <label htmlFor={`o-${faq.id}`}>Ordre</label>
          <div className="input"><input id={`o-${faq.id}`} className="num" type="number" min={0} max={999} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} /></div>
        </div>
      </div>
      {!f.qen.trim() && <p className="muted" style={{ fontSize: 13 }}>Version anglaise manquante : la question s&apos;affiche en français pour les agences en anglais.</p>}
      <label className="check" style={{ marginBottom: 10 }}><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /><span>Publiée</span></label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {faq.id && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => confirm('Supprimer cette question ?') && start(async () => void (await deleteFaq(faq.id!)))}>Supprimer</button>}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveFaq(f);
              setMsg(r.ok ? { ok: true, text: 'Publiée.' } : { ok: false, text: r.error });
              if (r.ok) onDone?.();
            })
          }
        >
          Publier
        </button>
      </div>
    </div>
  );
}

export function NewFaq() {
  const [open, setOpen] = useState(false);
  return open ? (
    <section className="card card-b"><FaqEditor faq={{ id: null, category: '', position: 10, qfr: '', qen: '', afr: '', aen: '', published: true }} onDone={() => setOpen(false)} /></section>
  ) : (
    <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Nouvelle question</button>
  );
}

export function SavedReplyEditor({ id, title, body }: { id: string | null; title: string; body: string }) {
  const [t, setT] = useState(title);
  const [b, setB] = useState(body);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="row" style={{ display: 'block' }}>
      {error && <div className="banner err"><span>{error}</span></div>}
      <div className="input" style={{ marginBottom: 6 }}><input aria-label="Titre" placeholder="Titre" maxLength={80} value={t} onChange={(e) => setT(e.target.value)} /></div>
      <textarea className="ta" aria-label="Texte" placeholder="Texte de la réponse" maxLength={4000} value={b} onChange={(e) => setB(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
        {id && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => start(async () => void (await deleteReply(id)))}>Supprimer</button>}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveReply(id, t, b);
              setError(r.ok ? null : r.error);
              if (r.ok && !id) {
                setT('');
                setB('');
              }
            })
          }
        >
          Enregistrer
        </button>
      </div>
    </div>
  );
}
