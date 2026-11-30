import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/auth-forms';
import { currentAdmin } from '@/lib/admin';

export const metadata = { title: 'Connexion' };

export default async function Login({ searchParams }: { searchParams: Promise<{ reinitialise?: string }> }) {
  if (await currentAdmin()) redirect('/blog/admin');
  return <LoginForm reset={(await searchParams).reinitialise === '1'} />;
}
