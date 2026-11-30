import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import { dict } from '@/content';
import { href, type Lang } from '@/lib/site';
import { Icon } from '../ui/icon';
import { SignupLink } from '../ui/signup-link';

export function FinalCta({ lang }: { lang: Lang }) {
  const t = dict(lang);
  return (
    <section className="sec final">
      <div className="wrap">
        <div className="final-box rv-scale">
          <h2 className="h-sec">{t.home.final.title}</h2>
          <p className="lead">{t.home.final.body}</p>
          <div className="hero-cta">
            <SignupLink lang={lang} placement="final" className="btn btn-light">{t.cta.signup}<Icon icon={ArrowRight01Icon} className="ico ico-go" /></SignupLink>
            <Link href={href(lang, '/contact')} className="btn btn-ghost-ink">{t.cta.demo}</Link>
          </div>
          <p className="final-note">{t.cta.trial}</p>
        </div>
      </div>
    </section>
  );
}
