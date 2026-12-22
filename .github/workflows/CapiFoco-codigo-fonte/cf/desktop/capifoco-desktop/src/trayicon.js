// Ícone da bandeja desenhado na hora: quadradinho branco (foco) ou cinza (pausa/parado) com os minutos restantes
const { nativeImage } = require('electron');

// fonte 5x7 (só o que precisa: 0-9 e "h")
const G = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  'h': ['10000', '10000', '10110', '11001', '10001', '10001', '10001']
};

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

function trayImage(mins, color, running) {
  const S = 32, buf = Buffer.alloc(S * S * 4);
  const [r, g, b] = running ? hex(color) : [110, 115, 122];
  const set = (x, y, R, Gr, B, A) => { if (x < 0 || y < 0 || x >= S || y >= S) return; const i = (y * S + x) * 4; buf[i] = B; buf[i + 1] = Gr; buf[i + 2] = R; buf[i + 3] = A; };
  // fundo: quadrado de cantos arredondados
  const rad = 7;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cx = x < rad ? rad : x > S - 1 - rad ? S - 1 - rad : x, cy = y < rad ? rad : y > S - 1 - rad ? S - 1 - rad : y;
    const d = Math.hypot(x - cx, y - cy);
    if (d <= rad) { const a = d > rad - 1 ? Math.round(255 * (rad - d)) : 255; set(x, y, r, g, b, a); }
  }
  // número preto em fundo claro (branco do foco), branco em fundo escuro
  const ink = (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? 0 : 255;
  // texto: minutos (até 99) ou horas ("2h")
  const txt = mins >= 100 ? Math.floor(mins / 60) + 'h' : String(Math.max(0, mins));
  const sc = txt.length >= 3 ? 1 : 2;               // 3 caracteres só cabem em tamanho menor
  const w = txt.length * 5 * sc + (txt.length - 1) * sc, h = 7 * sc;
  let ox = Math.floor((S - w) / 2); const oy = Math.floor((S - h) / 2);
  for (const ch of txt) {
    const gl = G[ch]; if (!gl) continue;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (gl[y][x] === '1')
      for (let a = 0; a < sc; a++) for (let c = 0; c <= sc - (sc > 1 ? 0 : 1); c++) set(ox + x * sc + c, oy + y * sc + a, ink, ink, ink, 255);
    ox += 6 * sc;
  }
  return nativeImage.createFromBitmap(buf, { width: S, height: S });
}

module.exports = { trayImage };
