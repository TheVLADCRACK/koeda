import { describe, expect, it } from 'vitest';
import { isPasswordAcceptable, passwordStrength } from './password.ts';

describe('passwordStrength', () => {
  it.each([
    ['', 0],
    ['abc', 1],
    ['abcdefgh', 1],
    ['abcdefg1', 2],
    ['Abcdefg1', 3],
    ['Abcdefg1!', 4],
    ['abcdefghijklm1', 3],
  ])('%s → %i', (pw, score) => expect(passwordStrength(pw)).toBe(score));

  it('refuse les mots de passe trop faibles ou trop longs', () => {
    expect(isPasswordAcceptable('abcdefgh')).toBe(false);
    expect(isPasswordAcceptable('abcdefg1')).toBe(true);
    expect(isPasswordAcceptable(`a1${'x'.repeat(127)}`)).toBe(false);
  });
});
