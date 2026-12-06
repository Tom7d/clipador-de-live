// Testes das rotas do servidor (sem baixar nada do YouTube).
process.env.SENHA_PAINEL = 'senha-de-teste';
const test = require('node:test');
const assert = require('node:assert');
const { app, _setEstado } = require('../src/servidor');
const dados = require('../src/dados');

let base, servidor;
test.before(async () => {
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
  _setEstado(dados.estadoInicial());
});
test.after(() => servidor.close());

const pedir = (caminho, metodo = 'GET', corpo, senha = 'senha-de-teste') =>
  fetch(base + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', 'x-senha': senha }, body: corpo && JSON.stringify(corpo) });

test('sem senha certa não entra', async () => {
  const r = await pedir('/api/estado', 'GET', null, 'errada');
  assert.strictEqual(r.status, 401);
});

test('recusa link que não é do YouTube', async () => {
  const r = await pedir('/api/nova-live', 'POST', { url: 'https://exemplo.com/video' });
  assert.strictEqual(r.status, 400);
});

test('nova live, clipar, ajustar e apagar', async () => {
  let r = await pedir('/api/nova-live', 'POST', { url: 'https://www.youtube.com/watch?v=abcdefghijk' });
  assert.strictEqual(r.status, 200);
  r = await pedir('/api/clipar', 'POST', { quem: 'Mod', nota: 'boss', antes: 9999, depois: 2 });
  assert.strictEqual(r.status, 201);
  const clipe = await r.json();
  assert.strictEqual(clipe.antes, 600); // limite máximo
  assert.strictEqual(clipe.depois, 5);  // limite mínimo
  r = await pedir(`/api/clipes/${clipe.id}`, 'PATCH', { nota: 'boss derrotado' });
  assert.strictEqual((await r.json()).nota, 'boss derrotado');
  r = await pedir('/api/estado');
  assert.strictEqual((await r.json()).clipes.length, 1);
  r = await pedir(`/api/clipes/${clipe.id}`, 'DELETE');
  assert.strictEqual(r.status, 204);
});

test('não deixa sair da pasta de clipes', async () => {
  const r = await pedir('/clipes/..%2F.env');
  assert.strictEqual(r.status, 404);
});
