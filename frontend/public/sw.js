const CACHE = 'vault-pwa-v2';
const STATIC = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-180.png',
  '/icons/icon-167.png',
  '/icons/icon-152.png',
  '/icons/icon-120.png',
  '/icons/favicon-32.png',
  '/icons/screenshot.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(STATIC)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'));
    })
  );
});

self.addEventListener('push', event => {
  const data = event.data?.json() || { title: 'Vault', body: 'You have a finance update.' };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'vault-notification',
      renotify: true,
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientsList => {
      const url = event.notification.data?.url || '/';
      if (clientsList.length > 0) {
        clientsList[0].focus();
        clientsList[0].navigate(url);
        return;
      }
      clients.openWindow(url);
    })
  );
});

self.addEventListener('periodicsync', event => {
  if (event.tag === 'monthly-review') {
    event.waitUntil(
      self.registration.showNotification('💰 Monthly Finance Review', {
        body: "Time to check your Vault — how's the budget looking?",
        icon: '/icons/icon-192.png',
        tag: 'monthly-review',
      })
    );
  }
});
