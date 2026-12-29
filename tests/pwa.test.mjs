import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://ritmo.example.test';

function worker(html, { openWindows = [] } = {}) {
  const handlers = new Map();
  const contents = new Map();
  const notifications = [];
  const subscribed = [];
  const opened = [];
  let focused = null;
  let online = true;
  const key = request => new URL(typeof request === 'string' ? request : request.url, origin).href;
  const cache = {
    match: async request => contents.get(key(request))?.clone(),
    put: async (request, response) => contents.set(key(request), response.clone()),
    addAll: async urls => urls.forEach(url => contents.set(key(url), new Response('fallback'))),
  };
  runInNewContext(script, {
    URL, Response, Promise,
    caches: { open: async () => cache },
    fetch: async () => {
      if (!online) throw new TypeError('offline');
      return new Response(html, { headers: { 'content-type': 'text/html' } });
    },
    self: {
      location: { origin },
      addEventListener: (type, handler) => handlers.set(type, handler),
      skipWaiting: async () => {},
      clients: {
        matchAll: async () => openWindows.map(url => ({ url, focus: async () => { focused = url; } })),
        openWindow: async url => { opened.push(url); },
      },
      registration: {
        showNotification: async (title, options) => notifications.push({ title, options }),
        pushManager: { subscribe: async options => { subscribed.push(options); } },
      },
    },
  });
  function dispatch(type, fields = {}) {
    let task;
    const wait = promise => { task = promise; };
    handlers.get(type)({ waitUntil: wait, respondWith: wait, ...fields });
    return task;
  }
  return { dispatch, cache, disconnect: () => { online = false; }, notifications, subscribed, opened, getFocused: () => focused };
}

test('PWA reabre o painel offline quando o shell legítimo foi carregado', async () => {
  const shell = '<body data-ritmo-shell="true">Ritmo</body>';
  const app = worker(shell);
  await app.dispatch('install');
  app.disconnect();
  const response = await app.dispatch('fetch', { request: { method: 'GET', url: origin + '/', mode: 'navigate' } });
  assert.equal(await response.text(), shell);
  const tabResponse = await app.dispatch('fetch', {
    request: { method: 'GET', url: origin + '/?aba=habitos', mode: 'navigate' },
  });
  assert.equal(await tabResponse.text(), shell);
  assert.equal(app.dispatch('fetch', { request: { method: 'GET', url: origin + '/?code=fixture', mode: 'navigate' } }), undefined);
  assert.equal(
    app.dispatch('fetch', { request: { method: 'GET', url: origin + '/?aba=habitos&code=fixture', mode: 'navigate' } }),
    undefined,
  );
});

test('PWA não guarda a tela de acesso privado como se fosse o app', async () => {
  const app = worker('<body>Entre para acessar</body>');
  await app.dispatch('install');
  app.disconnect();
  const response = await app.dispatch('fetch', { request: { method: 'GET', url: origin + '/', mode: 'navigate' } });
  assert.equal(await response.text(), 'fallback');
});

test('push sempre exibe a notificação genérica, sem depender de cache local', async () => {
  // Consent lives server-side: disabling or logging out deletes the
  // subscription, so a push that arrives was asked for. Gating on Cache
  // Storage silently swallowed reminders after cache eviction.
  const app = worker('');
  const event = { data: { json: () => ({ tag: 'ritmo-fixture', body: 'informação pessoal' }) } };
  await app.dispatch('push', event);
  assert.equal(app.notifications.length, 1);
  assert.equal(app.notifications[0].options.tag, 'ritmo-fixture');
  assert.equal(app.notifications[0].options.body, 'Abra o Ritmo para registrar seu progresso.');
});

test('pushsubscriptionchange refaz a inscrição com a mesma chave do servidor', async () => {
  const app = worker('');
  const key = new Uint8Array([1, 2, 3]);
  await app.dispatch('pushsubscriptionchange', {
    oldSubscription: { options: { applicationServerKey: key } },
  });
  assert.equal(app.subscribed.length, 1);
  assert.equal(app.subscribed[0].userVisibleOnly, true);
  assert.equal(app.subscribed[0].applicationServerKey, key);
});

test('notificationclick foca aba já aberta do app ou abre /?aba=habitos', async () => {
  const closed = [];
  const withWindow = worker('', { openWindows: [origin + '/?aba=relatorios'] });
  await withWindow.dispatch('notificationclick', { notification: { close: () => closed.push(1) } });
  assert.equal(withWindow.getFocused(), origin + '/?aba=relatorios');
  assert.deepEqual(withWindow.opened, []);

  const withoutWindow = worker('', { openWindows: ['https://outro.example/'] });
  await withoutWindow.dispatch('notificationclick', { notification: { close: () => closed.push(2) } });
  assert.equal(withoutWindow.getFocused(), null);
  assert.deepEqual(withoutWindow.opened, ['/?aba=habitos']);
  assert.equal(closed.length, 2);
});
