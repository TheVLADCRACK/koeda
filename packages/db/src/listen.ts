import pg from 'pg';

/**
 * Écoute un canal `LISTEN/NOTIFY` sur une connexion dédiée, avec reconnexion (1 s, puis jusqu'à 30 s).
 * Les notifications partent au COMMIT : un écran n'est jamais prévenu d'un changement annulé.
 */
export function listen(connectionString: string, channel: string, onMessage: (payload: string) => void) {
  if (!/^[a-z_]+$/.test(channel)) throw new Error('Canal invalide');
  let delay = 1000;
  let stopped = false;
  let client: pg.Client | undefined;

  const connect = async () => {
    client = new pg.Client({ connectionString });
    client.on('notification', (n) => n.payload && onMessage(n.payload));
    client.on('error', (error) => {
      console.error('Écoute temps réel interrompue', error.message);
      retry();
    });
    try {
      await client.connect();
      await client.query(`LISTEN ${channel}`);
      delay = 1000;
    } catch (error) {
      console.error('Connexion temps réel impossible', (error as Error).message);
      retry();
    }
  };
  const retry = () => {
    if (stopped) return;
    const c = client;
    client = undefined;
    c?.removeAllListeners();
    void c?.end().catch(() => undefined); // connexion déjà perdue : rien à fermer
    setTimeout(() => void connect(), delay);
    delay = Math.min(delay * 2, 30_000);
  };

  void connect();
  return () => {
    stopped = true;
    void client?.end();
  };
}
