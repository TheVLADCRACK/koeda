import { getTranslations } from 'next-intl/server';
import { NotificationsStep } from '@/components/onboarding/notifications-step';
import { OnboardingShell } from '@/components/onboarding/shell';
import { requireStep } from '@/lib/onboarding-page';

export default async function NotificationsPage() {
  await requireStep('notifications');
  const t = await getTranslations('onboarding');
  return (
    <OnboardingShell step="notifications" tip={t('notifTip')}>
      <NotificationsStep />
    </OnboardingShell>
  );
}
