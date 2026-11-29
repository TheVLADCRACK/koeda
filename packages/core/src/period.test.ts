import { describe, expect, it } from 'vitest';
import { periodRange } from './period.ts';

describe('périodes des statistiques', () => {
  it('jour, semaine du lundi, mois, année et période précédente', () => {
    expect(periodRange('day', '2026-11-21')).toEqual({ from: '2026-11-21', to: '2026-11-22', prevFrom: '2026-11-20' });
    expect(periodRange('week', '2026-11-21')).toEqual({ from: '2026-11-16', to: '2026-11-23', prevFrom: '2026-11-09' }); // samedi → lundi 16
    expect(periodRange('month', '2026-01-15')).toEqual({ from: '2026-01-01', to: '2026-02-01', prevFrom: '2025-12-01' });
    expect(periodRange('month', '2026-12-31')).toEqual({ from: '2026-12-01', to: '2027-01-01', prevFrom: '2026-11-01' });
    expect(periodRange('year', '2026-06-01')).toEqual({ from: '2026-01-01', to: '2027-01-01', prevFrom: '2025-01-01' });
  });
});
