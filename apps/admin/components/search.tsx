'use client';
import { Alert02Icon, Invoice01Icon, Logout03Icon, Search01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { authClient } from '@/lib/auth-client';
import { searchAction } from '@/lib/search-action';

type Results = Awaited<ReturnType<typeof searchAction>>;
type Hit = { group: string; href: string; icon: ReactNode; title: string; sub: string };

const OPEN = 'koeda-console-search';
const open = () => window.dispatchEvent(new Event(OPEN));
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** Termes cherchés surlignés (C-04). */
function Mark({ text, q }: { text: string; q: string }) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (!q || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/** Champ de la barre du haut : ouvre la recherche globale (⌘K / Ctrl+K partout). */
export function Search() {
  return (
    <>
      <button type="button" className="gsrch" onClick={open} aria-label="Recherche globale">
        <HugeiconsIcon icon={Search01Icon} className="ico" style={{ width: 16, height: 16 }} />
        <span className="grow">Agence, e-mail, téléphone, référence…</span>
        <kbd>⌘K</kbd>
      </button>
      <Palette />
    </>
  );
}

/** « Rechercher » sous le logo (C-03). */
export function SearchButton() {
  return (
    <button type="button" className="srch-side" onClick={open}>
      <HugeiconsIcon icon={Search01Icon} className="ico" style={{ width: 15, height: 15 }} />
      Rechercher
      <kbd>⌘K</kbd>
    </button>
  );
}

/** Loupe de la barre mobile (C-03, format mobile). */
export function SearchIcon() {
  return (
    <button type="button" className="ibtn" aria-label="Recherche globale" onClick={open}>
      <HugeiconsIcon icon={Search01Icon} className="ico" />
    </button>
  );
}

/** Recherche globale (C-04) : côté serveur après 2 caractères, délai de frappe ; ↑ ↓ pour naviguer, ↵ pour ouvrir. */
function Palette() {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [r, setR] = useState<Results | null>(null);
  const [sel, setSel] = useState(0);
  useEffect(() => {
    const show = () => {
      ref.current?.showModal();
      setSel(0);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener(OPEN, show);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener(OPEN, show);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => void searchAction(q.trim()).then((x) => (setR(x), setSel(0))), 250);
    return () => clearTimeout(t);
  }, [q]);
  const term = q.trim();
  const hits = useMemo<Hit[]>(() => {
    if (!r || term.length < 2) return [];
    return [
      ...r.agencies.map((a) => ({ group: 'Agences', href: `/agencies/${a.id}`, icon: <span className="ag-logo" style={{ width: 28, height: 28, fontSize: 9 }}>{a.logo || initials(a.name)}</span>, title: a.name, sub: a.sub })),
      ...r.accounts.map((a) => ({ group: 'Comptes', href: a.agencyId ? `/agencies/${a.agencyId}` : '/accounts', icon: <HugeiconsIcon icon={UserIcon} className="ico" style={{ width: 16, height: 16 }} />, title: a.name, sub: a.sub })),
      ...r.payments.map((p) => ({ group: 'Paiements et factures', href: p.agencyId ? `/agencies/${p.agencyId}?tab=payments` : '/billing?tab=payments', icon: <HugeiconsIcon icon={Invoice01Icon} className="ico" style={{ width: 16, height: 16 }} />, title: p.title, sub: p.sub })),
      ...r.errors.map((e) => ({ group: 'Erreurs', href: `/monitoring?code=${e.code}`, icon: <HugeiconsIcon icon={Alert02Icon} className="ico" style={{ width: 16, height: 16 }} />, title: e.code, sub: `Erreur « ${e.message.split(/\s+params: /)[0]!.slice(0, 60)} » · ${e.count} occurrences` })),
    ];
  }, [r, term]);
  const go = (h: Hit | undefined) => {
    if (!h) return;
    ref.current?.close();
    setQ('');
    router.push(h.href);
  };
  return (
    <dialog ref={ref} className="cmdk" aria-label="Recherche globale" onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="cmdk-in">
        <HugeiconsIcon icon={Search01Icon} className="ico" style={{ width: 18, height: 18 }} />
        <input
          autoFocus
          type="text"
          aria-label="Recherche"
          placeholder="Agence, e-mail, téléphone, référence, KOE-…"
          value={q}
          maxLength={80}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setSel((s) => (e.key === 'ArrowDown' ? Math.min(hits.length - 1, s + 1) : Math.max(0, s - 1)));
            }
            if (e.key === 'Enter') go(hits[sel]);
          }}
        />
        <kbd>Échap</kbd>
      </div>
      <div className="cmdk-list">
        {term.length >= 2 && r && !hits.length && <div className="banner info" style={{ margin: 10 }}>Aucun résultat pour « {term} ». Essayez un e-mail, un téléphone ou une référence KPay.</div>}
        {hits.map((h, i) => (
          <Fragment key={`${h.group}-${i}`}>
            {(i === 0 || hits[i - 1]!.group !== h.group) && <div className="cmdk-g">{h.group}</div>}
            <button type="button" className={`cmdk-r${i === sel ? ' on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => go(h)}>
              {h.icon}
              <div className="grow">
                <b><Mark text={h.title} q={term} /></b>
                <div className="muted"><Mark text={h.sub} q={term} /></div>
              </div>
              {i === sel && <kbd>↵</kbd>}
            </button>
          </Fragment>
        ))}
      </div>
      <div className="cmdk-f">
        <span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span>
        <span><kbd>↵</kbd> ouvrir</span>
        <span>Codes d&apos;erreur : tapez <b>KOE-</b></span>
      </div>
    </dialog>
  );
}

export function SignOut() {
  const router = useRouter();
  return (
    <button type="button" className="nav" onClick={() => void authClient.signOut().then(() => router.replace('/login'))}>
      <HugeiconsIcon icon={Logout03Icon} className="ico" />
      Se déconnecter
    </button>
  );
}
