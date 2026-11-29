import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/shell';
import { LoginForm } from '@/components/auth/login-form';
import { currentSession, publicAuthConfig } from '@/lib/auth-page';

/** P-02 : connexion de l'espace partenaire. */
export default async function PartnerLoginPage() {
  if (await currentSession()) redirect('/');
  return (
    <AuthShell art="partner">
      <LoginForm {...publicAuthConfig()} partner />
    </AuthShell>
  );
}
