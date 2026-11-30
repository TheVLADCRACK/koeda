import { getTranslations } from 'next-intl/server';
import { DriversStep } from '@/components/onboarding/drivers-step';
import { OnboardingShell } from '@/components/onboarding/shell';
import { listDrivers } from '@/lib/network-data';
import { requireStep } from '@/lib/onboarding-page';

export default async function DriversOnboardingPage() {
  const { session, membership } = await requireStep('drivers');
  const m = membership!;
  const t = await getTranslations('onboarding');
  return (
    <OnboardingShell step="drivers" tip={t('driversTip')}>
      <DriversStep drivers={await listDrivers(m, session.user.id)} country={m.agency.countryCode} agency={m.agency.name} />
    </OnboardingShell>
  );
}
