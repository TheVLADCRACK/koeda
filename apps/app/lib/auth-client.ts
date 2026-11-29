'use client';
import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({ plugins: [emailOTPClient()] });

/** Erreur renvoyée par Better Auth ou par nos hooks (auth.ts), réduite à ce que l'écran affiche. */
export type AuthError = { code?: string; status: number; remaining?: number };

export function toAuthError(error: { code?: string; status: number } | null | undefined): AuthError | null {
  if (!error) return null;
  return { code: error.code, status: error.status, remaining: (error as { remaining?: number }).remaining };
}
