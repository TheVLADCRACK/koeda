import { AlertCircleIcon, ArrowRight01Icon, Idea01Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { headings, safeHref, type DocNode } from '@/lib/doc';
import { mediaBest, mediaSrcSet, type Media } from '@/lib/blog';
import { Simulator } from '../sections/simulator';
import { SignupLink } from '../ui/signup-link';
import { Icon } from '../ui/icon';
import { dict } from '@/content';
import { waLink } from '@/lib/site';

/**
 * Rendu d'un article à partir du JSON de l'éditeur. Liste blanche de nœuds et de marques : tout le reste est ignoré.
 * Aucun HTML brut n'est injecté, aucune adresse dangereuse n'est rendue (safeHref).
 */
export function PostBody({ doc, media, postId }: { doc: DocNode; media: Map<string, Media>; postId: string }) {
  const ids = headings(doc);
  let h = 0;
  const t = dict('fr');

  const marks = (node: DocNode): ReactNode => {
    let out: ReactNode = node.text ?? '';
    for (const m of node.marks ?? []) {
      if (m.type === 'bold') out = <strong>{out}</strong>;
      else if (m.type === 'italic') out = <em>{out}</em>;
      else if (m.type === 'code') out = <code>{out}</code>;
      else if (m.type === 'strike') out = <s>{out}</s>;
      else if (m.type === 'link') {
        const href = safeHref(m.attrs?.href);
        if (href) {
          const ext = /^https?:/i.test(href) && !href.includes('koeda.nerix.site');
          out = <a href={href} {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{out}</a>;
        }
      }
    }
    return out;
  };
  const kids = (n: DocNode) => n.content?.map((c, i) => <Fragment key={i}>{render(c)}</Fragment>);

  function render(n: DocNode): ReactNode {
    switch (n.type) {
      case 'text': return marks(n);
      case 'paragraph': return <p>{kids(n)}</p>;
      case 'heading': {
        const level = n.attrs?.level === 3 ? 3 : 2;
        const id = ids[h++]?.id;
        return level === 2 ? <h2 id={id}>{kids(n)}</h2> : <h3 id={id}>{kids(n)}</h3>;
      }
      case 'bulletList': return <ul>{kids(n)}</ul>;
      case 'orderedList': return <ol>{kids(n)}</ol>;
      case 'listItem': return <li>{kids(n)}</li>;
      case 'blockquote': return <blockquote>{kids(n)}</blockquote>;
      case 'hardBreak': return <br />;
      case 'horizontalRule': return <hr />;
      case 'codeBlock': return <pre><code>{n.content?.map((c) => c.text).join('')}</code></pre>;
      case 'table': return <div className="tbl"><table><tbody>{kids(n)}</tbody></table></div>;
      case 'tableRow': return <tr>{kids(n)}</tr>;
      case 'tableHeader': return <th>{kids(n)}</th>;
      case 'tableCell': return <td>{kids(n)}</td>;
      case 'image': {
        const m = typeof n.attrs?.mediaId === 'string' ? media.get(n.attrs.mediaId) : undefined;
        const alt = String(n.attrs?.alt ?? m?.alt ?? '');
        const src = m ? mediaBest(m) : safeHref(n.attrs?.src);
        if (!src) return null;
        return (
          <figure>
            <img src={src} srcSet={m ? mediaSrcSet(m) : undefined} sizes="(min-width: 860px) 760px, 100vw" alt={alt} width={m?.width} height={m?.height} loading="lazy" decoding="async" />
            {(n.attrs?.caption || m?.credit) && <figcaption>{String(n.attrs?.caption ?? '')}{m?.credit ? ` ${m.credit}` : ''}</figcaption>}
          </figure>
        );
      }
      case 'callout': {
        const v = n.attrs?.variant === 'tip' ? 'tip' : n.attrs?.variant === 'warn' ? 'warn' : 'info';
        const icon = v === 'tip' ? Idea01Icon : v === 'warn' ? AlertCircleIcon : InformationCircleIcon;
        return <aside className={`callout callout-${v}`}><Icon icon={icon} /><div>{kids(n)}</div></aside>;
      }
      case 'cta': {
        const kind = n.attrs?.kind;
        if (kind === 'simulator') return <div className="post-sim"><Simulator t={t.simulator} lang="fr" compact placement="article-simulator" /></div>;
        const label = String(n.attrs?.label || '');
        if (kind === 'whatsapp') {
          const wa = waLink();
          return wa ? <div className="post-cta"><p>{label || 'Une question sur votre agence ?'}</p><a className="btn btn-wa" href={wa} target="_blank" rel="noopener" data-track="whatsapp_click" data-placement="article">{t.cta.whatsapp}</a></div> : null;
        }
        if (kind === 'apk') return <div className="post-cta"><p>{label || "Vos livreurs installent l'application en une minute."}</p><Link className="btn btn-primary" href="/livreur">{t.cta.download}</Link></div>;
        return (
          <div className="post-cta">
            <p>{label || 'Essayez Koeda gratuitement pendant 14 jours.'}</p>
            <SignupLink lang="fr" placement="article" className="btn btn-primary">{t.cta.signup}<Icon icon={ArrowRight01Icon} className="ico ico-go" /></SignupLink>
          </div>
        );
      }
      default: return null;
    }
  }

  return <div className="prose-k" data-post={postId}>{doc.content?.map((c, i) => <Fragment key={i}>{render(c)}</Fragment>)}</div>;
}
