// =====================================================================
// servidor.js: o "cérebro" do Clipador
// ---------------------------------------------------------------------
// Este arquivo cria um pequeno servidor web com o Express. Ele:
//   1. mostra o painel (a página da pasta "public")
//   2. recebe os cliques de "Clipar" do streamer e dos moderadores
//   3. depois da live, baixa e corta os clipes
//
// Pra rodar: npm install  ->  copiar .env.example para .env  ->  npm start
// =====================================================================

require('dotenv').config(); // lê o arquivo .env e coloca em process.env

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');

const dados = require('./dados');
const tempo = require('./tempo');
const baixador = require('./baixador');

// ---------- Configurações (vêm do .env, com valores padrão) ----------
const PORTA = Number(process.env.PORTA) || 3000;
const SENHA = process.env.SENHA_PAINEL || '';
const ANTES_PADRAO = Number(process.env.SEGUNDOS_ANTES) || 60;
const DEPOIS_PADRAO = Number(process.env.SEGUNDOS_DEPOIS) || 30;
const PASTA_CLIPES = path.join(__dirname, '..', 'clipes');

// Marca d'água: o crédito do autor fica preso ao funcionamento.
// A página do painel confere esta assinatura; quem apagar o crédito quebra o painel.
const MARCA = '🦊 Tom7D';
const ASSINATURA = [...MARCA].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

// Sem senha (ou com a senha de exemplo) qualquer um clipava. Então paramos.
if (!SENHA || SENHA === 'troque-esta-senha') {
  console.error('Defina uma SENHA_PAINEL de verdade no arquivo .env antes de iniciar.');
  process.exit(1);
}

// O estado fica na memória enquanto o programa roda e é salvo a cada mudança.
let estado = dados.carregar();
let baixando = false; // true enquanto os clipes estão sendo baixados

const app = express();
app.use(express.json({ limit: '10kb' })); // entende pedidos em JSON (e recusa os gigantes)
app.use(express.static(path.join(__dirname, '..', 'public'))); // entrega o painel

// ---------- Senha ----------
// Compara a senha sem deixar "pistas" de tempo pra quem tenta adivinhar.
function senhaCerta(tentativa) {
  const a = crypto.createHash('sha256').update(String(tentativa || '')).digest();
  const b = crypto.createHash('sha256').update(SENHA).digest();
  return crypto.timingSafeEqual(a, b);
}

// Conta erros por IP: depois de 10 senhas erradas, bloqueia por 10 minutos.
const erros = new Map();
function exigirSenha(req, res, next) {
  const ip = req.ip;
  const registro = erros.get(ip) || { vezes: 0, ate: 0 };
  if (registro.ate > Date.now()) {
    return res.status(429).json({ erro: 'Muitas tentativas. Espere alguns minutos.' });
  }
  if (!senhaCerta(req.get('x-senha'))) {
    registro.vezes += 1;
    if (registro.vezes >= 10) { registro.ate = Date.now() + 10 * 60 * 1000; registro.vezes = 0; }
    erros.set(ip, registro);
    return res.status(401).json({ erro: 'Senha errada.' });
  }
  erros.delete(ip);
  next(); // senha certa: segue pro próximo passo
}
app.use('/api', exigirSenha);   // tudo que começa com /api precisa de senha
app.use('/clipes', exigirSenha);

// ---------- Funções de ajuda ----------
function linkDoYoutubeValido(url) {
  return /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|live\/)|youtu\.be\/)[\w-]{6,}/.test(String(url));
}
function numeroEntre(valor, min, max, padrao) {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
}
function guardar() { dados.salvar(estado); }

// ---------- Rotas (os "endereços" que o painel chama) ----------

// Devolve tudo o que o painel precisa mostrar.
app.get('/api/estado', (req, res) => {
  res.json({ ...estado, baixando, marca: MARCA, assinatura: ASSINATURA, padrao: { antes: ANTES_PADRAO, depois: DEPOIS_PADRAO } });
});

// Começa uma live nova: guarda o link e limpa os clipes da live anterior.
app.post('/api/nova-live', (req, res) => {
  const url = String(req.body.url || '').trim();
  if (!linkDoYoutubeValido(url)) return res.status(400).json({ erro: 'Cole um link de live do YouTube.' });
  estado = { live: { url, inicio: null }, clipes: [] };
  guardar();
  res.json(estado);
});

// Botão "A live começou agora": marca a hora de início na mão.
// (Se ninguém apertar, o Clipador pergunta pro YouTube depois.)
app.post('/api/live/comecou', (req, res) => {
  estado.live.inicio = Date.now();
  guardar();
  res.json(estado.live);
});

