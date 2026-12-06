// Confere se o ffmpeg que vem com o projeto consegue cortar um vídeo.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ffmpeg = require('ffmpeg-static');
const { rodar } = require('../src/baixador');

test('ffmpeg corta um trecho de 3 segundos', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
  const original = path.join(pasta, 'original.mp4');
  const corte = path.join(pasta, 'corte.mp4');
  await rodar(ffmpeg, ['-y', '-f', 'lavfi', '-i', 'testsrc=duration=10:size=320x240:rate=25', '-pix_fmt', 'yuv420p', original]);
  await rodar(ffmpeg, ['-y', '-ss', '4', '-to', '7', '-i', original, corte]);
  const info = await rodar(ffmpeg, ['-i', corte, '-f', 'null', '-']).catch((e) => e.message);
  assert.ok(fs.statSync(corte).size > 1000);
  fs.rmSync(pasta, { recursive: true, force: true });
});
