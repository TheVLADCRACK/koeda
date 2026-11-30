import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { adminOr401 } from '@/lib/admin';
import { aiComplete } from '@/lib/ai';
import { allow } from '@/lib/rate-limit';

const body = z.object({ instruction: z.string().trim().min(3).max(1000), selection: z.string().max(8000), title: z.string().max(200), keyword: z.string().max(80) });

export async function POST(req: Request) {
  const a = await adminOr401(req.method);
  if (!a) return Response.json({ error: 'Non autorisé' }, { status: 401 });
  if (!(await allow(`ai:${a.email}`, 30, 3600))) return Response.json({ error: 'Limite horaire de rédaction assistée atteinte.' }, { status: 429 });
  const d = body.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ error: 'Demande invalide.' }, { status: 400 });
  const ctx = `Article : « ${d.data.title} » (mot-clé : ${d.data.keyword || 'non défini'}).${d.data.selection ? `\nPassage sélectionné :\n${d.data.selection}` : ''}`;
  try {
    return Response.json({ text: await aiComplete(d.data.instruction, ctx) });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: 'Clé IA refusée : vérifiez-la dans Intégrations.' }, { status: 502 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: 'Service IA saturé, réessayez dans un instant.' }, { status: 503 });
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
