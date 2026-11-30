'use client';
import { Download01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import { logExport } from '@/lib/actions';

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Formule injectée dans un tableur (=, +, -, @) : neutralisée par une apostrophe.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** « Exporter CSV » : fichier produit dans le navigateur (séparateur « ; » pour Excel en français), action journalisée. */
export function CsvExport({ what, file, rows }: { what: 'agencies' | 'accounts' | 'payments' | 'journal' | 'onboarding' | 'logs'; file: string; rows: Record<string, unknown>[] }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const r = await logExport(what, rows.length);
    setBusy(false);
    if (!r.ok) return;
    const head = Object.keys(rows[0] ?? {});
    const csv = '﻿' + [head, ...rows.map((x) => head.map((h) => x[h]))].map((l) => l.map(cell).join(';')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `${file}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !rows.length} onClick={() => void run()}>
      <HugeiconsIcon icon={Download01Icon} className="ico" />
      Exporter CSV
    </button>
  );
}
