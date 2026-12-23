import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://ritmo.example.test';

function worker(html) {
  const handlers = new Map();
  const contents = new Map();
  const notifications = [];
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
      registration: { showNotification: async (title, options) => notifications.push({ title, options }) },
    },
  });
  function dispatch(type, fields = {}) {
    let task;
    const wait = promise => { task = promise; };
    handlers.get(type)({ waitUntil: wait, respondWith: wait, ...fields });
    return task;
  }
  return { dispatch, cache, disconnect: () => { online = false; }, notifications };
}

test('PWA reabre o painel offline quando o shell legítimo foi carregado', async () => {
  const shell = '<body data-ritmo-shell="true">Ritmo</body>';
  const app = worker(shell);
  await app.dispatch('install');
  app.disconnect();
  const response = await app.dispatch('fetch', { request: { method: 'GET', url: origin + '/', mode: 'navigate' } });
  assert.equal(await response.text(), shell);
  assert.equal(app.dispatch('fetch', { request: { method: 'GET', url: origin + '/?code=fixture', mode: 'navigate' } }), undefined);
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
