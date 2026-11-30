'use server';

import { eq } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { clearPending, currentAdmin, PENDING_COOKIE } from '@/lib/admin';
import { readToken, signToken } from '@/lib/crypto';
import { db, schema } from '@/lib/db';
import { adminEmails } from '@/lib/env';
import { passwordProblem } from '@/lib/password';
import { allow, clear, failures } from '@/lib/rate-limit';
import { clientIp, deviceOf, ipPrefix } from '@/lib/request';
import { verifyTurnstile } from '@/lib/turnstile';

export type AuthState = { error?: string; info?: string; needCaptcha?: boolean; step?: 'code' };
const GENERIC = 'Adresse e-mail ou mot de passe incorrect.';
const secure = process.env.NODE_ENV === 'production';

async function ctx() {
  const ip = await clientIp();
  const ua = (await headers()).get('user-agent') ?? '';
  const d = deviceOf(ua);
  return { ip, ipp: ipPrefix(ip), device: `${d.browser} · ${d.os}` };
}
const log = (email: string, step: string, ok: boolean, c: { ipp: string; device: string }) =>
  db.insert(schema.adminLoginLog).values({ email, step, ok, ipPrefix: c.ipp, device: c.device }).catch((e) => console.error('[admin] journal impossible', e.message));

/** Étape 1 : e-mail + mot de passe (vérifié par Neon Auth), puis envoi du code à 6 chiffres par Neon. */
export async function passwordStep(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const password = String(form.get('password') ?? '').slice(0, 200);
  const c = await ctx();
  if (!(await allow(`login-ip:${c.ip}`, 20, 900))) return { error: 'Trop de tentatives. Réessayez dans 15 minutes.' };
  const failed = await failures(`login-fail:${email}`);
  if (failed >= 5) return { error: 'Trop de tentatives. Réessayez dans 15 minutes.', needCaptcha: true };
  if (failed >= 3 && !(await verifyTurnstile(String(form.get('cf-turnstile-response') ?? ''), c.ip))) {
    return { error: 'Confirmez que vous n’êtes pas un robot.', needCaptcha: true };
  }
  const fail = async (): Promise<AuthState> => {
    await allow(`login-fail:${email}`, 5, 900);
    await log(email, 'password', false, c);
    return { error: GENERIC, needCaptcha: failed + 1 >= 3 };
  };
  if (!email || !password || !adminEmails().has(email)) return fail(); // même message que l'adresse existe ou non
  const { error } = await auth().signIn.email({ email, password });
  if (error) return fail();
  await clear(`login-fail:${email}`);
  await log(email, 'password', true, c);
  const sent = await auth().emailOtp.sendVerificationOtp({ email, type: 'email-verification' });
  if (sent.error) {
    console.error('[admin] code non envoyé', sent.error.message);
    return { error: "Le code n'a pas pu être envoyé. Réessayez dans un instant." };
  }
  (await cookies()).set(PENDING_COOKIE, signToken({ email, sentAt: Date.now() }, 600), { httpOnly: true, secure, sameSite: 'lax', path: '/blog/admin', maxAge: 600 });
  redirect('/blog/admin/code');
}

/** Étape 2 : code à 6 chiffres (10 min, usage unique, 5 essais). La session devient « admin » seulement ici. */
export async function codeStep(_: AuthState, form: FormData): Promise<AuthState> {
  const pending = readToken<{ email: string }>((await cookies()).get(PENDING_COOKIE)?.value);
  if (!pending) redirect('/blog/admin/connexion');
  const otp = String(form.get('code') ?? '').replace(/\D/g, '');
  const c = await ctx();
  if (!(await allow(`otp:${pending.email}`, 5, 600))) return { error: 'Trop d’essais. Reconnectez-vous pour recevoir un nouveau code.' };
  const { data } = await auth().getSession();
  if (!data?.session || data.user.email.toLowerCase() !== pending.email || !adminEmails().has(pending.email)) redirect('/blog/admin/connexion');
  if (otp.length !== 6) return { error: 'Saisissez les 6 chiffres reçus par e-mail.' };
  const { error } = await auth().emailOtp.verifyEmail({ email: pending.email, otp });
  if (error) {
    await log(pending.email, 'code', false, c);
    return { error: 'Code incorrect ou expiré.' };
  }
  const exclude = form.get('nostats') === 'on';
  await db.insert(schema.adminMfaSessions).values({ sessionId: data.session.id, email: pending.email, device: c.device, ipPrefix: c.ipp, excludeFromStats: exclude }).onConflictDoNothing();
  await clear(`otp:${pending.email}`);
  await clearPending();
  if (exclude) (await cookies()).set('koeda_nostats', '1', { httpOnly: false, secure, sameSite: 'lax', path: '/', maxAge: 365 * 86400 });
  await log(pending.email, 'code', true, c);
  redirect('/blog/admin');
}

export async function resendCode(): Promise<AuthState> {
  const pending = readToken<{ email: string }>((await cookies()).get(PENDING_COOKIE)?.value);
  if (!pending) redirect('/blog/admin/connexion');
  if (!(await allow(`otp-resend:${pending.email}`, 1, 60))) return { error: 'Patientez une minute avant de redemander un code.' };
  const sent = await auth().emailOtp.sendVerificationOtp({ email: pending.email, type: 'email-verification' });
  return sent.error ? { error: "Le code n'a pas pu être envoyé." } : { info: 'Nouveau code envoyé.' };
}

/** Mot de passe oublié : code par e-mail, seulement pour une adresse de la liste (réponse identique sinon). */
export async function forgotStart(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const c = await ctx();
  if (!(await allow(`forgot-ip:${c.ip}`, 5, 900))) return { error: 'Trop de demandes. Réessayez plus tard.' };
  if (adminEmails().has(email) && (await allow(`forgot:${email}`, 3, 900))) {
    const r = await auth().emailOtp.sendVerificationOtp({ email, type: 'forget-password' });
    if (r.error) console.error('[admin] code de réinitialisation non envoyé', r.error.message);
    await log(email, 'reset-request', !r.error, c);
  }
  return { step: 'code', info: 'Si cette adresse est autorisée, un code vient de lui être envoyé.' };
}

export async function forgotFinish(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const otp = String(form.get('code') ?? '').replace(/\D/g, '');
  const password = String(form.get('password') ?? '');
  const c = await ctx();
  const problem = passwordProblem(password, email);
  if (problem) return { step: 'code', error: problem };
  if (!adminEmails().has(email) || !(await allow(`reset:${email}`, 5, 900))) return { step: 'code', error: 'Code incorrect ou expiré.' };
  const { error } = await auth().emailOtp.resetPassword({ email, otp, password });
  await log(email, 'reset', !error, c);
  if (error) return { step: 'code', error: 'Code incorrect ou expiré.' };
  redirect('/blog/admin/connexion?reinitialise=1');
}

export async function logout() {
  const a = await currentAdmin();
  if (a) await db.delete(schema.adminMfaSessions).where(eq(schema.adminMfaSessions.sessionId, a.sessionId));
  await auth().signOut();
  redirect('/blog/admin/connexion');
}
