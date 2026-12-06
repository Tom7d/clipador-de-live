// Testes das contas de tempo. Rode com: npm test
const test = require('node:test');
const assert = require('node:assert');
const t = require('../src/tempo');

test('segundo no vídeo é a diferença entre o clique e o começo da live', () => {
  const inicio = Date.UTC(2026, 0, 1, 21, 0, 0);
  const clique = Date.UTC(2026, 0, 1, 21, 35, 10);
  assert.strictEqual(t.segundoNoVideo(clique, inicio), 35 * 60 + 10);
});

test('clique antes da live começar vira segundo 0', () => {
  assert.strictEqual(t.segundoNoVideo(1000, 5000), 0);
});

test('trecho do clipe respeita antes e depois, sem passar do começo', () => {
  assert.deepStrictEqual(t.trechoDoClipe(100, 60, 30), { inicio: 40, fim: 130 });
  assert.deepStrictEqual(t.trechoDoClipe(20, 60, 30), { inicio: 0, fim: 50 });
});

test('formatar tempo em HH:MM:SS', () => {
  assert.strictEqual(t.formatarTempo(3725), '01:02:05');
  assert.strictEqual(t.formatarTempo(0), '00:00:00');
});

test('nome do arquivo sem acento nem símbolo', () => {
  assert.strictEqual(t.nomeDoArquivo('Jogada INSANA no boss!', 3725), 'clipe-01h02m05s-jogada-insana-no-boss');
  assert.strictEqual(t.nomeDoArquivo('', 5), 'clipe-00h00m05s');
  assert.strictEqual(t.nomeDoArquivo('../../etc', 5), 'clipe-00h00m05s-etc');
});
