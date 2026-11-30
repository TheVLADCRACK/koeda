import { ICON, LOCKUP } from './brand-svg';

const inline = (svg: string) => svg.replace('<svg', '<svg aria-hidden="true" focusable="false"');

/** Logo Koeda (SVG de packages/ui en currentColor), inséré en ligne : aucune requête de plus. */
export function Logo({ className = '', icon = false }: { className?: string; icon?: boolean }) {
  return <span className={`logo ${className}`} dangerouslySetInnerHTML={{ __html: inline(icon ? ICON : LOCKUP) }} />;
}
