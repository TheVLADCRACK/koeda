import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CodeForm } from '@/components/admin/auth-forms';
import { PENDING_COOKIE } from '@/lib/admin';
import { readToken } from '@/lib/crypto';

export const metadata = { title: 'Code de vérification' };

export default async function Code() {
  if (!readToken((await cookies()).get(PENDING_COOKIE)?.value)) redirect('/blog/admin/connexion');
  return <CodeForm />;
}
