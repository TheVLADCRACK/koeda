import 'server-only';
import sharp from 'sharp';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const WIDTHS = [400, 800, 1200, 1600];
const MAGIC: [string, (b: Buffer) => boolean][] = [
  ['jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['png', (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['webp', (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'],
  ['avif', (b) => b.subarray(4, 12).toString('latin1').startsWith('ftypavi')],
];

/** Vrai type du fichier d'après sa signature (jamais d'après l'extension ni le Content-Type annoncé). */
export const sniffImage = (b: Buffer) => MAGIC.find(([, test]) => test(b))?.[0] ?? null;

/**
 * Convertit en WebP aux largeurs utiles (sans agrandir), orientation appliquée, métadonnées supprimées (EXIF, GPS) :
 * sharp ne recopie aucune métadonnée tant que withMetadata() n'est pas appelé.
 */
export async function processImage(input: Buffer) {
  const base = sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 }).rotate();
  const meta = await base.metadata();
  const width = meta.autoOrient?.width ?? meta.width ?? 0;
  const height = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!width || !height) throw new Error('Image illisible');
  const sizes = WIDTHS.filter((w) => w < width).concat(width <= 1600 ? [width] : []).filter((w, i, a) => a.indexOf(w) === i).sort((a, b) => a - b);
  const files = await Promise.all(sizes.map(async (w) => ({ w, data: await base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78, effort: 4 }).toBuffer() })));
  return { width: Math.min(width, 1600), height: Math.round((Math.min(width, 1600) / width) * height), sizes, files };
}
