import { getTranslations } from 'next-intl/server';
import { AgencyForm } from '@/components/onboarding/agency-form';
import { OnboardingShell } from '@/components/onboarding/shell';
import { citiesOf, timezonesOf } from '@/lib/membership';
import { requireStep } from '@/lib/onboarding-page';

export default async function AgencyStep() {
  const { session } = await requireStep('agency');
  const t = await getTranslations('onboarding');
  const country = session.user.countryCode!; // garanti par requireStep (téléphone et pays renseignés ensemble)
  const [cities, zones] = await Promise.all([citiesOf(country), timezonesOf(country)]);
  return (
    <OnboardingShell
      step="agency"
      tip={
        <>
          <b style={{ color: 'var(--text)' }}>{t('agencyTip')}</b>
          <br />
          {t('agencyTipText')}
        </>
      }
    >
      <AgencyForm country={country} cities={cities.map((c) => c.name)} timezones={zones.map((z) => z.id)} />
    </OnboardingShell>
  );
}
