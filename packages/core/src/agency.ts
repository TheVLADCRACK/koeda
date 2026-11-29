/**
 * Préfixe des numéros de commande proposé à partir du nom de l'agence (modifiable ensuite) :
 * premier mot, lettres et chiffres seulement, 4 caractères au plus, en majuscules. « MTJ Livraison » → MTJ.
 */
export function orderPrefix(agencyName: string): string {
  const words = agencyName
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  return (words[0] ?? 'KOE').slice(0, 4);
}

export const AGENCY_NAME_MAX = 80;
export const CITY_NAME_MAX = 80;
