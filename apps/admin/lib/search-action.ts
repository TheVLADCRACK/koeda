'use server';
import { search } from './data';
import { requireAdmin } from './guard';

export async function searchAction(q: string) {
  await requireAdmin();
  return search(q.slice(0, 80));
}
