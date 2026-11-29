'use client';
import { BUILTIN_TEMPLATES, PERMISSION_GROUPS, type PermissionGroup } from '@koeda/core';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Checkbox } from '../form/fields';
import type { CustomTemplate } from '@/lib/team-data';

// Matrice d'A-33 : chaque écran en trois colonnes ; une case coche toutes les permissions de sa colonne.
const MATRIX: Record<PermissionGroup, [string[], string[], string[]]> = {
  orders: [['orders.view', 'orders.archives'], ['orders.create', 'orders.edit', 'orders.assign', 'orders.launch', 'orders.close'], ['orders.cancel', 'orders.correct']],
  partners: [['partners.view'], ['partners.edit'], ['partners.stats']],
  drivers: [['drivers.view'], ['drivers.edit', 'drivers.code'], ['drivers.suspend']],
  cash: [['cash.view'], ['cash.deposit'], ['cash.gap']],
  payouts: [['payouts.view'], ['payouts.record'], ['payouts.dispute']],
  stock: [['stock.view'], ['stock.receive'], ['stock.adjust']],
  reports: [['reports.ops', 'reports.finance', 'reports.export'], [], []],
  settings: [[], ['settings.zones', 'settings.reasons'], ['settings.team', 'settings.hr', 'settings.journal']],
};

/** Permissions (CDC § 5.2) : matrice de la maquette, avec le réglage fin permission par permission à la demande. */
export function PermissionChecklist({ value, onChange, allowed, disabled }: { value: string[]; onChange: (v: string[]) => void; allowed: string[]; disabled?: boolean }) {
  const t = useTranslations('permissions');
  const [detail, setDetail] = useState(false);
  const toggle = (p: string, on: boolean) => onChange(on ? [...value, p] : value.filter((x) => x !== p));
  const cell = (perms: string[]) => {
    if (!perms.length) return <span className="muted">—</span>;
    const usable = perms.filter((p) => allowed.includes(p));
    const on = perms.filter((p) => value.includes(p)).length;
    return (
      <input
        type="checkbox"
        className="perm-cb"
        aria-label={perms.map((p) => t(p as never)).join(', ')}
        title={perms.map((p) => t(p as never)).join(' · ')}
        checked={on === perms.length}
        ref={(el) => {
          if (el) el.indeterminate = on > 0 && on < perms.length;
        }}
        disabled={disabled || !usable.length}
        onChange={(e) => onChange(e.target.checked ? [...new Set([...value, ...usable])] : value.filter((x) => !perms.includes(x)))}
      />
    );
  };
  return (
    <>
      <table className="tbl perm-matrix">
        <thead>
          <tr>
            <th>{t('matrix.screen')}</th>
            <th className="c">{t('matrix.view')}</th>
            <th className="c">{t('matrix.edit')}</th>
            <th className="c">{t('matrix.sensitive')}</th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(MATRIX) as PermissionGroup[]).map((g) => (
            <tr key={g}>
              <td>{t(`groups.${g}`)}</td>
              {MATRIX[g].map((perms, i) => (
                <td key={i} className="c">{cell(perms)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8, paddingLeft: 0 }} aria-expanded={detail} onClick={() => setDetail(!detail)}>
        {t(detail ? 'matrix.hideDetail' : 'matrix.showDetail')}
      </button>
      {detail && (
        <div className="perm-groups" style={{ marginTop: 8 }}>
          {(Object.keys(PERMISSION_GROUPS) as PermissionGroup[]).map((group) => (
            <fieldset key={group} disabled={disabled}>
              <legend>{t(`groups.${group}`)}</legend>
              {PERMISSION_GROUPS[group].map((p) => (
                <Checkbox key={p} checked={value.includes(p)} disabled={!allowed.includes(p)} onChange={(on) => toggle(p, on)}>
                  <span style={allowed.includes(p) ? undefined : { opacity: 0.5 }}>{t(p as never)}</span>
                </Checkbox>
              ))}
            </fieldset>
          ))}
        </div>
      )}
    </>
  );
}

/** Nom affiché d'un rôle de départ : modèle livré (traduit), modèle de l'agence, ou « Personnalisé ». */
export function useRoleName() {
  const t = useTranslations('templates');
  return (label: string | null) => (label && label in BUILTIN_TEMPLATES ? t(label as never) : label === 'custom' || !label ? t('custom') : label);
}

/** Liste des modèles : 5 livrés + ceux de l'agence + « Personnalisé ». */
export function TemplateSelect({ id, value, onChange, custom }: { id: string; value: string; onChange: (key: string, perms: string[] | null) => void; custom: CustomTemplate[] }) {
  const roleName = useRoleName();
  return (
    <div className="input">
      <select
        id={id}
        value={value}
        onChange={(e) => {
          const key = e.target.value;
          const builtin = BUILTIN_TEMPLATES[key];
          const own = custom.find((c) => c.name === key);
          onChange(key, builtin ? [...builtin] : (own?.permissions ?? null));
        }}
      >
        {Object.keys(BUILTIN_TEMPLATES).map((k) => (
          <option key={k} value={k}>
            {roleName(k)}
          </option>
        ))}
        {custom.map((c) => (
          <option key={c.id} value={c.name}>
            {c.name}
          </option>
        ))}
        <option value="custom">{roleName('custom')}</option>
      </select>
    </div>
  );
}
