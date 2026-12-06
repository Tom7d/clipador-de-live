// =====================================================================
// baixador.js: a parte que conversa com o YouTube e corta os vídeos
// ---------------------------------------------------------------------
// Usamos duas ferramentas famosas e gratuitas:
//   - yt-dlp: baixa vídeos do YouTube (e consegue baixar SÓ um pedaço)
//   - ffmpeg: o "canivete suíço" de vídeo, que o yt-dlp usa pra cortar
//
// O ffmpeg vem pronto pelo pacote "ffmpeg-static" (npm install já baixa).
// O yt-dlp o próprio Clipador baixa sozinho na primeira vez que precisar,
// direto do site oficial do projeto, e guarda na pasta "ferramentas".
// =====================================================================

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process'); // roda outro programa (ex.: yt-dlp)
const ffmpeg = require('ffmpeg-static');         // caminho do ffmpeg já instalado

const PASTA_FERRAMENTAS = path.join(__dirname, '..', 'ferramentas');

// Cada sistema operacional tem a sua versão do yt-dlp.
function nomeDoYtDlp() {
  if (process.platform === 'win32') return 'yt-dlp.exe';
  if (process.platform === 'darwin') return 'yt-dlp_macos';
  return process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
}

/**
 * Garante que o yt-dlp existe no PC e devolve o caminho dele.
 * "async" quer dizer que a função demora (baixa coisa da internet),
 * então quem chama usa "await" pra esperar ela terminar.
 */
async function garantirYtDlp() {
  // Se a pessoa já tem o yt-dlp instalado em outro lugar, pode apontar no .env
  if (process.env.YTDLP_CAMINHO) return process.env.YTDLP_CAMINHO;

  const caminho = path.join(PASTA_FERRAMENTAS, nomeDoYtDlp());
  if (fs.existsSync(caminho)) return caminho; // já baixado antes

  console.log('Baixando o yt-dlp pela primeira vez...');
  const url = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${nomeDoYtDlp()}`;
  const resposta = await fetch(url); // fetch busca um endereço da internet
  if (!resposta.ok) throw new Error(`Não consegui baixar o yt-dlp (erro ${resposta.status}).`);

  fs.mkdirSync(PASTA_FERRAMENTAS, { recursive: true });
  const bytes = Buffer.from(await resposta.arrayBuffer());
  fs.writeFileSync(caminho, bytes);
  fs.chmodSync(caminho, 0o755); // no Linux/Mac, marca o arquivo como "programa"
  return caminho;
}

/**
 * Roda um programa e espera ele terminar.
 * Devolve uma Promise: uma "promessa" de resultado que chega depois.
 */
function rodar(programa, argumentos) {
  return new Promise((resolver, rejeitar) => {
    const processo = spawn(programa, argumentos, { windowsHide: true });
    let saida = '';
    let erros = '';
    // O programa vai escrevendo aos pouquinhos; vamos juntando tudo.
    processo.stdout.on('data', (pedaco) => { saida += pedaco; });
    processo.stderr.on('data', (pedaco) => { erros += pedaco; });
    processo.on('error', rejeitar); // ex.: programa não encontrado
    processo.on('close', (codigo) => {
      // Código 0 = deu certo. Qualquer outro número = deu erro.
      if (codigo === 0) resolver(saida);
      else rejeitar(new Error(erros.trim().split('\n').pop() || `Saiu com código ${codigo}`));
    });
  });
}

/**
 * Pergunta pro YouTube a hora em que a live começou.
 * @returns {Promise<number>} hora de início em milissegundos
 */
async function horaDeInicioDaLive(url) {
  const ytdlp = await garantirYtDlp();
  // -J = devolve as informações do vídeo em JSON, sem baixar nada.
  const texto = await rodar(ytdlp, ['-J', '--no-warnings', '--no-playlist', url]);
  const info = JSON.parse(texto);
  // Em lives, "release_timestamp" é a hora em que a transmissão começou.
  const segundos = info.release_timestamp || info.timestamp;
  if (!segundos) throw new Error('O YouTube não informou a hora de início dessa live.');
  return segundos * 1000; // o YouTube dá em segundos; nós usamos milissegundos
}

/**
 * Baixa só um pedaço do vídeo, já cortado, em MP4.
 * @param {string} url      - link da live no YouTube
 * @param {number} inicio   - segundo onde o clipe começa
 * @param {number} fim      - segundo onde o clipe termina
 * @param {string} destino  - caminho do arquivo final, sem a extensão
 */
async function baixarTrecho(url, inicio, fim, destino) {
  const ytdlp = await garantirYtDlp();
  await rodar(ytdlp, [
    '--download-sections', `*${inicio}-${fim}`, // "*" + segundos = só esse pedaço
    '--force-keyframes-at-cuts',                // corte preciso, sem tela travada no começo
    '-f', 'bv*[height<=1080]+ba/b[height<=1080]/b', // melhor qualidade até 1080p
    '--merge-output-format', 'mp4',
    '--ffmpeg-location', ffmpeg,
    '--no-playlist',
    '--no-warnings',
    '-o', `${destino}.%(ext)s`,
    url,
  ]);
  return `${destino}.mp4`;
}

module.exports = { horaDeInicioDaLive, baixarTrecho, garantirYtDlp, rodar };
