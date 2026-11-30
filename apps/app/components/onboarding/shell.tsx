import { Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { lockup } from '@koeda/ui/illustrations';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { LangSwitch } from '../auth/lang-switch';
import { Svg } from '../svg';

const STEPS = ['agency', 'questions', 'drivers', 'partners', 'first-order', 'notifications'] as const;
export type Step = (typeof STEPS)[number];

export async function OnboardingShell({ step, tip, children }: { step: Step; tip: ReactNode; children: ReactNode }) {
  const t = await getTranslations('onboarding');
  const current = STEPS.indexOf(step);
  return (
    <div className="ob">
      <aside className="ob-side">
        <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 20, width: 'auto', alignSelf: 'flex-start', color: 'var(--text)' }} />
        <ol className="ob-list">
          {STEPS.map((s, i) => (
            <li key={s} className={i < current ? 'done' : i === current ? 'cur' : ''} aria-current={i === current ? 'step' : undefined}>
              <span className="n">{i < current ? <HugeiconsIcon icon={Tick02Icon} size={14} /> : i + 1}</span>
              {t(`steps.${s}`)}
            </li>
          ))}
        </ol>
        <div className="tip">{tip}</div>
      </aside>
      <main className="ob-main">
        <div className="ob-head">
          <div className="steps" aria-hidden="true">
            {STEPS.map((s, i) => (
              <i key={s} className={i < current ? 'done' : i === current ? 'on' : ''} />
            ))}
          </div>
          <LangSwitch short />
        </div>
        <div className="ob-step">{t(step === 'questions' ? 'stepQuestions' : ['drivers', 'partners', 'first-order'].includes(step) ? 'stepOptional' : 'step', { n: current + 1, total: STEPS.length })}</div>
        {children}
      </main>
    </div>
  );
}
