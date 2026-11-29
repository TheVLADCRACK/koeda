import type { AuthError } from '@/lib/auth-client';

type T = (key: string, values?: Record<string, number | string>) => string;

/** Traduit une erreur d'authentification en message affichable, sans détail technique. */
export function authErrorMessage(error: AuthError, t: T): { tone: 'err' | 'warn'; text: string } {
  switch (error.code) {
    case 'ACCOUNT_LOCKED':
      return { tone: 'warn', text: t('errors.locked') };
    case 'INVALID_EMAIL_OR_PASSWORD':
      return {
        tone: 'err',
        text: error.remaining ? t('errors.invalidCredentials', { remaining: error.remaining }) : t('errors.invalidCredentialsShort'),
      };
    case 'WEAK_PASSWORD':
    case 'PASSWORD_TOO_SHORT':
      return { tone: 'err', text: t('errors.weakPassword') };
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return { tone: 'err', text: t('signup.emailTaken') };
    case 'MISSING_RESPONSE':
    case 'VERIFICATION_FAILED':
      return { tone: 'err', text: t('errors.captcha') };
  }
  if (error.status === 429) return { tone: 'warn', text: t('errors.tooManyRequests') };
  if (error.status === 0) return { tone: 'err', text: t('errors.network') };
  return { tone: 'err', text: t('errors.generic') };
}
