import { getLocale, getTranslations } from 'next-intl/server';
import { QuestionsForm } from '@/components/onboarding/questions-form';
import { OnboardingShell } from '@/components/onboarding/shell';
import { activeQuestions } from '@/lib/membership';
import { requireStep } from '@/lib/onboarding-page';

export default async function QuestionsStep() {
  await requireStep('questions');
  const [t, locale, questions] = await Promise.all([getTranslations('onboarding'), getLocale(), activeQuestions()]);
  const lang = locale === 'en' ? 'en' : 'fr';
  return (
    <OnboardingShell step="questions" tip={t('questionsTip')}>
      <QuestionsForm
        questions={questions.map((q) => ({
          key: q.key,
          label: q.label[lang],
          options: q.options.map((o) => ({ key: o.key, label: o.label[lang] })),
        }))}
      />
    </OnboardingShell>
  );
}
