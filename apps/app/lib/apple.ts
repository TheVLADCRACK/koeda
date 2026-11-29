import { createPrivateKey, sign } from 'node:crypto';

/**
 * Secret client Apple : JWT ES256 signé avec la clé .p8 (Apple refuse plus de 6 mois de validité).
 * Signé avec node:crypto pour éviter une dépendance.
 */
export function appleClientSecret(o: { clientId: string; teamId: string; keyId: string; privateKey: string }) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const input = `${b64({ alg: 'ES256', kid: o.keyId })}.${b64({
    iss: o.teamId,
    iat: now,
    exp: now + 180 * 24 * 3600,
    aud: 'https://appleid.apple.com',
    sub: o.clientId,
  })}`;
  const key = createPrivateKey(o.privateKey.replace(/\\n/g, '\n'));
  const signature = sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' });
  return `${input}.${signature.toString('base64url')}`;
}
