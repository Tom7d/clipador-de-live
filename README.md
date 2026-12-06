# Clipador de Live

Marque os melhores momentos **durante a live** e, quando ela acabar, o Clipador baixa **só esses trechos** do YouTube, já cortados em MP4, prontos pra postar.

- 🔴 Botão **CLIPAR** gigante, que funciona no PC e no celular (atalho: tecla **C**)
- 👥 O streamer e os moderadores clipam ao mesmo tempo, cada um com o seu nome
- ✂️ Escolha quantos segundos **antes** e **depois** do clique entram no clipe
- 📝 Uma nota em cada clipe, que também vira o nome do arquivo
- ⬇️ Depois da live, um clique baixa todos os clipes, um por vez
- 🔒 O painel é protegido por senha

> Todo o código é comentado em português, explicando cada parte. A ideia é que dê pra aprender lendo.

## Como funciona

1. Quando alguém aperta **CLIPAR**, o servidor guarda a **hora exata** do clique.
2. Quando a live termina, o Clipador descobre a hora em que a live **começou** (pelo botão "A live começou agora" ou perguntando pro YouTube).
3. A diferença entre as duas é o ponto do vídeo onde o clique aconteceu. Ex.: começou às 21:00 e clicou às 21:35:10, então o clipe fica em 00:35:10.
4. O [yt-dlp](https://github.com/yt-dlp/yt-dlp) baixa só esse pedaço da live e o [ffmpeg](https://ffmpeg.org) corta.

```
Painel (navegador) ──CLIPAR──▶ Servidor (Node.js) ──guarda──▶ dados/clipador.json
                                       │
                         depois da live│
                                       ▼
                        yt-dlp + ffmpeg ──▶ clipes/clipe-00h35m10s-jogada.mp4
```

## Instalar

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
```

Copie o arquivo `.env.example` pra `.env` e troque a senha:

```env
PORTA=3000
SENHA_PAINEL=uma-senha-sua
SEGUNDOS_ANTES=60
SEGUNDOS_DEPOIS=30
```

Ligue:

```bash
npm start
```

Abra **http://localhost:3000**. Na primeira vez que for baixar clipes, o Clipador baixa o yt-dlp sozinho (fica na pasta `ferramentas`). O ffmpeg já vem com o `npm install`.

### Moderadores em outro lugar

Pra quem não está no mesmo PC conseguir clipar, o painel precisa estar na internet: hospede o projeto num serviço como a Square Cloud ou use um túnel (ex.: Cloudflare Tunnel). Passe a senha só pra quem vai clipar.

## Usando numa live

1. Cole o link da live do YouTube e clique em **Começar nova live**.
2. Quando a live começar, aperte **A live começou agora**. É opcional, mas deixa os cortes mais precisos.
3. Aperte **CLIPAR** (ou a tecla **C**) nos melhores momentos. Dá pra escrever uma nota antes.
4. Quando a live acabar e o vídeo estiver salvo no canal, clique em **Baixar clipes**.
5. Os vídeos aparecem na pasta `clipes` e com o botão **Baixar vídeo** no painel.

**Dica:** quem assiste a live vê tudo alguns segundos atrasado. Por isso o padrão já pega 60 segundos antes do clique.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `src/servidor.js` | O servidor e as rotas que o painel chama |
| `src/tempo.js` | As contas de tempo (testadas em `test/`) |
| `src/baixador.js` | Conversa com o yt-dlp e o ffmpeg |
| `src/dados.js` | Salva e carrega os clipes num arquivo JSON |
| `public/index.html` | O painel que abre no navegador |

```bash
npm test   # roda os testes
```

## Próximos passos

- [ ] **IA:** sugerir clipes sozinho, analisando o chat e a fala da live
- [ ] Comando `!clip` no chat
- [ ] Clipes verticais pra Shorts e TikTok

## Uso responsável

Use o Clipador só em lives suas ou de quem te deu permissão pra cortar e postar.

---
<sub>Feito por Tom · Tom7D</sub>
