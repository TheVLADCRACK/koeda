import { lockup } from '@koeda/ui/illustrations';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { Svg } from '@/components/svg';
import { currentAdmin } from '@/lib/auth';

/** C-01 / C-02 : mot de passe puis code envoyé par e-mail, à chaque connexion. Pas d'inscription ni de récupération ici. */
export default async function LoginPage() {
  if (await currentAdmin()) redirect('/');
  return (
    <main className="cauth" style={{ minHeight: '100dvh' }}>
      <div className="cauth-top"><Svg art={lockup} role="img" aria-label="Koeda" /></div>
      <LoginForm />
      <p className="legal">Accès réservé à l&apos;équipe Koeda</p>
    </main>
  );
}
