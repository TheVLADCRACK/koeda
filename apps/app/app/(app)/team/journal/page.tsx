import { z } from 'zod';
import { Journal } from '@/components/hr/journal';
import { loadJournal } from '@/lib/journal-data';
import { requirePagePermission } from '@/lib/page-guard';

const filtersSchema = z.object({
  period: z.enum(['today', 'week', 'month']).catch('today'),
  actor: z.uuid().or(z.literal('')).catch(''),
  group: z.enum(['', 'orders', 'money', 'stock', 'team']).catch(''),
  q: z.string().trim().max(80).catch(''),
  before: z.iso.datetime().optional().catch(undefined),
});

/** Journal d'activité (A-46) : propriétaire et droit « Journal d'activité ». */
export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { session, m } = await requirePagePermission('settings.journal');
  const filters = filtersSchema.parse(await searchParams);
  return <Journal data={await loadJournal(m, session.user.id, filters)} filters={filters} />;
}
