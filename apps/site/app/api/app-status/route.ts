import { appUp } from '@/lib/app-status';

// État de l'application (VPS) vu du site : sert à rediriger « Créer mon compte » vers /maintenance si l'app ne répond pas.
export async function GET() {
  return Response.json({ up: await appUp() }, { headers: { 'Cache-Control': 'public, max-age=30' } });
}
