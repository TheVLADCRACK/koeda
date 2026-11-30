import { notFound } from 'next/navigation';
import { redirectIfKnown } from '@/lib/redirects';

// Toute adresse inconnue : redirection 301 si elle est enregistrée, sinon la page 404 du site.
export default async function Missing({ params }: { params: Promise<{ lang: string; missing: string[] }> }) {
  const { lang, missing } = await params;
  await redirectIfKnown(`${lang === 'en' ? '/en' : ''}/${missing.map(encodeURIComponent).join('/')}`);
  notFound();
}
