import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/shell';
import { LoginForm } from '@/components/auth/login-form';
import { currentSession, publicAuthConfig } from '@/lib/auth-page';

export default async function LoginPage() {
  if (await currentSession()) redirect('/');
  return (
    <AuthShell art="login">
      <LoginForm {...publicAuthConfig()} />
    </AuthShell>
  );
}
