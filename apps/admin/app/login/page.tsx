import { lockup } from '@koeda/ui/illustrations';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { Svg } from '@/components/svg';
import { currentAdmin } from '@/lib/auth';

/** C-01 / C-02 : mot de passe puis code envoyé par e-mail, à chaque connexion. */
export default async function LoginPage() {
  if (await currentAdmin()) redirect('/');
  return (
    <main className="auth single">
      <div className="auth-form">
        <div className="auth-top">
          <Svg art={lockup} role="img" aria-label="Koeda" style={{ height: 22, width: 'auto', color: 'var(--text)' }} />
        </div>
        <LoginForm />
        <p className="legal">Accès réservé à l&apos;équipe Koeda</p>
      </div>
    </main>
  );
}
