import { displayPhone } from '@koeda/core';
import { Copy01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { CopyValue } from '../form/copy-value';

/** Pastille d'opérateur des maquettes (OM orange, MO jaune pour MTN). */
export function OperatorBadge({ code, name }: { code: string; name: string }) {
  const tone = code.startsWith('ORANGE') ? { background: '#FFF1E7', color: '#B74E05' } : code.startsWith('MTN') ? { background: '#FEF4E2', color: '#9A6306' } : undefined;
  const short = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return <span className="avatar" style={tone}>{short}</span>;
}

/** Numéro de reversement (A-20, A-26) : copiable au clic sur le numéro ou sur l'icône. */
export function PayoutNumber({ code, operator, number, holder, caption, copyLabel }: { code: string; operator: string; number: string; holder: string; caption?: string; copyLabel: string }) {
  const shown = displayPhone(number);
  return (
    <div className="copyrow">
      <OperatorBadge code={code} name={operator} />
      <div className="grow">
        <div className="muted" style={{ fontSize: 12 }}>{caption ?? `${operator} · ${holder}`}</div>
        <CopyValue value={number}><b className="num">{shown}</b></CopyValue>
      </div>
      <CopyValue value={number} className="ibtn"><span title={copyLabel}><HugeiconsIcon icon={Copy01Icon} className="ico" /></span></CopyValue>
    </div>
  );
}
