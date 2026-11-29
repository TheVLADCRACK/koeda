import { getTranslations } from 'next-intl/server';
import { OnboardingShell } from '@/components/onboarding/shell';
import { PartnersStep } from '@/components/onboarding/partners-step';
import { listPartners, operatorsOf } from '@/lib/network-data';
import { requireStep } from '@/lib/onboarding-page';

export default async function PartnersOnboardingPage() {
  const { session, membership } = await requireStep('partners');
  const m = membership!;
  const t = await getTranslations('onboarding');
  const [partners, operators] = await Promise.all([listPartners(m, session.user.id), operatorsOf(m.agency.countryCode)]);
  return (
    <OnboardingShell step="partners" tip={t('partnersTip')}>
      <PartnersStep partners={partners} country={m.agency.countryCode} operators={operators} />
    </OnboardingShell>
  );
}
