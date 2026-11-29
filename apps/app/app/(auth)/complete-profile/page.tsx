import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/shell';
import { CompleteForm } from '@/components/auth/complete-form';
import { currentSession } from '@/lib/auth-page';
import { guessCountry, listCountries } from '@/lib/countries';

export default async function CompleteProfilePage() {
  const session = await currentSession();
  if (!session) redirect('/login');
  if (session.user.phone) redirect('/');
  const countries = await listCountries();
  return (
    <AuthShell>
      <CompleteForm countries={countries} defaultCountry={await guessCountry(countries)} />
    </AuthShell>
  );
}
