'use client';
// L'adresse à vérifier passe d'un écran à l'autre sans apparaître dans l'URL (historique, journaux).
const KEY = 'koeda.pendingEmail';

export function setPendingEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, email);
  } catch (error) {
    console.warn('sessionStorage indisponible', error);
  }
}

export function getPendingEmail(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch (error) {
    console.warn('sessionStorage indisponible', error);
    return null;
  }
}
