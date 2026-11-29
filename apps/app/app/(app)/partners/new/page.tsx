import { getTranslations } from 'next-intl/server';
import { PartnerEditor } from '@/components/network/partner-editor';
import { operatorsOf } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

export default async function NewPartnerPage() {
  const { m } = await requirePagePermission('partners.edit');
  const t = await getTranslations('partners');
  const tn = await getTranslations('network');
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tn('section')} / {tn('partners')}</div>
          <h1>{t('newTitle')}</h1>
          <p className="sub">{t('newSubtitle')}</p>
        </div>
      </div>
      <PartnerEditor country={m.agency.countryCode} operators={await operatorsOf(m.agency.countryCode)} />
    </>
  );
}
