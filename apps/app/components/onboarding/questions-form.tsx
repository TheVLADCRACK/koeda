'use client';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Banner } from '../form/fields';
import { postJson } from './post';

export type QuestionView = { key: string; label: string; options: { key: string; label: string }[] };

/** Questionnaire obligatoire, sans bouton « Passer » (CDC § 7.6). */
export function QuestionsForm({ questions }: { questions: QuestionView[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showMissing, setShowMissing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const missing = questions.filter((q) => !answers[q.key]);
    if (missing.length) {
      setShowMissing(true);
      document.getElementById(`q-${missing[0]!.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setLoading(true);
    setFailed(null);
    const err = await postJson('/api/onboarding/answers', { answers });
    if (!err) return router.replace('/onboarding/partners');
    setFailed(err.code === 'network' ? t('errors.network') : t('errors.generic'));
    setLoading(false);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'contents' }}>
      <h1>{t('onboarding.questionsTitle')}</h1>
      <p className="sub">{t('onboarding.questionsSubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{failed}</Banner>}
        {questions.map((q) => {
          const missing = showMissing && !answers[q.key];
          return (
            <fieldset key={q.key} id={`q-${q.key}`} className="q" aria-invalid={missing}>
              <legend>{q.label}</legend>
              <div className="qgrid" style={q.options.length === 3 ? { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } : undefined}>
                {q.options.map((o) => (
                  <label key={o.key} className="choice">
                    <input
                      type="radio"
                      name={q.key}
                      value={o.key}
                      checked={answers[q.key] === o.key}
                      onChange={() => setAnswers((s) => ({ ...s, [q.key]: o.key }))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              {missing && <p className="help err" style={{ marginTop: 6 }}>{t('onboarding.questionRequired')}</p>}
            </fieldset>
          );
        })}
      </div>
      <div className="ob-foot">
        <button type="submit" className="btn btn-primary next" disabled={loading} aria-busy={loading}>
          {loading ? t('onboarding.saving') : t('onboarding.continue')}
          {!loading && <HugeiconsIcon icon={ArrowRight01Icon} className="ico" />}
        </button>
      </div>
    </form>
  );
}
