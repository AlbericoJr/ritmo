import test from 'node:test';
import assert from 'node:assert/strict';
import { searchForTab, tabFromSearch } from '../lib/tab-route.ts';

test('raiz sem parâmetro é a visão geral', () => {
  assert.equal(tabFromSearch(''), 'overview');
  assert.equal(tabFromSearch('?outro=1'), 'overview');
});

test('cada aba tem slug em português e volta da URL', () => {
  assert.equal(tabFromSearch('?aba=habitos'), 'habits');
  assert.equal(tabFromSearch('?aba=estatisticas'), 'stats');
  assert.equal(tabFromSearch('?aba=relatorios'), 'reports');
  assert.equal(tabFromSearch('?aba=conquistas'), 'achievements');
  for (const tab of ['overview', 'habits', 'stats', 'reports', 'achievements']) {
    assert.equal(tabFromSearch(searchForTab(tab, '')), tab);
  }
});

test('slug inválido cai na visão geral sem quebrar', () => {
  assert.equal(tabFromSearch('?aba=xyz'), 'overview');
  assert.equal(tabFromSearch('?aba='), 'overview');
  assert.equal(tabFromSearch('?aba=HABITOS'), 'overview');
});

test('visão geral remove o parâmetro e as outras abas o definem', () => {
  assert.equal(searchForTab('overview', '?aba=habitos'), '');
  assert.equal(searchForTab('habits', ''), '?aba=habitos');
  assert.equal(searchForTab('stats', '?aba=habitos'), '?aba=estatisticas');
});

test('parâmetros alheios são preservados ao trocar de aba', () => {
  assert.equal(searchForTab('reports', '?code=abc'), '?code=abc&aba=relatorios');
  assert.equal(searchForTab('overview', '?code=abc&aba=relatorios'), '?code=abc');
});
