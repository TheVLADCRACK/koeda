import { apkUrl, latestRelease } from '@/lib/apk';

// Adresse stable partagée sur WhatsApp et utilisée par l'app : redirige toujours vers la dernière version publiée.
// Le fichier est servi par Neon Object Storage avec Content-Type APK et Content-Disposition « attachment » (posés à l'envoi).
export const dynamic = 'force-dynamic';

export async function GET() {
  const rel = await latestRelease();
  if (!rel) return Response.redirect(new URL('/livreur', process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002'), 302);
  return new Response(null, { status: 302, headers: { Location: apkUrl(rel), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
