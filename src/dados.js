// =====================================================================
// dados.js: onde o Clipador guarda as informações
// ---------------------------------------------------------------------
// Em vez de um banco de dados, usamos um arquivo JSON simples
// (dados/clipador.json). JSON é um texto que representa objetos e listas,
// igual aos do JavaScript. Dá até pra abrir no Bloco de Notas e ler.
// =====================================================================

const fs = require('node:fs');     // "fs" = file system: ler e escrever arquivos
const path = require('node:path'); // ajuda a montar caminhos de pasta

const PASTA = path.join(__dirname, '..', 'dados');
const ARQUIVO = path.join(PASTA, 'clipador.json');

// Como os dados começam quando ainda não existe nada salvo.
function estadoInicial() {
  return {
    live: { url: '', inicio: null }, // link da live e hora em que ela começou
    clipes: [],                      // lista de clipes marcados
  };
}

// Lê o arquivo. Se não existir ou estiver estragado, começa do zero.
function carregar() {
  try {
    const texto = fs.readFileSync(ARQUIVO, 'utf8');
    return { ...estadoInicial(), ...JSON.parse(texto) };
  } catch {
    return estadoInicial();
  }
}

// Salva no arquivo. Primeiro grava num arquivo temporário e depois troca
// pelo de verdade: assim, se o PC desligar no meio, o arquivo antigo
// continua inteiro em vez de ficar pela metade.
function salvar(estado) {
  fs.mkdirSync(PASTA, { recursive: true });
  const temporario = ARQUIVO + '.tmp';
  fs.writeFileSync(temporario, JSON.stringify(estado, null, 2));
  fs.renameSync(temporario, ARQUIVO);
}

module.exports = { carregar, salvar, estadoInicial };
