'use client';

/** Envoi JSON vers notre API ; renvoie le corps d'erreur { code, field… } ou null si tout va bien. */
export async function postJson(url: string, body: unknown): Promise<{ code: string; field?: string } | null> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) return null;
    return (await res.json().catch(() => ({ code: 'generic' }))) as { code: string; field?: string };
  } catch {
    return { code: 'network' };
  }
}
