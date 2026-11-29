'use client';

/**
 * Documents PDF (relevés, reçus) générés dans le navigateur au clic, jamais stockés (CLAUDE.md, « Documents »).
 * jsPDF est chargé seulement à ce moment-là. Date de création et identifiant fixés : même données, même fichier.
 */
export type PdfDoc = {
  fileName: string;
  title: string; // ex. « KANGA SHOP »
  subtitle: string; // ex. « Relevé n° 248 · jeudi 20 novembre 2026 »
  agency: string;
  lines?: string[]; // lignes d'information sous l'en-tête
  table?: { head: string[]; body: string[][]; right: number[] };
  totals: { label: string; value: string; strong?: boolean; danger?: boolean }[];
  notes?: string[];
  signature: { before: string; word: string; url: string | null }; // « Généré avec » + « Koeda » (lien)
  date: Date;
  id: string; // identifiant stable du document (numéro), pour un fichier identique
};

// Polices standard du PDF (WinAnsi) : on remplace les espaces fines et le signe moins typographique.
const clean = (s: string) => s.replace(/[  ]/g, ' ').replace(/−/g, '-');

async function build(d: PdfDoc) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setCreationDate(d.date);
  doc.setFileId(Array.from(d.id.padEnd(32, '0').slice(0, 32)).map((ch) => (ch.charCodeAt(0) % 16).toString(16)).join(''));
  doc.setProperties({ title: clean(`${d.title} — ${d.subtitle}`), creator: 'Koeda' });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  let y = 56;
  doc.setFont('helvetica', 'bold').setFontSize(18).text(clean(d.title), M, y);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90).text(clean(d.agency), W - M, y, { align: 'right' });
  y += 18;
  doc.setFontSize(11).setTextColor(60).text(clean(d.subtitle), M, y);
  y += 10;
  doc.setTextColor(20);
  for (const line of d.lines ?? []) {
    y += 16;
    doc.setFontSize(10).text(clean(line), M, y);
  }
  y += 18;
  if (d.table) {
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M },
      head: [d.table.head.map(clean)],
      body: d.table.body.map((r) => r.map(clean)),
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [243, 244, 246], textColor: 90, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(d.table.right.map((i) => [i, { halign: 'right' as const }])),
      theme: 'plain',
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  }
  for (const t of d.totals) {
    if (y > 780) {
      doc.addPage();
      y = 56;
    }
    doc.setFont('helvetica', t.strong ? 'bold' : 'normal').setFontSize(t.strong ? 13 : 10);
    doc.setTextColor(t.danger ? 200 : 20, t.danger ? 30 : 20, t.danger ? 50 : 20);
    doc.text(clean(t.label), M, y);
    doc.text(clean(t.value), W - M, y, { align: 'right' });
    y += t.strong ? 22 : 16;
  }
  doc.setTextColor(60).setFont('helvetica', 'normal').setFontSize(10);
  for (const n of d.notes ?? []) {
    y += 4;
    doc.text(clean(n), M, y, { maxWidth: W - 2 * M });
    y += 14;
  }
  // Pied de page : « Généré avec Koeda », le mot Koeda porte le lien du site public, sans adresse écrite.
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const fy = doc.internal.pageSize.getHeight() - 28;
    doc.setFontSize(9).setTextColor(120);
    const before = `${clean(d.signature.before)} `;
    doc.text(before, M, fy);
    const x = M + doc.getTextWidth(before);
    if (d.signature.url) doc.textWithLink(d.signature.word, x, fy, { url: d.signature.url });
    else doc.text(d.signature.word, x, fy);
    doc.text(`${i} / ${pages}`, W - M, fy, { align: 'right' });
  }
  return doc;
}

export async function downloadPdf(d: PdfDoc) {
  (await build(d)).save(d.fileName);
}

/** Fichier PDF, pour le menu de partage du système (téléphone) quand il accepte les fichiers. */
export async function pdfFile(d: PdfDoc) {
  const blob = (await build(d)).output('blob');
  return new File([blob], d.fileName, { type: 'application/pdf' });
}
