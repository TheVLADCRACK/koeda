'use client';
import { ArrowDown01Icon, BubbleChatIcon, Cancel01Icon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../team/api';

type Msg = { id: string; author: 'agency' | 'koeda'; name: string; body: string; at: string };
type Faq = { id: string; category: string; question: string; answer: string };
type Data = { conversation: { id: string; status: string } | null; messages: Msg[]; faq: Faq[] };

const OPEN_EVENT = 'koeda-support-open';
/** Ouvre le panneau depuis n'importe où (mur de blocage, écran de suspension, erreur). */
export const openSupport = () => window.dispatchEvent(new Event(OPEN_EVENT));

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Questions fréquentes proches du texte tapé (mots de 4 lettres et plus en commun). */
function suggest(faq: Faq[], text: string) {
  const words = fold(text).split(/\W+/).filter((w) => w.length >= 4);
  if (!words.length) return faq.slice(0, 2);
  return faq
    .map((f) => ({ f, score: words.filter((w) => fold(`${f.question} ${f.category}`).includes(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.f);
}

/** Support Koeda (A-37) : bouton toujours visible, chat avec l'équipe, FAQ pendant la frappe. */
export function SupportButton({ unread, base = '/api/support' }: { unread: number; base?: string }) {
  const t = useTranslations('support');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [text, setText] = useState('');
  const [faqOpen, setFaqOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [badge, setBadge] = useState(unread);
  const requestId = useRef(crypto.randomUUID());
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const r = await api<Data>(base, 'GET');
    if (r.ok) {
      setData(r.data);
      setBadge(0);
    }
  }, [base]);
  useEffect(() => {
    const show = () => {
      setOpen(true);
      void load();
    };
    window.addEventListener(OPEN_EVENT, show);
    // Réponse de l'équipe : relue en direct si le panneau est ouvert, pastille sinon (flux SSE déjà ouvert par LiveUpdates).
    const reply = () => (open ? void load() : setBadge((n) => n + 1));
    window.addEventListener('koeda-support-reply', reply);
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      window.removeEventListener('koeda-support-reply', reply);
    };
  }, [open, load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [data?.messages.length]);
  // Lien d'une notification « Le support vous a répondu » (/?support=1) : ouvre le panneau.
  useEffect(() => {
    if (new URLSearchParams(location.search).has('support')) openSupport();
  }, []);

  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    const r = await api(`${base}/messages`, 'POST', { body: text.trim(), clientRequestId: requestId.current });
    setBusy(false);
    setError(!r.ok);
    if (!r.ok) return; // le texte reste dans le champ : une erreur ne vide jamais un formulaire
    requestId.current = crypto.randomUUID();
    setText('');
    void load();
  }

  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  const tips = data ? suggest(data.faq, text) : [];
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(true); void load(); }} aria-label={t('open')}>
        <HugeiconsIcon icon={BubbleChatIcon} className="ico" />
        {t('button')}
        {badge > 0 && <span className="cnt red">{badge}</span>}
      </button>
      {open && (
        <>
          <div className="drawer-bg" style={{ zIndex: 60 }} onClick={() => setOpen(false)} />
          <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="support-title" style={{ zIndex: 61, width: 420 }}>
            <div className="drawer-h">
              <div style={{ flex: 1 }}>
                <h2 id="support-title">{t('title')}</h2>
                <div className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}><i className="live" />{t('delay')}</div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={t('close')} onClick={() => setOpen(false)}><HugeiconsIcon icon={Cancel01Icon} className="ico" /></button>
            </div>
            <div className="drawer-b chat" aria-live="polite">
              {!data && <span className="spin" />}
              {data && !data.messages.length && <p className="muted" style={{ fontSize: 13 }}>{t('empty')}</p>}
              {data?.messages.map((m) => (
                <div key={m.id} className={`msg ${m.author === 'agency' ? 'me' : 'them'}`}>
                  <span style={{ whiteSpace: 'pre-wrap' }}>{m.body}</span>
                  <span className="t">{m.author === 'koeda' ? `${m.name}, Koeda · ` : ''}{time(m.at)}</span>
                </div>
              ))}
              {data?.conversation?.status === 'resolved' && <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>{t('resolved')}</p>}
              <div ref={end} />
            </div>
            <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)' }}>
              {tips.length > 0 && (
                <>
                  <div className="cap" style={{ marginBottom: 6 }}>{t('faq')}</div>
                  <div className="reasons" style={{ margin: '0 0 10px' }}>
                    {tips.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className="chip"
                        style={{ height: 28, borderRadius: 999 }}
                        aria-expanded={faqOpen === f.id}
                        onClick={() => {
                          setFaqOpen(faqOpen === f.id ? null : f.id);
                          if (faqOpen !== f.id) void api(`/api/support/faq/${f.id}/view`, 'POST', {});
                        }}
                      >
                        {f.question}
                        <HugeiconsIcon icon={ArrowDown01Icon} className="ico" style={{ width: 14, height: 14 }} />
                      </button>
                    ))}
                  </div>
                  {faqOpen && <div className="obj" style={{ whiteSpace: 'pre-wrap' }}>{tips.find((f) => f.id === faqOpen)?.answer}</div>}
                </>
              )}
              {error && <div className="banner err" role="alert"><span>{t('error')}</span></div>}
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <div className="input" style={{ flex: 1, height: 'auto' }}>
                  <textarea
                    aria-label={t('placeholder')}
                    placeholder={t('placeholder')}
                    rows={2}
                    maxLength={4000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), void send())}
                    style={{ all: 'unset', width: '100%', resize: 'none', padding: '8px 0', textAlign: 'left' }}
                  />
                </div>
                <button type="button" className="btn btn-primary" style={{ width: 40, padding: 0 }} aria-label={t('send')} disabled={busy || !text.trim()} onClick={() => void send()}>
                  <HugeiconsIcon icon={SentIcon} className="ico" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** Lien « Contacter le support » (mur de blocage, suspension). */
export function SupportLink({ label, primary }: { label: string; primary?: boolean }) {
  return <button type="button" className={`btn ${primary ? 'btn-primary' : 'btn-secondary'}`} onClick={openSupport}>{label}</button>;
}
