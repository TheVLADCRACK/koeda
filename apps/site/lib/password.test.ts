import { describe, expect, it } from 'vitest';
import { passwordProblem } from './password';

describe('passwordProblem', () => {
  it('refuse les mots de passe courts, courants ou liés à l’e-mail', () => {
    expect(passwordProblem('court', 'a@b.cm')).toMatch(/12/);
    expect(passwordProblem('motdepasse123', 'a@b.cm')).toMatch(/courant/);
    expect(passwordProblem('aaaaaaaaaaaaaa', 'a@b.cm')).toMatch(/simple/);
    expect(passwordProblem('jeanpaul-2026!x', 'jeanpaul@nerix.site')).toMatch(/e-mail/);
  });
  it('accepte un mot de passe solide', () => {
    expect(passwordProblem('Ciel-Mangue-49-Taxi', 'redac@nerix.site')).toBeNull();
  });
});
