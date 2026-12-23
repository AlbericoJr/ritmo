import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAppAccess } from '../lib/app-access.ts';

test('sessão ainda resolvendo mantém o carregamento neutro', () => {
  assert.equal(
    resolveAppAccess({ authResolved: false, hasUser: false, demoEntered: false }),
    'loading',
  );
  assert.equal(
    resolveAppAccess({ authResolved: false, hasUser: true, demoEntered: false }),
    'loading',
  );
});

test('deslogado sem entrar na demonstração vê a tela de entrada, sem menu', () => {
  assert.equal(
    resolveAppAccess({ authResolved: true, hasUser: false, demoEntered: false }),
    'entry',
  );
});

test('usuário autenticado entra no app com menu', () => {
  assert.equal(
    resolveAppAccess({ authResolved: true, hasUser: true, demoEntered: false }),
    'app',
  );
});

test('demonstração explícita entra no app com menu', () => {
  assert.equal(
    resolveAppAccess({ authResolved: true, hasUser: false, demoEntered: true }),
    'app',
  );
});

test('MFA e recuperação de senha seguram o menu até concluir o acesso', () => {
  assert.equal(
    resolveAppAccess({ authResolved: true, hasUser: true, demoEntered: false, mfaRequired: true }),
    'entry',
  );
  assert.equal(
    resolveAppAccess({
      authResolved: true,
      hasUser: true,
      demoEntered: false,
      passwordRecovery: true,
    }),
    'entry',
  );
});
