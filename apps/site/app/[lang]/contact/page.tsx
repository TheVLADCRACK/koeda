import { WhatsappIcon } from '@hugeicons/core-free-icons';
import { ContactForm } from '@/components/sections/contact-form';
import { PageHead } from '@/components/sections/page-head';
import { Icon } from '@/components/ui/icon';
import { pageCtx } from '@/lib/page';
import { pageMeta } from '@/lib/seo';
import { href, waLink } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/contact', t.contact.title, t.contact.sub);
}

export default async function Contact({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const wa = waLink();
  return (
    <>
      <PageHead title={t.contact.title} sub={t.contact.sub} crumbs={[[t.notFound.home, href(lang, '/')]]} center />
      <section className="sec" style={{ paddingTop: 8 }}>
        <div className="wrap contact-grid">
          <div className="card card-pad"><ContactForm t={t.contact.form} privacyHref={href(lang, '/legal/confidentialite')} /></div>
          {wa && (
            <aside className="wa-card">
              <span className="icon-tile" style={{ background: 'rgba(31,184,102,.15)', color: '#1fb866' }}><Icon icon={WhatsappIcon} /></span>
              <h2 className="h-card">{t.contact.waTitle}</h2>
              <p>{t.contact.waBody}</p>
              <a className="btn btn-wa btn-block" href={wa} target="_blank" rel="noopener" data-track="whatsapp_click" data-placement="contact">{t.cta.whatsapp}</a>
            </aside>
          )}
        </div>
      </section>
    </>
  );
}
