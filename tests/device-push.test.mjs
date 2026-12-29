import assert from 'node:assert/strict';
import test from 'node:test';
import { PUSH_PUBLIC_KEY } from '../lib/push-key.ts';
import { keyBytes, reconcileDevicePush } from '../lib/device-push.ts';

function mockEnvironment({ permission = 'granted', initialFlag = false, initialSubscription = null } = {}) {
  const cacheMap = new Map();
  if (initialFlag) cacheMap.set('/.ritmo-push-enabled', new Response('enabled'));
  const cache = {
    match: async (key) => cacheMap.get(key),
    put: async (key, value) => cacheMap.set(key, value),
    delete: async (key) => cacheMap.delete(key),
  };

  let currentSub = initialSubscription;
  let subscribeCalls = 0;
  let unsubscribeCalls = 0;

  const makeSub = (endpoint, appKeyBytes) => ({
    endpoint,
    options: { applicationServerKey: appKeyBytes.buffer },
    toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }),
    unsubscribe: async () => {
      unsubscribeCalls++;
      currentSub = null;
      return true;
    },
  });

  if (initialSubscription) {
    currentSub = makeSub(initialSubscription.endpoint, initialSubscription.key);
  }

  const registration = {
    active: {},
    pushManager: {
      getSubscription: async () => currentSub,
      subscribe: async ({ applicationServerKey }) => {
        subscribeCalls++;
        currentSub = makeSub(`https://fcm.googleapis.com/fcm/send/sub-${subscribeCalls}`, applicationServerKey);
        return currentSub;
      },
    },
  };

  const rows = new Map();
  const store = {
    hasSubscription: async (owner, endpoint) => rows.has(`${owner}:${endpoint}`),
    upsertSubscription: async (owner, endpoint, p256dh, authKey) => {
      rows.set(`${owner}:${endpoint}`, { p256dh, authKey });
    },
    deleteSubscription: async (owner, endpoint) => {
      rows.delete(`${owner}:${endpoint}`);
    },
  };

  const globals = {
    window: { Notification: {}, PushManager: {}, caches: {} },
    Notification: { permission },
    caches: { open: async () => cache },
  };
  const previous = {};
  for (const [k, v] of Object.entries(globals)) {
    previous[k] = globalThis[k];
    globalThis[k] = v;
  }

  return {
    registration,
    store,
    rows,
    cacheMap,
    getStats: () => ({ subscribeCalls, unsubscribeCalls }),
    restore: () => {
      for (const [k, v] of Object.entries(previous)) {
        if (v === undefined) delete globalThis[k];
        else globalThis[k] = v;
      }
    },
  };
}

test('reconcileDevicePush retorna false quando não há flag local nem inscrição ativa', async () => {
  const env = mockEnvironment({ initialFlag: false, initialSubscription: null });
  try {
    const armed = await reconcileDevicePush(env.registration, 'u1', env.store);
    assert.equal(armed, false);
    assert.equal(env.getStats().subscribeCalls, 0);
  } finally {
    env.restore();
  }
});

test('reconcileDevicePush reconstrói linha expirada no servidor quando o usuário optou por avisos', async () => {
  const env = mockEnvironment({
    initialFlag: true,
    initialSubscription: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/live-1',
      key: keyBytes(PUSH_PUBLIC_KEY),
    },
  });
  try {
    const armed = await reconcileDevicePush(env.registration, 'u1', env.store);
    assert.equal(armed, true);
    assert.equal(env.rows.has('u1:https://fcm.googleapis.com/fcm/send/live-1'), true);
  } finally {
    env.restore();
  }
});

test('reconcileDevicePush não inscreve outra conta silenciosamente sem flag nem linha própria', async () => {
  const oldKey = new Uint8Array(65).fill(9);
  const env = mockEnvironment({
    initialFlag: false,
    initialSubscription: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/other-account',
      key: oldKey,
    },
  });
  try {
    const armed = await reconcileDevicePush(env.registration, 'u2', env.store);
    assert.equal(armed, false);
    assert.equal(env.rows.size, 0);
    // Must not unsubscribe/replace another account's browser subscription.
    assert.equal(env.getStats().unsubscribeCalls, 0);
    assert.equal(env.getStats().subscribeCalls, 0);
  } finally {
    env.restore();
  }
});

test('reconcileDevicePush restaura flag local despejada quando o servidor confirma opt-in e troca chave VAPID antiga', async () => {
  const oldKey = new Uint8Array(65).fill(7);
  const env = mockEnvironment({
    initialFlag: false,
    initialSubscription: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/old-key',
      key: oldKey,
    },
  });
  env.rows.set('u1:https://fcm.googleapis.com/fcm/send/old-key', { p256dh: 'old', authKey: 'old' });
  try {
    const armed = await reconcileDevicePush(env.registration, 'u1', env.store);
    assert.equal(armed, true);
    assert.equal(env.cacheMap.has('/.ritmo-push-enabled'), true);
    assert.equal(env.getStats().unsubscribeCalls, 1);
    assert.equal(env.getStats().subscribeCalls, 1);
    assert.equal(env.rows.has('u1:https://fcm.googleapis.com/fcm/send/sub-1'), true);
  } finally {
    env.restore();
  }
});
