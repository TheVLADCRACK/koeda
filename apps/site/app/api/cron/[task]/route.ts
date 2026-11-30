import { safeEqual } from '@/lib/crypto';
import { runTask } from '@/lib/cron';
import { env } from '@/lib/env';

// Appelé par le cron Hostinger : curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://koeda.nerix.site/api/cron/<tâche>
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: Request, { params }: { params: Promise<{ task: string }> }) {
  const auth = req.headers.get('authorization') ?? '';
  if (!safeEqual(auth, `Bearer ${env().CRON_SECRET}`)) return new Response('Refusé', { status: 401 });
  const { task } = await params;
  const r = await runTask(task);
  return new Response(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
export const POST = GET;
