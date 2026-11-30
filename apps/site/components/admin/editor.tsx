'use client';

import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { diffWords } from 'diff';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { addComment, cannibalization, linkSuggestions, resolveComment, revisions, savePost, setStatus, type PostInput } from '@/app/blog/admin/actions/posts';
import { plainText, slugify, type DocNode } from '@/lib/doc';
import { readability, seoChecks, seoScore } from '@/lib/seo-score';
import { Callout, Cta, CTA_LABELS, MediaImage } from './editor-ext';
import { MediaPicker, type PickedMedia } from './media-picker';

type Cat = { id: string; name: string };
type Comment = { id: string; quote: string; body: string; authorEmail: string; resolvedAt: Date | null; createdAt: Date };
type Rev = Awaited<ReturnType<typeof revisions>>[number];
export type EditorInit = PostInput & { status: string; scheduledAt: string | null; publishedAt: string | null; coverUrl: string | null; comments: Comment[] };

/** Bouton de la barre d'outils (garde la sélection de l'éditeur au clic). */
function B({ on, label, run, title }: { on?: boolean; label: string; run: () => void; title?: string }) {
  return <button type="button" className={on ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={run} title={title ?? label} aria-pressed={on}>{label}</button>;
}

const ago = (ms: number) => (ms < 5000 ? "à l'instant" : ms < 60000 ? `il y a ${Math.round(ms / 1000)} s` : `il y a ${Math.round(ms / 60000)} min`);

export function Editor({ init, categories, siteHost, aiReady }: { init: EditorInit; categories: Cat[]; siteHost: string; aiReady: boolean }) {
  const [d, setD] = useState<PostInput>(() => ({ ...init }));
  const [status, setStatusState] = useState(init.status);
  const [coverUrl, setCoverUrl] = useState(init.coverUrl);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState<null | 'cover' | 'inline'>(null);
  const [schedule, setSchedule] = useState(init.scheduledAt?.slice(0, 16) ?? '');
  const [comments, setComments] = useState(init.comments);
  const [suggest, setSuggest] = useState<{ title: string; slug: string }[]>([]);
  const [clash, setClash] = useState<{ title: string; slug: string; status: string }[]>([]);
  const [revs, setRevs] = useState<Rev[] | null>(null);
  const [diffWith, setDiffWith] = useState<Rev | null>(null);
  const [preview, setPreview] = useState<null | 'm' | 'd'>(null);
  const saving = useRef(false);

  const set = useCallback(<K extends keyof PostInput>(k: K, v: PostInput[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setDirty(true);
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto', 'tel'], HTMLAttributes: { rel: null, target: null } } }),
      MediaImage, TableKit.configure({ table: { resizable: false } }), Callout, Cta,
      Placeholder.configure({ placeholder: 'Commencez à écrire… (## pour un titre H2)' }),
    ],
    content: init.content,
    onUpdate: ({ editor: e }) => {
      setD((x) => ({ ...x, content: e.getJSON() as DocNode }));
      setDirty(true);
    },
  });
  const active = useEditorState({ editor, selector: ({ editor: e }) => ({
    h2: e?.isActive('heading', { level: 2 }), h3: e?.isActive('heading', { level: 3 }), b: e?.isActive('bold'), i: e?.isActive('italic'),
    link: e?.isActive('link'), ul: e?.isActive('bulletList'), ol: e?.isActive('orderedList'), q: e?.isActive('blockquote'), code: e?.isActive('codeBlock'),
  }) });

  const save = useCallback(async (mode: 'auto' | 'manual') => {
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    setError('');
    try {
      const r = await savePost(d, mode);
      setD((x) => ({ ...x, slug: r.slug }));
      setSavedAt(Date.now());
      setDirty(false);
      if (mode === 'manual') setMsg('Enregistré');
    } catch (e) {
      setError("L'enregistrement a échoué. Vérifiez votre connexion ; vos modifications restent à l'écran.");
      console.error('[éditeur] enregistrement', e);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }, [d]);

  // Enregistrement automatique 3 s après la dernière frappe.
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => void save('auto'), 3000);
    return () => clearTimeout(t);
  }, [dirty, d, save]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    const first = setTimeout(() => setNow(Date.now()), 0);
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => {
      clearInterval(t);
      clearTimeout(first);
      removeEventListener('beforeunload', warn);
    };
  }, [dirty]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 2200);
    return () => clearTimeout(t);
  }, [msg]);

  // Cannibalisation et suggestions de liens internes (après une pause de frappe).
  useEffect(() => {
    const t = setTimeout(async () => {
      setClash(await cannibalization(d.id, d.focusKeyword).catch(() => []));
      const kws = [d.focusKeyword, ...d.secondaryKeywords, ...d.title.split(/\s+/).filter((w) => w.length > 5)];
      setSuggest(await linkSuggestions(d.id, kws).catch(() => []));
    }, 1200);
    return () => clearTimeout(t);
  }, [d.id, d.focusKeyword, d.secondaryKeywords, d.title]);

  const checks = useMemo(() => seoChecks({ ...d, faqCount: d.faq.length, hasCover: Boolean(d.coverId), siteHost }), [d, siteHost]);
  const score = seoScore(checks);
  const read = useMemo(() => readability(d.content), [d.content]);

  const act = (a: 'publish' | 'schedule' | 'draft' | 'archive') => start(async () => {
    await save('manual');
    const r = await setStatus(d.id, a, a === 'schedule' ? new Date(schedule).toISOString() : undefined);
    if ('error' in r && r.error) return setError(r.error);
    setStatusState(a === 'publish' ? 'published' : a === 'schedule' ? 'scheduled' : a === 'archive' ? 'archived' : 'draft');
    setMsg(a === 'publish' ? 'Article publié' : a === 'schedule' ? 'Publication programmée' : 'Statut mis à jour');
  });

  const insertMedia = (m: PickedMedia) => {
    if (picker === 'cover') {
      set('coverId', m.id);
      setCoverUrl(m.url);
    } else editor?.chain().focus().setImage({ src: m.url, alt: m.alt, mediaId: m.id } as never).run();
    setPicker(null);
  };
  const setLink = () => {
    const prev = editor?.getAttributes('link').href as string | undefined;
    const url = prompt('Adresse du lien (https://… ou /chemin)', prev ?? '/');
    if (url === null) return;
    if (!url) editor?.chain().focus().unsetLink().run();
    else if (/^(https?:|mailto:|tel:|\/|#)/.test(url)) editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    else alert('Adresse refusée : utilisez https://, mailto:, tel: ou un chemin qui commence par /.');
  };
  const aiAssist = async () => {
    const sel = editor?.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ') ?? '';
    const ask = prompt(sel ? 'Que faire du passage sélectionné ? (ex. : rendre plus clair, raccourcir)' : 'Que voulez-vous écrire ? (ex. : un paragraphe sur les écarts de caisse)');
    if (!ask) return;
    setMsg('Rédaction en cours…');
    const res = await fetch('/api/admin/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ instruction: ask, selection: sel, title: d.title, keyword: d.focusKeyword }) });
    const j = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!res.ok || !j.text) return setError(j.error ?? 'La rédaction assistée a échoué.');
    const paras = j.text.split(/\n{2,}/).map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t.trim() }] }));
    editor?.chain().focus().insertContent(paras).run();
    setMsg('Texte inséré : relisez-le avant publication.');
  };
  const loadRevs = async () => setRevs(await revisions(d.id));
  const restore = (r: Rev) => {
    const s = r.snapshot as Partial<PostInput>;
    if (!s.content || !confirm('Restaurer cette version ? Le contenu actuel sera remplacé (il reste dans l’historique).')) return;
    setD((x) => ({ ...x, ...s, id: x.id }) as PostInput);
    editor?.commands.setContent(s.content);
    setDirty(true);
    setMsg('Version restaurée');
  };
  const ch = () => editor!.chain().focus();
  const open = comments.filter((c) => !c.resolvedAt);
  const seoT = d.seoTitle || d.title;
  const url = `${siteHost}/blog/${d.slug || slugify(d.title)}`;

  return (
    <div className="split">
      <div style={{ minWidth: 0 }}>
        <div className="ah" style={{ alignItems: 'center' }}>
          <Link href="/blog/admin/articles" className="link">← Articles</Link>
          <span className="ed-save" aria-live="polite">{isSaving ? 'Enregistrement…' : dirty ? 'Modifications non enregistrées' : savedAt ? `Enregistré ${ago(now - savedAt)}` : 'À jour'}</span>
        </div>
        {error && <p className="banner err" role="alert">{error}</p>}
        <label className="sr-only" htmlFor="ed-title">Titre</label>
        <input id="ed-title" className="ed-title" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="Titre de l'article" maxLength={200} />
        <label className="sr-only" htmlFor="ed-ex">Chapeau</label>
        <textarea id="ed-ex" className="ed-ex" rows={2} value={d.excerpt} onChange={(e) => set('excerpt', e.target.value)} placeholder="Chapeau : deux phrases qui donnent envie de lire" maxLength={400} />
        {editor && (
          <div className="ed-bar" role="toolbar" aria-label="Mise en forme">
            <B label="H2" on={active?.h2} run={() => ch().toggleHeading({ level: 2 }).run()} />
            <B label="H3" on={active?.h3} run={() => ch().toggleHeading({ level: 3 }).run()} />
            <B label="¶" title="Paragraphe" run={() => ch().setParagraph().run()} />
            <span className="sep" />
            <B label="G" title="Gras" on={active?.b} run={() => ch().toggleBold().run()} />
            <B label="I" title="Italique" on={active?.i} run={() => ch().toggleItalic().run()} />
            <B label="Lien" on={active?.link} run={setLink} />
            <span className="sep" />
            <B label="• Liste" on={active?.ul} run={() => ch().toggleBulletList().run()} />
            <B label="1. Liste" on={active?.ol} run={() => ch().toggleOrderedList().run()} />
            <B label="Citation" on={active?.q} run={() => ch().toggleBlockquote().run()} />
            <B label="Code" on={active?.code} run={() => ch().toggleCodeBlock().run()} />
            <span className="sep" />
            <B label="Image" run={() => setPicker('inline')} />
            <B label="Tableau" run={() => ch().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
            <B label="Info" run={() => ch().wrapIn('callout', { variant: 'info' }).run()} />
            <B label="Conseil" run={() => ch().wrapIn('callout', { variant: 'tip' }).run()} />
            <B label="Attention" run={() => ch().wrapIn('callout', { variant: 'warn' }).run()} />
            <span className="sep" />
            {Object.entries(CTA_LABELS).map(([kind, l]) => <B key={kind} label={`+ ${l.replace('Bloc : ', '')}`} run={() => ch().insertContent({ type: 'cta', attrs: { kind } }).run()} />)}
            {aiReady && <><span className="sep" /><B label="Rédaction IA" run={() => void aiAssist()} /></>}
          </div>
        )}
        <div className="ed-body prose-k"><EditorContent editor={editor} /></div>
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel-h">Lisibilité</div>
          <div className="panel-b checks">
            <li><span className={read.long ? 'ko' : 'ok'}>{read.long ? '!' : '✓'}</span>Phrases de plus de 28 mots : {read.long}</li>
            <li><span className={read.dense ? 'ko' : 'ok'}>{read.dense ? '!' : '✓'}</span>Paragraphes de plus de 120 mots : {read.dense}</li>
            <li><span className={read.passivePercent > 15 ? 'ko' : 'ok'}>{read.passivePercent > 15 ? '!' : '✓'}</span>Voix passive : {read.passivePercent} % des phrases</li>
            {read.longExamples.map((s) => <li key={s} className="muted">« {s}… »</li>)}
          </div>
        </div>
      </div>

      <aside className="side-p">
        <details open>
          <summary>Publication <span className={`chip ${status === 'published' ? 'chip-success' : status === 'scheduled' ? 'chip-violet' : 'chip-neutral'}`}>{{ published: 'Publié', scheduled: 'Programmé', draft: 'Brouillon', archived: 'Archivé' }[status]}</span></summary>
          <div className="sp-b">
            {open.length > 0 && <p className="banner warn">{open.length} commentaire(s) de relecture à résoudre avant publication.</p>}
            <button className="btn btn-primary btn-block" disabled={pending} onClick={() => act('publish')}>{status === 'published' ? 'Mettre à jour' : 'Publier maintenant'}</button>
            <div className="field"><label htmlFor="sch">Programmer</label><input id="sch" type="datetime-local" className="input" value={schedule} onChange={(e) => setSchedule(e.target.value)} /></div>
            <button className="btn btn-secondary btn-block" disabled={pending || !schedule} onClick={() => act('schedule')}>Programmer</button>
            <div className="row-acts">
              <button className="btn btn-secondary btn-xs" onClick={() => void save('manual')}>Enregistrer le brouillon</button>
              {status !== 'draft' && <button className="btn btn-secondary btn-xs" onClick={() => act('draft')}>Repasser en brouillon</button>}
              <button className="btn btn-secondary btn-xs" onClick={() => act('archive')}>Archiver</button>
            </div>
            <div className="devices"><button className="btn btn-secondary btn-xs" onClick={() => setPreview('m')}>Aperçu mobile</button><button className="btn btn-secondary btn-xs" onClick={() => setPreview('d')}>Aperçu ordinateur</button></div>
            <label className="chk"><input type="checkbox" checked={d.isTest} onChange={(e) => set('isTest', e.target.checked)} /> Article de test</label>
          </div>
        </details>

        <details open>
          <summary>Score SEO <span className={`score ${score >= 80 ? 'hi' : score >= 50 ? 'mid' : 'lo'}`}>{score}</span></summary>
          <div className="sp-b">
            <ul className="checks">{checks.map((c) => <li key={c.id}><span className={c.ok ? 'ok' : 'ko'}>{c.ok ? '✓' : '✗'}</span>{c.label}{c.hint && <small>{c.hint}</small>}</li>)}</ul>
            {clash.length > 0 && <p className="banner warn">Cannibalisation : {clash.map((c) => `« ${c.title} »`).join(', ')} vise déjà ce mot-clé.</p>}
          </div>
        </details>

        <details>
          <summary>Référencement</summary>
          <div className="sp-b">
            <div className="field"><label htmlFor="kw">Mot-clé principal</label><input id="kw" className="input" value={d.focusKeyword} onChange={(e) => set('focusKeyword', e.target.value)} /></div>
            <div className="field"><label htmlFor="kw2">Mots-clés secondaires (séparés par des virgules)</label><input id="kw2" className="input" value={d.secondaryKeywords.join(', ')} onChange={(e) => set('secondaryKeywords', e.target.value.split(',').map((s) => s.trim()).slice(0, 10))} /></div>
            <div className="field"><label htmlFor="st">Titre SEO</label><input id="st" className="input" value={d.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={d.title} maxLength={80} /><span className={`counter ${seoT.length < 30 || seoT.length > 60 ? 'bad' : ''}`}>{seoT.length} / 30–60</span></div>
            <div className="field"><label htmlFor="sd">Méta-description</label><textarea id="sd" className="textarea" style={{ minHeight: 80 }} value={d.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} maxLength={200} /><span className={`counter ${d.seoDescription.length < 110 || d.seoDescription.length > 155 ? 'bad' : ''}`}>{d.seoDescription.length} / 110–155</span></div>
            <div className="field"><label htmlFor="sl">Adresse (slug)</label><input id="sl" className="input" value={d.slug} onChange={(e) => set('slug', slugify(e.target.value))} /><span className="help">{status === 'published' ? 'Modifier l’adresse crée une redirection 301 automatique.' : 'Réservé : « admin ».'}</span></div>
            <div className="field"><label htmlFor="cn">URL canonique (facultatif)</label><input id="cn" className="input" type="url" value={d.canonical} onChange={(e) => set('canonical', e.target.value)} /></div>
            <label className="chk"><input type="checkbox" checked={d.noindex} onChange={(e) => set('noindex', e.target.checked)} /> Ne pas indexer</label>
            <p className="lbl">Aperçu Google</p>
            <div className="serp"><div className="serp-u">{url}</div><div className="serp-t">{seoT.slice(0, 60)}</div><div className="serp-d">{(d.seoDescription || d.excerpt).slice(0, 155)}</div></div>
            <p className="lbl">Aperçu WhatsApp / Facebook</p>
            <div className="wa-prev">{coverUrl ? <img src={coverUrl} alt="" /> : <span className="wa-ph" />}<div><b>{seoT}</b><br /><span className="muted">{siteHost}</span></div></div>
          </div>
        </details>

        <details>
          <summary>Classement</summary>
          <div className="sp-b">
            <div className="field"><label htmlFor="cat">Catégorie</label><select id="cat" className="select" value={d.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)}><option value="">Aucune</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="field"><label htmlFor="tg">Étiquettes (séparées par des virgules)</label><input id="tg" className="input" value={d.tags.join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12))} /></div>
            <p className="lbl">Image de couverture (1200 × 630)</p>
            {coverUrl ? <img src={coverUrl} alt="" style={{ width: '100%', borderRadius: 12, aspectRatio: '1200/630', objectFit: 'cover' }} /> : <p className="muted">Aucune : une image est générée à partir du titre.</p>}
            <div className="row-acts"><button className="btn btn-secondary btn-xs" onClick={() => setPicker('cover')}>Choisir</button>{d.coverId && <button className="btn btn-secondary btn-xs" onClick={() => (set('coverId', null), setCoverUrl(null))}>Retirer</button>}</div>
          </div>
        </details>

        <details>
          <summary>FAQ ({d.faq.length})</summary>
          <div className="sp-b">
            {d.faq.map((f, i) => (
              <div key={i} className="stack" style={{ gap: 6, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                <input className="input" placeholder="Question" value={f.question} onChange={(e) => set('faq', d.faq.map((x, k) => (k === i ? { ...x, question: e.target.value } : x)))} />
                <textarea className="textarea" style={{ minHeight: 70 }} placeholder="Réponse" value={f.answer} onChange={(e) => set('faq', d.faq.map((x, k) => (k === i ? { ...x, answer: e.target.value } : x)))} />
                <button className="link-btn" style={{ justifySelf: 'start', color: 'var(--danger-text)' }} onClick={() => set('faq', d.faq.filter((_, k) => k !== i))}>Retirer</button>
              </div>
            ))}
            <button className="btn btn-secondary btn-xs" onClick={() => set('faq', [...d.faq, { question: '', answer: '' }])}>Ajouter une question</button>
          </div>
        </details>

        <details>
          <summary>Liens internes suggérés ({suggest.length})</summary>
          <div className="sp-b">
            {suggest.length ? suggest.map((s) => (
              <div key={s.slug} style={{ display: 'flex', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>{s.title}</span>
                <button className="btn btn-secondary btn-xs" onClick={() => editor?.chain().focus().insertContent({ type: 'text', text: s.title, marks: [{ type: 'link', attrs: { href: `/blog/${s.slug}` } }] }).run()}>Insérer</button>
              </div>
            )) : <p className="muted">Renseignez le mot-clé principal pour obtenir des suggestions.</p>}
          </div>
        </details>

        <details>
          <summary>Relecture ({open.length})</summary>
          <div className="sp-b">
            <button className="btn btn-secondary btn-xs" onClick={async () => {
              const quote = editor?.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ') ?? '';
              if (!quote) return alert('Sélectionnez d’abord un passage dans le texte.');
              const body = prompt('Votre commentaire sur ce passage');
              if (body) setComments((await addComment(d.id, quote, body)) as Comment[]);
            }}>Commenter la sélection</button>
            {comments.map((c) => (
              <div key={c.id} style={{ fontSize: 13, opacity: c.resolvedAt ? 0.5 : 1 }}>
                <p className="muted" style={{ margin: 0 }}>« {c.quote.slice(0, 80)} »</p>
                <p style={{ margin: '2px 0' }}>{c.body} <span className="muted">— {c.authorEmail.split('@')[0]}</span></p>
                {!c.resolvedAt && <button className="link-btn" onClick={async () => setComments((await resolveComment(c.id, d.id)) as Comment[])}>Résoudre</button>}
              </div>
            ))}
          </div>
        </details>

        <details onToggle={(e) => (e.currentTarget.open && !revs ? void loadRevs() : undefined)}>
          <summary>Historique des versions</summary>
          <div className="sp-b">
            {revs?.filter((r) => (r.snapshot as { content?: unknown }).content).map((r) => (
              <div key={r.id} style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                <span>{new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(r.createdAt))}</span>
                <span className="row-acts"><button className="btn btn-secondary btn-xs" onClick={() => setDiffWith(r)}>Comparer</button><button className="btn btn-secondary btn-xs" onClick={() => restore(r)}>Restaurer</button></span>
              </div>
            )) ?? <p className="muted">Chargement…</p>}
          </div>
        </details>

        <details>
          <summary>Notes internes</summary>
          <div className="sp-b"><textarea className="textarea" value={d.internalNotes} onChange={(e) => set('internalNotes', e.target.value)} placeholder="À vérifier, sources, points à compléter avec votre expérience…" /></div>
        </details>
      </aside>

      {picker && <MediaPicker onPick={insertMedia} onClose={() => setPicker(null)} />}
      {diffWith && (
        <dialog open className="dlg" style={{ maxWidth: 760, position: 'fixed', inset: 0, margin: 'auto', zIndex: 90 }}>
          <h2>Comparaison avec la version du {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(diffWith.createdAt))}</h2>
          <div className="diff">{diffWords(plainText((diffWith.snapshot as PostInput).content), plainText(d.content)).map((part, i) => <span key={i} className={part.added ? 'diff-add' : part.removed ? 'diff-del' : ''}>{part.value}</span>)}</div>
          <div className="dlg-acts"><button className="btn btn-secondary btn-sm" onClick={() => setDiffWith(null)}>Fermer</button><button className="btn btn-primary btn-sm" onClick={() => (restore(diffWith), setDiffWith(null))}>Restaurer cette version</button></div>
        </dialog>
      )}
      {preview && (
        <dialog open className="dlg" style={{ maxWidth: preview === 'm' ? 440 : 1200, width: 'calc(100% - 24px)', position: 'fixed', inset: 0, margin: 'auto', zIndex: 90 }}>
          <div className="dlg-acts" style={{ marginTop: 0, marginBottom: 10 }}><button className="btn btn-secondary btn-sm" onClick={() => setPreview(null)}>Fermer l’aperçu</button></div>
          <iframe title="Aperçu" className={`preview-frame ${preview === 'm' ? 'm' : ''}`} src={`/blog/admin/apercu/${d.id}?t=${savedAt ?? 0}`} />
        </dialog>
      )}
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
