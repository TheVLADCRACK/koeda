export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Robustesse de 0 à 4 (barres de l'indicateur). Acceptable à partir de 2 : 8 caractères et un chiffre. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (password.length < PASSWORD_MIN_LENGTH) return password.length === 0 ? 0 : 1;
  if (!/\d/.test(password)) return 1;
  let score = 2;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score++;
  return Math.min(score, 4) as 2 | 3 | 4;
}

export function isPasswordAcceptable(password: string): boolean {
  return password.length <= PASSWORD_MAX_LENGTH && passwordStrength(password) >= 2;
}
