import { describe, expect, it } from 'vitest';
import { matchPlace, normalizePlace } from './places.ts';

const known = ['Biyem-Assi', 'Bonamoussadi', 'Jouvence', 'Mendong', 'Akwa', 'Akwa Nord'].map((place) => ({
  place,
  normalized: normalizePlace(place),
}));
const find = (q: string) => matchPlace(q, known)?.place ?? null;

describe('matchPlace', () => {
  it('reconnaît les variantes de casse, d\'espace et d\'accent', () => {
    expect(find('biyem assi')).toBe('Biyem-Assi');
    expect(find('BIYEMASSI')).toBe('Biyem-Assi');
    expect(find('jouvence')).toBe('Jouvence');
  });

  it('reconnaît un début de nom sans ambiguïté', () => {
    expect(find('biyem')).toBe('Biyem-Assi');
    expect(find('bonamou')).toBe('Bonamoussadi');
  });

  it('tolère une faute de frappe', () => {
    expect(find('Bonamousadi')).toBe('Bonamoussadi');
    expect(find('Mendog')).toBe('Mendong');
  });

  it('ne devine pas quand c\'est ambigu ou trop éloigné', () => {
    expect(find('akw')).toBeNull(); // trop court
    expect(find('Cité SIC')).toBeNull();
    expect(find('Akwa')).toBe('Akwa'); // exact avant « Akwa Nord »
  });
});
