// Service worker du back-office : affiche les notifications Web Push et ouvre la bonne page au clic.
// Volontairement sans gestion du réseau ni cache : aucune donnée privée n'est conservée sur l'appareil.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Koeda', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Koeda', { body: data.body || '', icon: '/icon.svg', badge: '/icon.svg', tag: data.tag, data: { url: data.url || '/' } }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return; // jamais vers un autre site
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === url.origin);
      return open ? open.focus().then((c) => c.navigate(url.href)) : self.clients.openWindow(url.href);
    }),
  );
});
