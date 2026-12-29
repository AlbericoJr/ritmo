const CACHE = 'ritmo-shell-v7';
const ROOT = '/';
const PRECACHE = ['/offline.html', '/manifest.webmanifest', '/favicon.svg', '/ritmo-192.png', '/ritmo-512.png', '/fonts/ritmo-report-regular.ttf', '/fonts/ritmo-report-bold.ttf'];
const assets = /\.(?:js|mjs|css|woff2|png|svg|webmanifest)$/;
const safeAsset = url => url.origin === self.location.origin && (
  PRECACHE.includes(url.pathname) || url.pathname.startsWith('/fonts/') ||
  ((url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/assets/')) && assets.test(url.pathname))
);
// Intercept bare root and tab deep links (?aba=...) so notification clicks and
// reloads on other tabs work offline, while leaving auth callbacks (?code=...) untouched.
const isAppNavigation = url => url.pathname === ROOT && (
  !url.search || [...url.searchParams.keys()].every(key => key === 'aba')
);

async function cacheShell(response, cache) {
  if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) return;
  const html = await response.clone().text();
  if (html.includes('data-ritmo-shell="true"')) await cache.put(ROOT, response).catch(() => {});
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE);
    const response = await fetch(ROOT, { credentials: 'same-origin', cache: 'reload' });
    await cacheShell(response, cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('ritmo-shell-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Cache only the generic shell, never auth callbacks, user requests, or API responses.
  if (request.mode === 'navigate' && isAppNavigation(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.status >= 500) return (await cache.match(ROOT)) ?? response;
        await cacheShell(response.clone(), cache);
        return response;
      } catch {
        return (await cache.match(ROOT)) ?? (await cache.match('/offline.html')) ?? Response.error();
      }
    })());
  } else if (safeAsset(url) && request.mode !== 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && !response.redirected && !response.headers.get('content-type')?.includes('text/html')) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
  }
});

self.addEventListener('message', event => {
  if (event.data?.type === 'WARM_APP' && Array.isArray(event.data.urls)) {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const urls = event.data.urls.slice(0, 120).map(url => new URL(url, self.location.origin)).filter(safeAsset);
      await Promise.allSettled(urls.map(async url => {
        const response = await fetch(url.href);
        if (response.ok && !response.redirected && !response.headers.get('content-type')?.includes('text/html')) {
          await cache.put(url.href, response);
        }
      }));
    })());
  }

});

// Consent is enforced where it belongs: the server only sends to
// subscriptions the user enabled, and disabling or logging out deletes the
// subscription server-side and unsubscribes locally. Gating here on a Cache
// Storage flag silently swallowed real reminders whenever the browser
// evicted that cache — and a userVisibleOnly push that shows nothing can
// get the permission revoked by Chrome. Always show the notification.
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let tag = 'ritmo-lembrete';
    try {
      const payload = event.data?.json();
      if (typeof payload?.tag === 'string' && /^[a-z0-9-]{1,90}$/i.test(payload.tag)) tag = payload.tag;
    } catch { /* Keep a generic notification for an invalid payload. */ }
    await self.registration.showNotification('Ritmo • lembrete', {
      body: 'Abra o Ritmo para registrar seu progresso.',
      icon: '/ritmo-192.png',
      badge: '/ritmo-192.png',
      tag,
    });
  })());
});

// Browsers rotate push subscriptions; without this the server keeps sending
// to a dead endpoint, deletes the row on 410 and reminders stop silently.
// Resubscribe with the same key right away — the app reconciles the new
// endpoint into the database on its next open.
self.addEventListener('pushsubscriptionchange', event => {
  const options = event.oldSubscription?.options;
  if (!options?.applicationServerKey) return;
  event.waitUntil(
    self.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: options.applicationServerKey,
    }).catch(() => {}),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (app) await app.focus();
    else await self.clients.openWindow('/?aba=habitos');
  })());
});
