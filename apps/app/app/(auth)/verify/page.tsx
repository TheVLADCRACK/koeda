import { AuthShell } from '@/components/auth/shell';
import { VerifyForm } from '@/components/auth/verify-form';

export default function VerifyPage() {
  return (
    <AuthShell>
      <VerifyForm />
    </AuthShell>
  );
}
