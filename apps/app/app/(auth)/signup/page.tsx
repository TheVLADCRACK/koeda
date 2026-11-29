import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/shell';
import { SignupForm } from '@/components/auth/signup-form';
import { currentSession, publicAuthConfig } from '@/lib/auth-page';
import { guessCountry, listCountries } from '@/lib/countries';

export default async function SignupPage() {
  if (await currentSession()) redirect('/');
  const countries = await listCountries();
  return (
    <AuthShell art="signup">
      <SignupForm {...publicAuthConfig()} countries={countries} defaultCountry={await guessCountry(countries)} />
    </AuthShell>
  );
}
