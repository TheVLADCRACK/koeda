import type { Dict } from '@/content';
import type { Lang } from '@/lib/site';
import { SignupLink } from '../ui/signup-link';

/** Barre collante en bas sur mobile : « Créer mon compte » toujours à portée de pouce (masquée sur ordinateur). */
export function StickyCta({ t, lang }: { t: Dict; lang: Lang }) {
  return (
    <div className="sticky-cta" data-sticky>
      <div className="sticky-in">
        <span className="sticky-txt">{t.cta.trial}</span>
        <SignupLink lang={lang} placement="sticky" className="btn btn-primary btn-sm">
          {t.cta.signup}
        </SignupLink>
      </div>
    </div>
  );
}
