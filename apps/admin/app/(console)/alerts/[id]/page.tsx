import { schema } from '@koeda/db';
import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AnnouncementEditor } from '@/components/announcement-editor';
import { listAgencies } from '@/lib/data';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

const local = (d: Date | null) => (d ? new Date(+d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : null);

/** C-32 : nouveau message (ou brouillon à reprendre). */
export default async function AlertEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin('super');
  const agencies = (await listAgencies()).map((a) => ({ id: a.id, name: a.name, plan: a.plan, country: a.country, status: a.status }));
  let initial = { id: null as string | null, title: { fr: '', en: '' }, body: { fr: '', en: '' }, cta: { fr: '', en: '' }, ctaUrl: '', target: { kind: 'all' as const, values: [] as string[] }, startsAt: null as string | null, endsAt: null as string | null, publish: false };
  if (id !== 'new') {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    const [r] = await getDb().db.select().from(schema.announcements).where(eq(schema.announcements.id, id));
    if (!r || r.status !== 'draft') notFound();
    initial = { id: r.id, title: r.title, body: r.body, cta: r.cta ?? { fr: '', en: '' }, ctaUrl: r.ctaUrl ?? '', target: r.target as typeof initial.target, startsAt: local(r.startsAt), endsAt: local(r.endsAt), publish: false };
  }
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/alerts">Centre d&apos;alertes</Link></div>
          <h1>{id === 'new' ? 'Nouveau message' : 'Modifier le brouillon'}</h1>
        </div>
      </div>
      <AnnouncementEditor agencies={agencies} initial={initial} />
    </>
  );
}
