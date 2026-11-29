import { createHash, randomBytes } from 'node:crypto';

/** Jeton d'invitation : 32 octets aléatoires ; seule son empreinte SHA-256 est enregistrée. */
export function newInviteToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashInviteToken(token) };
}

export const hashInviteToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const INVITE_DAYS = 7;
