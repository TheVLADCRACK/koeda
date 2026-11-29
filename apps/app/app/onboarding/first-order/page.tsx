import { callingCode } from '@koeda/core';
import { getTranslations } from 'next-intl/server';
import { FirstOrderStep } from '@/components/onboarding/first-order-step';
import { OnboardingShell } from '@/components/onboarding/shell';
import { requireStep } from '@/lib/onboarding-page';
import { loadOrderForm } from '@/lib/order-form-data';

export default async function FirstOrderPage() {
  const { session, membership } = await requireStep('first-order');
  const m = membership!;
  const t = await getTranslations('onboarding');
  // Exemple du cahier (annexe C), avec le numéro du propriétaire pour qu'il soit valable dans son pays.
  const example = t('firstOrderExample', { phone: session.user.phone ?? `+${callingCode(m.agency.countryCode)}` });
  return (
    <OnboardingShell step="first-order" tip={t('firstOrderTip')}>
      <FirstOrderStep data={await loadOrderForm(m, session.user.id)} example={example} />
    </OnboardingShell>
  );
}
