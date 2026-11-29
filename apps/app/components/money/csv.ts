'use client';

/** Export CSV produit dans le navigateur (jamais stocké) : point-virgule et BOM pour Excel, formules neutralisées. */
export function downloadCsv(name: string, head: string[], rows: string[][], signature: string) {
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(cell).join(';')).concat(['', cell(signature)]).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` }).click();
  URL.revokeObjectURL(url);
}
