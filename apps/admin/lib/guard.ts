import { notFound, redirect } from 'next/navigation';
import { currentAdmin } from './auth';

/** Page ou action de la console : administrateur connecté ; `super` = super admin seulement. */
export async function requireAdmin(level: 'any' | 'super' = 'any') {
  const a = await currentAdmin();
  if (!a) redirect('/login');
  if (level === 'super' && a.role !== 'super_admin') notFound(); // le support ne voit pas les écrans réservés
  return a;
}
