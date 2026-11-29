'use client';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { OrderFormData } from '@/lib/order-form-data';
import { Banner } from '../form/fields';
import { OrderForm } from '../orders/order-form';
import { postJson } from './post';

/** A-10 : étape facultative ; l'exemple collé montre l'analyse, la commande arrive « À affecter ». */
export function FirstOrderStep({ data, example }: { data: OrderFormData; example: string }) {
  const t = useTranslations('onboarding');
  const tErr = useTranslations('errors');
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function next() {
    if (loading) return;
    setLoading(true);
    const err = await postJson('/api/onboarding/first-order-done', {});
    if (!err) return router.replace('/onboarding/notifications');
    setFailed(true);
    setLoading(false);
  }

  return (
    <>
      <h1>{t('firstOrderTitle')}</h1>
      <p className="sub">{t('firstOrderSubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{tErr('generic')}</Banner>}
        {data.partners.length ? <OrderForm data={data} compact initialPaste={example} onCreated={() => void next()} /> : <p className="muted">{t('firstOrderNoPartner')}</p>}
      </div>
      <div className="ob-foot">
        <button type="button" className="btn btn-ghost later" disabled={loading} onClick={next}>
          {t('later')}
        </button>
      </div>
    </>
  );
}
