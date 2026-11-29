'use client';

/** Appel à notre API ; renvoie { ok, data } ou { ok: false, code, field }. */
export async function api<T = { status: string }>(url: string, method: string, body?: unknown) {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { code?: string; field?: string };
    // Abonnement expiré ou limite de formule : la page Abonnement propose la suite (CDC § 8.15.3).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- utilitaire hors composant : rechargement complet voulu (mur d'abonnement)
    if (data.code === 'subscription_blocked' || data.code === 'plan_limit') window.location.assign(`/settings/billing${data.code === 'plan_limit' ? '?limit=1' : ''}`);
    return res.ok ? ({ ok: true, data } as const) : ({ ok: false, code: data.code ?? 'generic', field: data.field, data } as const);
  } catch {
    return { ok: false, code: 'network', field: undefined, data: undefined } as const;
  }
}
