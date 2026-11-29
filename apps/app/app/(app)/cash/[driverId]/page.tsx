import { can } from '@koeda/core';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CashDriver } from '@/components/money/cash-driver';
import { loadDriverCash } from '@/lib/cash-data';
import { businessDay } from '@/lib/money-day';
import { requirePagePermission } from '@/lib/page-guard';

export default async function DriverCashPage({ params, searchParams }: { params: Promise<{ driverId: string }>; searchParams: Promise<{ day?: string }> }) {
  const { session, m, actor } = await requirePagePermission('cash.view');
  const id = z.uuid().safeParse((await params).driverId);
  if (!id.success) notFound();
  const data = await loadDriverCash(m, session.user.id, id.data, (await searchParams).day);
  if (!data) notFound();
  return <CashDriver data={data} today={businessDay(m.agency.timezone).day} rights={{ deposit: can(actor, 'cash.deposit'), gap: can(actor, 'cash.gap') }} />;
}
