import { describe, expect, it } from 'vitest';
import { orderPrefix } from './agency.ts';

describe('orderPrefix', () => {
  it.each([
    ['MTJ Livraison', 'MTJ'],
    ['Express Bonaberi', 'EXPR'],
    ['  élan-courses ', 'ELAN'],
    ["L'Africaine", 'L'],
    ['24h Chrono', '24H'],
    ['!!!', 'KOE'],
  ])('%s → %s', (name, prefix) => expect(orderPrefix(name)).toBe(prefix));
});
