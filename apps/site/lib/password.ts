// Règles du mot de passe de l'admin : 12 caractères minimum, refus des mots de passe connus et triviaux.
// shortcut: liste locale des mots de passe les plus courants (aucun service externe) ; brancher HIBP k-anonymat si besoin.
const COMMON = new Set([
  '123456789012', 'motdepasse12', 'motdepasse123', 'password1234', 'password12345', 'azertyuiop12', 'qwertyuiop12',
  '000000000000', '111111111111', '123123123123', 'administrateur', 'admin1234567', 'koeda1234567', 'koedakoeda12',
  'iloveyou1234', 'bienvenue123', 'bienvenue1234', 'cameroun2026', 'cameroun1234', 'douala123456', 'yaounde12345',
  'abidjan12345', 'senegal12345', 'jesuslove123', 'dieuestamour', 'soleil123456', 'azerty123456', 'qwerty123456',
]);

export function passwordProblem(password: string, email: string): string | null {
  if (password.length < 12) return 'Au moins 12 caractères.';
  if (password.length > 128) return '128 caractères au maximum.';
  const low = password.toLowerCase();
  if (COMMON.has(low)) return 'Ce mot de passe est trop courant.';
  if (/^(.)\1+$/.test(password)) return 'Ce mot de passe est trop simple.';
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 4 && low.includes(local)) return 'Le mot de passe ne doit pas contenir votre adresse e-mail.';
  if (new Set(password).size < 6) return 'Utilisez plus de caractères différents.';
  return null;
}
