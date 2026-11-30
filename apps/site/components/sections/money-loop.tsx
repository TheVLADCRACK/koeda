import { Coins01Icon, DashboardSquare01Icon, Motorbike02Icon, SentIcon, Wallet01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { Icon } from '../ui/icon';
import { Logo } from '../ui/logo';

const ICONS = [WhatsappIcon, DashboardSquare01Icon, Motorbike02Icon, Wallet01Icon, SentIcon, Coins01Icon];
const STEP = 1.6; // secondes par étape : un tour complet = 6 × STEP

/**
 * Circuit de l'argent en cercle : un point fait le tour et allume chaque étape à son passage.
 * Sur mobile, le cercle devient une liste verticale (même animation d'allumage).
 */
export function MoneyLoop({ nodes }: { nodes: { title: string; body: string }[] }) {
  return (
    <div className="loop" data-anim style={{ '--n': nodes.length, '--t': `${STEP * nodes.length}s` } as React.CSSProperties}>
      <div className="loop-ring" aria-hidden="true">
        <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="100" /></svg>
        <span className="loop-dot" />
        <span className="loop-core"><Logo icon /></span>
      </div>
      <ol className="loop-nodes">
        {nodes.map((n, i) => (
          <li key={n.title} className="loop-node" style={{ '--x': `${50 + 41 * Math.sin((2 * Math.PI * i) / nodes.length)}%`, '--y': `${50 - 41 * Math.cos((2 * Math.PI * i) / nodes.length)}%`, '--delay': `${STEP * i}s` } as React.CSSProperties}>
            <span className="loop-ico"><Icon icon={ICONS[i % ICONS.length]!} /></span>
            <span><b>{n.title}</b><small>{n.body}</small></span>
          </li>
        ))}
      </ol>
    </div>
  );
}
