'use client';
import { Invoice01Icon, SentIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { deleteReply, reply, saveReply, setConversationStatus } from '@/lib/support';

/** Boîte de réception à jour sans recharger (nouveaux messages des agences). */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => !document.hidden && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

/** « Résolue » / « Rouvrir » (C-16), en tête de la conversation. */
export function ResolveButton({ conversationId, status }: { conversationId: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => start(async () => void (await setConversationStatus(conversationId, status === 'resolved' ? 'open' : 'resolved')))}>
      {status !== 'resolved' && <HugeiconsIcon icon={Tick02Icon} className="ico" />}
      {status === 'resolved' ? 'Rouvrir' : 'Résolue'}
    </button>
  );
}

/** Réponse texte (C-16) : réponses enregistrées en un clic, envoi rejouable sans doublon. */
export function ReplyBox({ conversationId, agency, replies }: { conversationId: string; agency: string; replies: { title: string; body: string }[] }) {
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
    <div className="ib-f">
      {replies.length > 0 && (
        <div className="reasons" style={{ margin: '0 0 8px' }}>
          {replies.map((r) => (
            <button key={r.title} type="button" onClick={() => setText(r.body)}><HugeiconsIcon icon={Invoice01Icon} className="ico ic-box" /> Réponse : {r.title}</button>
          ))}
        </div>
      )}
      {error && <div className="banner err" style={{ marginBottom: 8 }}>{error}</div>}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div className="input" style={{ flex: 1, height: 'auto', minHeight: 40, padding: '8px 12px' }}>
          <textarea rows={1} aria-label={`Répondre à ${agency}`} placeholder={`Répondre à ${agency}…`} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim() && send()} style={{ border: 0, outline: 0, resize: 'none', width: '100%', font: 'inherit', background: 'transparent', color: 'var(--text)', maxHeight: 160 }} />
        </div>
        <button type="button" className="btn btn-primary" aria-label="Envoyer" style={{ width: 40, padding: 0, justifyContent: 'center' }} disabled={pending || !text.trim()} onClick={send}><HugeiconsIcon icon={SentIcon} className="ico" /></button>
      </div>
    </div>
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
