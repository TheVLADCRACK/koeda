'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type MediaItem = { id: string; url: string; thumb: string; alt: string; width: number; height: number; source: string; sourceUrl: string | null; author: string | null; license: string | null; credit: string | null; originalName: string | null; bytes: number };
export type PickedMedia = { id: string; url: string; alt: string };
const SOURCES = [['personnelle', 'Photo personnelle'], ['capture', 'Capture Koeda'], ['unsplash', 'Unsplash'], ['pexels', 'Pexels'], ['autre', 'Autre']];

/** Médiathèque : envoi, recherche, filtre « sans texte alternatif », fiche (source, licence, crédit), usages, suppression. */
export function MediaLibrary({ onPick }: { onPick?: (m: PickedMedia) => void }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [q, setQ] = useState('');
  const [noAlt, setNoAlt] = useState(false);
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [usage, setUsage] = useState<{ id: string; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/media?q=${encodeURIComponent(q)}&noalt=${noAlt ? 1 : 0}`);
    if (r.ok) setItems(await r.json());
  }, [q, noAlt]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du navigateur après l'hydratation (absente au rendu serveur)
    setUsage([]);
    if (sel) fetch(`/api/admin/media/${sel.id}`).then((r) => r.json()).then((j: { usage: { id: string; title: string }[] }) => setUsage(j.usage)).catch(() => setUsage([]));
  }, [sel]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.set('file', f);
      const r = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const j = (await r.json().catch(() => ({}))) as MediaItem & { error?: string };
      if (!r.ok) setErr(j.error ?? 'Envoi impossible.');
      else setSel(j);
    }
    setBusy(false);
    void load();
  };
  const patch = async (field: keyof MediaItem, value: string) => {
    if (!sel) return;
    const r = await fetch(`/api/admin/media/${sel.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [field]: value || null, ...(field === 'alt' ? { alt: value } : {}) }) });
    if (r.ok) {
      const m = { ...sel, [field]: value };
      setSel(m);
      setItems((l) => l.map((x) => (x.id === m.id ? m : x)));
    }
  };
  const remove = async () => {
    if (!sel || !confirm('Supprimer définitivement cette image ?')) return;
    const r = await fetch(`/api/admin/media/${sel.id}`, { method: 'DELETE' });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) return setErr(j.error ?? 'Suppression impossible.');
    setSel(null);
    void load();
  };
  const copy = async () => sel && navigator.clipboard.writeText(sel.url).then(() => setErr('')).catch(() => setErr('Copie impossible.'));

  return (
    <div className="stack">
      <div className={`drop ${drag ? 'on' : ''}`} onDragOver={(e) => (e.preventDefault(), setDrag(true))} onDragLeave={() => setDrag(false)} onDrop={(e) => (e.preventDefault(), setDrag(false), void upload(e.dataTransfer.files))}>
        <p style={{ margin: '0 0 10px' }}>Glissez des images ici, ou</p>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? <span className="spin" /> : null}Choisir des images</button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => void upload(e.target.files)} />
        <p className="help" style={{ marginTop: 8 }}>JPG, PNG, WebP, AVIF · 8 Mo max · converties en WebP, métadonnées (EXIF, GPS) supprimées.</p>
      </div>
      {err && <p className="banner err" role="alert">{err}</p>}
      <div className="filters">
        <input className="input" type="search" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="chk"><input type="checkbox" checked={noAlt} onChange={(e) => setNoAlt(e.target.checked)} /> Sans texte alternatif</label>
      </div>
      <div className="split">
        <div className="mgrid">
          {items.map((m) => (
            <button key={m.id} type="button" className={`mcard ${m.alt ? '' : 'noalt'}`} onClick={() => setSel(m)} aria-pressed={sel?.id === m.id}>
              <img src={m.thumb} alt={m.alt} loading="lazy" />
              <div>{m.alt || 'Texte alternatif manquant'}</div>
            </button>
          ))}
          {!items.length && <p className="muted">Aucune image.</p>}
        </div>
        {sel && (
          <div className="panel"><div className="panel-b stack">
            <img src={sel.thumb} alt="" style={{ width: '100%', borderRadius: 12 }} />
            <p className="help">{sel.width} × {sel.height} · {(sel.bytes / 1024).toFixed(0)} Ko · {sel.originalName}</p>
            <div className="field"><label htmlFor="m-alt">Texte alternatif (obligatoire)</label><input id="m-alt" className="input" defaultValue={sel.alt} key={`a${sel.id}`} onBlur={(e) => void patch('alt', e.target.value)} placeholder="Décrivez l’image en une phrase" /></div>
            <div className="field"><label htmlFor="m-src">Source</label><select id="m-src" className="select" defaultValue={sel.source} key={`s${sel.id}`} onChange={(e) => void patch('source', e.target.value)}>{SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="m-url">Adresse de la source</label><input id="m-url" className="input" defaultValue={sel.sourceUrl ?? ''} key={`u${sel.id}`} onBlur={(e) => void patch('sourceUrl', e.target.value)} /></div>
            <div className="field"><label htmlFor="m-aut">Auteur</label><input id="m-aut" className="input" defaultValue={sel.author ?? ''} key={`au${sel.id}`} onBlur={(e) => void patch('author', e.target.value)} /></div>
            <div className="field"><label htmlFor="m-lic">Licence</label><input id="m-lic" className="input" defaultValue={sel.license ?? ''} key={`l${sel.id}`} onBlur={(e) => void patch('license', e.target.value)} placeholder="Licence Unsplash, Licence Pexels…" /></div>
            <div className="field"><label htmlFor="m-cr">Crédit affiché</label><input id="m-cr" className="input" defaultValue={sel.credit ?? ''} key={`c${sel.id}`} onBlur={(e) => void patch('credit', e.target.value)} placeholder="Photo : Prénom Nom / Unsplash" /></div>
            <p className="lbl">Utilisée par</p>
            {usage.length ? <ul className="help" style={{ margin: 0 }}>{usage.map((u) => <li key={u.id}><a className="link" href={`/blog/admin/articles/${u.id}`}>{u.title}</a></li>)}</ul> : <p className="help">Aucun article.</p>}
            <div className="row-acts">
              {onPick && <button type="button" className="btn btn-primary btn-xs" disabled={!sel.alt.trim()} title={sel.alt ? '' : 'Ajoutez un texte alternatif'} onClick={() => onPick({ id: sel.id, url: sel.url, alt: sel.alt })}>Insérer</button>}
              <button type="button" className="btn btn-secondary btn-xs" onClick={() => void copy()}>Copier l’adresse</button>
              <button type="button" className="btn btn-secondary btn-xs" disabled={usage.length > 0} onClick={() => void remove()}>Supprimer</button>
            </div>
            {onPick && !sel.alt.trim() && <p className="help err">Ajoutez un texte alternatif avant d’insérer l’image.</p>}
          </div></div>
        )}
      </div>
    </div>
  );
}
