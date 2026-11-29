import { archiveCutoff } from '@koeda/core';

/**
 * Journée de travail de l'agence (décision du 21/11) : de 5 h à 5 h, heure de l'agence, comme le pipeline.
 * `day` au format AAAA-MM-JJ ; absent ou invalide : la journée en cours.
 */
export function businessDay(timezone: string, day?: string, now = new Date()) {
  const current = archiveCutoff(now, timezone);
  let start = current;
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    // Midi UTC du jour demandé tombe dans la journée locale pour tous les fuseaux d'Afrique (UTC−1 à UTC+4).
    const noon = new Date(`${day}T12:00:00Z`);
    if (!Number.isNaN(noon.getTime())) start = archiveCutoff(noon, timezone);
  }
  if (start > current) start = current; // pas de journée future
  const end = new Date(start.getTime() + 86_400_000);
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(start.getTime() + 3_600_000));
  return { start, end, day: iso, isToday: start.getTime() === current.getTime() };
}
