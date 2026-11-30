// Simulateur de pertes (docs/site/SIMULATEUR.md). Fonctions pures, sans I/O ; hypothèses modifiables par le visiteur.
export type SimInput = {
  deliveriesPerDay: number; // livraisons par jour
  avgAmount: number; // montant moyen encaissé par livraison (F)
  drivers: number;
  minutesPerEvening: number; // temps passé chaque soir sur les comptes
  gapPercent: number; // part estimée des écarts de caisse (% de l'encaissé)
};
export type SimAssumptions = { workDays: number; hourValue: number; explainablePercent: number };
export const DEFAULT_INPUT: SimInput = { deliveriesPerDay: 50, avgAmount: 12000, drivers: 4, minutesPerEvening: 60, gapPercent: 1 };
export const DEFAULT_ASSUMPTIONS: SimAssumptions = { workDays: 26, hourValue: 1500, explainablePercent: 50 };

const clamp = (v: number, min: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);

export function simulate(raw: SimInput, a: SimAssumptions = DEFAULT_ASSUMPTIONS) {
  const i = {
    deliveriesPerDay: clamp(raw.deliveriesPerDay, 0, 5000),
    avgAmount: clamp(raw.avgAmount, 0, 1_000_000),
    drivers: clamp(raw.drivers, 0, 500),
    minutesPerEvening: clamp(raw.minutesPerEvening, 0, 600),
    gapPercent: clamp(raw.gapPercent, 0, 20),
  };
  const days = clamp(a.workDays, 1, 31);
  const collected = Math.round(i.deliveriesPerDay * i.avgAmount * days);
  const gapCost = Math.round((collected * i.gapPercent) / 100);
  const hours = Math.round(((i.minutesPerEvening * days) / 60) * 10) / 10;
  const timeCost = Math.round(hours * clamp(a.hourValue, 0, 100_000));
  const total = gapCost + timeCost;
  // Part des écarts que le suivi par livreur rend visible (hypothèse affichée, jamais présentée comme un gain garanti).
  const explainable = Math.round((gapCost * clamp(a.explainablePercent, 0, 100)) / 100);
  return { collected, gapCost, hours, timeCost, total, explainable, perDriver: i.drivers ? Math.round(collected / i.drivers) : 0 };
}
