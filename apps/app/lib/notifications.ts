'use client';

export type NotificationState = 'granted' | 'default' | 'denied' | 'ios-install' | 'unsupported';

/** État des notifications du navigateur (CDC § 7.8). Sur iPhone, il faut d'abord ajouter l'app à l'écran d'accueil. */
export function notificationState(): NotificationState {
  if (typeof window === 'undefined') return 'unsupported';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  if (!('Notification' in window)) return ios && !standalone ? 'ios-install' : 'unsupported';
  return Notification.permission;
}

export async function askNotificationPermission(): Promise<NotificationState> {
  if (!('Notification' in window)) return notificationState();
  return Notification.requestPermission();
}

const DISMISS_KEY = 'koeda.notifBannerDismissed';
const dismissListeners = new Set<() => void>();

/** Bandeau de notifications fermé par la croix (décision du porteur du 23/11 : refuser ou fermer masque le bandeau). */
export function isBannerDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissBanner() {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch (error) {
    console.warn('localStorage indisponible', error);
  }
  dismissListeners.forEach((fn) => fn());
}

export function subscribeDismiss(fn: () => void) {
  dismissListeners.add(fn);
  return () => dismissListeners.delete(fn);
}

const SOUND_KEY = 'koeda.sound';

/** Préférence locale à ce navigateur : son des nouvelles commandes (utilisé à partir du lot 2). */
export function getSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch (error) {
    console.warn('localStorage indisponible', error);
    return true;
  }
}

export function setSoundPref(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch (error) {
    console.warn('localStorage indisponible', error);
  }
}

const b64 = (s: string) => {
  const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
};

/**
 * Web Push (CDC § 8.11.1) : enregistre le service worker et abonne ce navigateur, une fois la permission accordée.
 * Rejouable sans effet : le serveur remplace l'abonnement du même navigateur.
 */
export async function subscribePush(vapidPublicKey: string | null) {
  if (!vapidPublicKey || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapidPublicKey) }));
    const res = await fetch('/api/notifications/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
    return res.ok;
  } catch (error) {
    console.warn('Abonnement push impossible', error);
    return false;
  }
}

export async function unsubscribePush() {
  const reg = await navigator.serviceWorker?.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch('/api/notifications/push/subscription', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  await sub.unsubscribe();
}
