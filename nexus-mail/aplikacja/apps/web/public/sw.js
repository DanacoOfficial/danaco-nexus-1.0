/* Service worker of the webmail: shows a notification when the mail server pushes a change while no
   webmail tab is open (JMAP PushSubscription, RFC 8620 §7.2). The push carries only state changes,
   never message content, so the notification is generic and opening it loads the mailbox. */

self.addEventListener('push', (event) => {
  const change = event.data ? event.data.json() : null;
  if (change && change['@type'] === 'PushVerification') {
    event.waitUntil(
      self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage({ type: 'nexus-push-verification', change });
      }),
    );
    return;
  }
  const types =
    change && change.changed ? Object.values(change.changed).flatMap((states) => Object.keys(states)) : [];
  const calendar = types.includes('CalendarEvent');
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      if (clients.some((client) => client.focused)) return undefined;
      return self.registration.showNotification('Nexus Mail', {
        body: calendar ? 'Masz zmiany w kalendarzu.' : 'Masz nową pocztę.',
        tag: calendar ? 'nexus-calendar' : 'nexus-mail',
        icon: '/icon-192.png',
      });
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      const open = clients.find((client) => 'focus' in client);
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});
