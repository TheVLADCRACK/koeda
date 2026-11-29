import { env } from './env';

export type CodePurpose = 'email-verification' | 'forget-password' | 'sign-in' | 'change-email';

/**
 * Envoie un code à 6 chiffres par e-mail. Jamais par SMS.
 * shortcut: en local le code est écrit dans le terminal du serveur ; SendPulse est branché dès que le porteur fournit les clés.
 */
export async function sendCodeEmail(to: string, code: string, purpose: CodePurpose): Promise<void> {
  if (env().NODE_ENV === 'production') {
    throw new Error("Aucun service d'e-mail configuré : impossible d'envoyer le code");
  }
  console.info(`[e-mail local] ${purpose} → ${to} : ${code}`);
}

/** Invitation d'un employé. shortcut: même limite que sendCodeEmail (terminal en local, SendPulse à brancher). */
export async function sendInviteEmail(to: string, agencyName: string, url: string): Promise<void> {
  if (env().NODE_ENV === 'production') {
    throw new Error("Aucun service d'e-mail configuré : impossible d'envoyer l'invitation");
  }
  console.info(`[e-mail local] invitation ${agencyName} → ${to} : ${url}`);
}