// O botão principal: marca um clipe AGORA.
app.post('/api/clipar', (req, res) => {
  const clipe = {
    id: crypto.randomUUID(),                                    // código único do clipe
    hora: Date.now(),                                           // hora exata do clique
    quem: String(req.body.quem || 'Alguém').slice(0, 30),
    nota: String(req.body.nota || '').slice(0, 80),
    antes: numeroEntre(req.body.antes, 5, 600, ANTES_PADRAO),
    depois: numeroEntre(req.body.depois, 5, 600, DEPOIS_PADRAO),
    status: 'marcado',  // marcado -> baixando -> pronto (ou erro)
    arquivo: null,
    erro: null,
  };
  estado.clipes.push(clipe);
  guardar();
  res.status(201).json(clipe);
});

// Ajusta um clipe (nota, segundos antes e depois).
app.patch('/api/clipes/:id', (req, res) => {
  const clipe = estado.clipes.find((c) => c.id === req.params.id);
  if (!clipe) return res.status(404).json({ erro: 'Clipe não encontrado.' });
  if ('nota' in req.body) clipe.nota = String(req.body.nota).slice(0, 80);
  if ('antes' in req.body) clipe.antes = numeroEntre(req.body.antes, 5, 600, clipe.antes);
  if ('depois' in req.body) clipe.depois = numeroEntre(req.body.depois, 5, 600, clipe.depois);
  if (clipe.status === 'pronto') clipe.status = 'marcado'; // mudou o trecho: precisa baixar de novo
  guardar();
  res.json(clipe);
});

// Apaga um clipe da lista.
app.delete('/api/clipes/:id', (req, res) => {
  estado.clipes = estado.clipes.filter((c) => c.id !== req.params.id);
  guardar();
  res.status(204).end();
});

// Depois da live: baixa todos os clipes que ainda não foram baixados.
app.post('/api/baixar', (req, res) => {
  if (baixando) return res.status(409).json({ erro: 'Já estou baixando.' });
  if (!estado.live.url) return res.status(400).json({ erro: 'Falta o link da live.' });
  baixando = true;
  // Não esperamos terminar (pode levar minutos): respondemos "aceito" na hora
  // e o painel vai acompanhando pelo /api/estado.
  baixarTodos().finally(() => { baixando = false; });
  res.status(202).json({ ok: true });
});

async function baixarTodos() {
  try {
    // Se ninguém marcou o começo da live, pergunta pro YouTube.
    if (!estado.live.inicio) {
      estado.live.inicio = await baixador.horaDeInicioDaLive(estado.live.url);
      guardar();
    }
  } catch (e) {
    estado.clipes.forEach((c) => { if (c.status !== 'pronto') { c.status = 'erro'; c.erro = e.message; } });
    guardar();
    return;
  }

  fs.mkdirSync(PASTA_CLIPES, { recursive: true });
  // Um clipe por vez, pra não sobrecarregar o PC nem a internet.
  for (const clipe of estado.clipes) {
    if (clipe.status === 'pronto') continue;
    const segundo = tempo.segundoNoVideo(clipe.hora, estado.live.inicio);
    const { inicio, fim } = tempo.trechoDoClipe(segundo, clipe.antes, clipe.depois);
    const nome = tempo.nomeDoArquivo(clipe.nota, segundo);
    clipe.status = 'baixando';
    clipe.erro = null;
    guardar();
    try {
      await baixador.baixarTrecho(estado.live.url, inicio, fim, path.join(PASTA_CLIPES, nome));
      clipe.status = 'pronto';
      clipe.arquivo = `${nome}.mp4`;
    } catch (e) {
      clipe.status = 'erro';
      clipe.erro = e.message;
    }
    guardar();
  }
}

// Entrega o vídeo pronto pra baixar (só com a senha).
app.get('/clipes/:arquivo', (req, res) => {
  const arquivo = path.basename(req.params.arquivo); // basename impede "../" pra sair da pasta
  res.download(path.join(PASTA_CLIPES, arquivo), (erro) => {
    if (erro && !res.headersSent) res.status(404).json({ erro: 'Arquivo não encontrado.' });
  });
});

// Se o programa foi aberto direto (npm start), liga o servidor.
// Se foi só "importado" (nos testes), não liga.
if (require.main === module) {
  app.listen(PORTA, () => {
    console.log(`Clipador de Live ${MARCA} ligado! Abra http://localhost:${PORTA}`);
  });
}

module.exports = { app, _estado: () => estado, _setEstado: (e) => { estado = e; } };
