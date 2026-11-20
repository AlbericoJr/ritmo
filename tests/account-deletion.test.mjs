import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountHandler, accountOrigins, SITE_ORIGIN } from '../supabase/functions/ritmo-account/handler.ts';

const now = 1_800_000_000;
const entry = (method, age = 0) => ({ method, timestamp: now - age });
function request({ origin = SITE_ORIGIN, token = 'verified', confirmation = 'EXCLUIR', method = 'POST' } = {}) {
  return new Request('https://example.test/ritmo-account', {
    method,
    headers: { origin, ...(token && { Authorization: `Bearer ${token}` }) },
    body: method === 'POST' ? JSON.stringify({ confirmation, userId: 'another-person' }) : undefined,
  });
}
function fixture({ currentLevel = 'aal1', nextLevel = currentLevel, methods = [entry('password')], origins } = {}) {
  const deleted = [];
  const handle = accountHandler(async token => token === 'verified' ? {
    id: 'verified-person',
    assurance: { currentLevel, nextLevel, currentAuthenticationMethods: methods },
  } : null, async id => { deleted.push(id); }, () => now, origins);
  return { handle, deleted };
}

test('only the authenticated user is deleted regardless of request body identifiers', async () => {
  const { handle, deleted } = fixture();
  const response = await handle(request());
  assert.equal(response.status, 200);
  assert.deepEqual(deleted, ['verified-person']);
});

test('denies an invalid or absent bearer, mismatched confirmation, foreign origin and wrong method', async () => {
  const { handle, deleted } = fixture();
  for (const [input, status] of [
    [{ token: '' }, 401], [{ token: 'invalid' }, 401], [{ confirmation: 'delete' }, 400],
    [{ origin: 'https://example.test' }, 403], [{ method: 'GET' }, 405], [{ method: 'OPTIONS' }, 204],
  ]) assert.equal((await handle(request(input))).status, status);
  assert.deepEqual(deleted, []);
});

test('a fresh token without recent proof of primary sign-in cannot delete', async () => {
  for (const methods of [[entry('password', 901)], ['password'], [entry('token_refresh')], [entry('password', -60)]]) {
    const { handle, deleted } = fixture({ methods });
    assert.equal((await (await handle(request())).json()).code, 'recent_login_required');
    assert.deepEqual(deleted, []);
  }
});

test('enrolled accounts require AAL2 and recent second factor verification', async () => {
  const firstFactor = entry('oauth');
  const challenge = fixture({ nextLevel: 'aal2', methods: [firstFactor] });
  assert.equal((await (await challenge.handle(request())).json()).code, 'mfa_required');
  assert.deepEqual(challenge.deleted, []);

  const stale = fixture({ currentLevel: 'aal2', methods: [firstFactor, entry('mfa/totp', 901)] });
  assert.equal((await (await stale.handle(request())).json()).code, 'recent_login_required');
  assert.deepEqual(stale.deleted, []);

  const fresh = fixture({ currentLevel: 'aal2', methods: [firstFactor, entry('mfa/totp')] });
  assert.equal((await fresh.handle(request())).status, 200);
  assert.deepEqual(fresh.deleted, ['verified-person']);
});

test('responde ao preflight e ao POST apenas para origens configuradas', async () => {
  const production = 'https://ritmo-exemplo.vercel.app';
  const { handle, deleted } = fixture({ origins: accountOrigins(production + '/, ' + SITE_ORIGIN) });
  for (const origin of [production, SITE_ORIGIN]) {
    const response = await handle(request({ origin, method: 'OPTIONS' }));
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(response.headers.get('Vary'), 'Origin');
  }
  for (const origin of [production + '.example', 'https://outro.vercel.app', 'null']) {
    const denied = await handle(request({ origin }));
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  }
  assert.equal((await handle(new Request(production, { method: 'OPTIONS' }))).status, 403);
  assert.deepEqual(deleted, []);
  assert.equal((await handle(request({ origin: production }))).status, 200);
});

test('aceita os dois sites publicados por padrão e respeita a substituição explícita', async () => {
  const production = 'https://ritmo-seven-sage.vercel.app';
  const { handle, deleted } = fixture();
  for (const origin of [production, SITE_ORIGIN]) {
    const preflight = await handle(request({ origin, method: 'OPTIONS' }));
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal((await handle(request({ origin, token: '' }))).status, 401);
  }
  const restricted = fixture({ origins: accountOrigins('https://outro.example') });
  assert.equal((await restricted.handle(request({ origin: production }))).status, 403);
  assert.deepEqual(deleted, []);
  assert.deepEqual(restricted.deleted, []);
});

test('a configuração de origens rejeita curingas, caminhos e HTTP público', () => {
  for (const value of ['https://*.vercel.app', 'https://site.test/auth', 'http://site.test', 'null']) {
    assert.throws(() => accountOrigins(value));
  }
  assert.deepEqual([...accountOrigins('http://localhost:3000/')], ['http://localhost:3000']);
});
