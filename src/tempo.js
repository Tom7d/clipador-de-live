// =====================================================================
// tempo.js: as contas de tempo do Clipador
// ---------------------------------------------------------------------
// Aqui ficam só funções "puras": recebem números e devolvem números ou
// textos, sem mexer em arquivo nem internet. Por isso são fáceis de testar
// (veja test/tempo.test.js).
//
// Ideia principal: quando alguém aperta "Clipar", guardamos a HORA EXATA
// do clique (ex.: 21:35:10). Depois que a live acaba, descobrimos a hora
// em que a live COMEÇOU (ex.: 21:00:00). A diferença (35 min 10 s) é o
// ponto do vídeo onde o clique aconteceu.
// =====================================================================

/**
 * Calcula em que segundo do vídeo da live um clique aconteceu.
 * @param {number} horaDoClique  - momento do clique, em milissegundos (Date.now())
 * @param {number} inicioDaLive  - momento em que a live começou, em milissegundos
 * @returns {number} segundos desde o começo da live (nunca negativo)
 */
function segundoNoVideo(horaDoClique, inicioDaLive) {
  // Diferença em milissegundos dividida por 1000 = segundos.
  const segundos = (horaDoClique - inicioDaLive) / 1000;
  // Math.max(0, x) garante que nunca dá negativo
  // (ex.: alguém clicou antes da live começar).
  return Math.max(0, Math.round(segundos));
}

/**
 * Monta o trecho do clipe: começa X segundos antes do clique e termina Y depois.
 * @returns {{inicio:number, fim:number}} em segundos do vídeo
 */
function trechoDoClipe(segundoDoClique, segundosAntes, segundosDepois) {
  const inicio = Math.max(0, segundoDoClique - segundosAntes);
  const fim = segundoDoClique + segundosDepois;
  return { inicio, fim };
}

/**
 * Transforma segundos em texto "HH:MM:SS", que é o formato que o yt-dlp
 * e as pessoas entendem. Ex.: 3725 -> "01:02:05"
 */
function formatarTempo(totalSegundos) {
  const s = Math.max(0, Math.floor(totalSegundos));
  const horas = Math.floor(s / 3600);          // quantas horas inteiras cabem
  const minutos = Math.floor((s % 3600) / 60); // o que sobra, em minutos
  const segundos = s % 60;                      // o que sobra, em segundos
  // padStart(2, '0') coloca zero na frente: 5 -> "05"
  return [horas, minutos, segundos].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * Cria um nome de arquivo seguro pro clipe, sem acento nem símbolo estranho.
 * Ex.: ("Jogada insana!", 3725) -> "clipe-01h02m05s-jogada-insana"
 */
function nomeDoArquivo(nota, segundoDoClique) {
  const t = formatarTempo(segundoDoClique).split(':');
  const marca = `${t[0]}h${t[1]}m${t[2]}s`;
  const texto = String(nota || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // tira acentos (é -> e)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')   // tudo que não é letra/número vira "-"
    .replace(/^-+|-+$/g, '')       // tira "-" do começo e do fim
    .slice(0, 40);                 // limita o tamanho
  return texto ? `clipe-${marca}-${texto}` : `clipe-${marca}`;
}

// module.exports deixa outras partes do sistema usarem essas funções
// com require('./tempo').
module.exports = { segundoNoVideo, trechoDoClipe, formatarTempo, nomeDoArquivo };
