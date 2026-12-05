// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/public/sw.js
// Responsibility:   Implements sw.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/* Service worker of the webmail: keeps the app shell for offline start, and shows a notification
   when the mail server pushes a change while no tab is open (JMAP PushSubscription, RFC 8620 §7.2).
   The push carries no message content, so the notification is generic. */

const CACHE = 'nexus-webmail';
const OFFLINE_PAGE = '/offline.html';
const MARK_FILES = ['/icons/favicon.svg', '/icons/favicon-dark.svg'];
const SHELL = '/shell';
const NEVER_CACHED = /^\/(?:bff|api|auth)(?:\/|$)/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await cache.addAll([OFFLINE_PAGE, '/offline.css']);
        // The mark of the offline page; a missing file (brand files not synchronized) does not stop the installation.
        await Promise.all(MARK_FILES.map((file) => cache.add(file).catch(() => undefined)));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request);
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

/* The page is fetched from the network; the last good page of the app is the fallback. A page that
   came through a redirect (the sign-in) is never kept as the app page. */
async function openPage(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && new URL(request.url).pathname === '/') {
      await cache.put(SHELL, response.clone());
    }
    return response;
  } catch {
    return (await cache.match(SHELL)) ?? (await cache.match(OFFLINE_PAGE));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || NEVER_CACHED.test(url.pathname)) return;
  if (url.pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request));
  else if (request.mode === 'navigate') event.respondWith(openPage(request));
});

/* At sign-out the page of the signed-in person is dropped, so the next person finds none of it. */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'nexus-clear-cache') {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.delete(SHELL)));
  }
});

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
  if (!calendar && !types.includes('EmailDelivery')) return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clients) => {
      if (clients.some((client) => client.focused)) return undefined;
      return self.registration.showNotification('Nexus Mail', {
        body: calendar ? 'Masz zmiany w kalendarzu.' : 'Masz nową pocztę.',
        tag: calendar ? 'nexus-calendar' : 'nexus-mail',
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
