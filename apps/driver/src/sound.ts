// Sonnerie des commandes (D-02, D-04) : trois notes générées par le navigateur, aucun fichier son ; vibration si activée.
let ctx: AudioContext | undefined;
export function chime(vibrate: boolean) {
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    [880, 1175, 1568].forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.16 + 0.3);
      o.connect(g).connect(ctx!.destination);
      o.start(t0 + i * 0.16);
      o.stop(t0 + i * 0.16 + 0.32);
    });
  } catch (error) {
    console.warn('Son indisponible', error);
  }
  if (vibrate) navigator.vibrate?.([200, 100, 200, 100, 400]);
}
