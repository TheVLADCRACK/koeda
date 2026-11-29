import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PartnerEditor } from '@/components/network/partner-editor';
import { listPartners, operatorsOf } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function EditPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, m } = await requirePagePermission('partners.edit');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [partner] = await listPartners(m, session.user.id, id);
  if (!partner) notFound();
  const t = await getTranslations('partners');
  const tn = await getTranslations('network');
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tn('section')} / {tn('partners')}</div>
          <h1>{t('editTitle', { name: partner.displayName })}</h1>
        </div>
      </div>
      <PartnerEditor country={m.agency.countryCode} operators={await operatorsOf(m.agency.countryCode)} partner={partner} />
    </>
  );
}
