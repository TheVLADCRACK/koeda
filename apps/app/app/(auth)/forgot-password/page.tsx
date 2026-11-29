import { AuthShell } from '@/components/auth/shell';
import { ForgotForm } from '@/components/auth/forgot-form';
import { publicAuthConfig } from '@/lib/auth-page';

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotForm turnstileSiteKey={publicAuthConfig().turnstileSiteKey} />
    </AuthShell>
  );
}
