'use client';

// Sons du back-office, sans fichier : quelques notes générées. Le navigateur peut les bloquer tant que la page n'a pas été touchée.
// Toujours actifs (pas de réglage pour les couper, décision du porteur du 23/11).
let ctx: AudioContext | undefined;

/** À appeler sur un geste de l'utilisateur : autorise ensuite les sons. */
export async function unlockSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') await ctx.resume();
    return ctx.state === 'running';
  } catch (error) {
    console.warn('Sons indisponibles', error);
    return false;
  }
}

export const soundBlocked = () => !ctx || ctx.state !== 'running';

/** Joue une suite de notes (Hz) ; renvoie false si le navigateur bloque encore le son. */
export function play(notes: number[]) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') return false;
    const t0 = ctx.currentTime;
    notes.forEach((freq, i) => {
      const at = t0 + i * 0.2;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    });
    return true;
  } catch (error) {
    console.warn('Son impossible', error);
    return false;
  }
}

export const REMINDER_NOTES = [784, 1046];
export const NEW_ORDER_NOTES = [659, 880, 1319];
