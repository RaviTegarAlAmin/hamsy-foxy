// Hand-authored, procedural TRUE pixel-art sprites for Hamsy & Foxy.
// No dependencies: renders shapes on a low-res grid, auto-shades, auto-outlines, writes PNG.
// Usage: node design/pixel/generate_sprites.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.dirname(fileURLToPath(import.meta.url));

// ---------- palette ----------
const C = {
  K: '#2b1b2e', // ink / outline
  O: '#e8692a', // fox orange
  W: '#f7f0e3', // white fur
  B: '#4a2a26', // fox dark socks
  Y: '#ffcc33', // amber eye / gold
  G1: '#e8b04a', // hamster gold
  CR: '#fff3dc', // hamster cream
  PK: '#f59ab0', // pink
  WH: '#ffffff',
  // outfits
  GR: '#3f7a4a', RD: '#d8402f', BN: '#7a4a2a', LF: '#6cbf4a',
  PU: '#6b3fa0', HT: '#2e2433', TL: '#4fb3b0', OR: '#f08a24',
  IN: '#33376b', TN: '#c9a46a', FD: '#6b4a3a', RY: '#ffd84a', BL: '#4a8ad8',
  WD: '#b07a4a', KR: '#c8323c',
};
const SHADE = {
  '#e8692a': '#b5441e', '#f7f0e3': '#d8c6ad', '#e8b04a': '#c0862e', '#fff3dc': '#ead2ac',
  '#3f7a4a': '#2a5534', '#d8402f': '#a02a22', '#6b3fa0': '#4a2a75', '#2e2433': '#1a141f',
  '#f08a24': '#c0621a', '#33376b': '#22244a', '#c9a46a': '#9a7a48', '#6b4a3a': '#4a3226',
  '#ffd84a': '#e0a92a', '#4a8ad8': '#2e62a8', '#6cbf4a': '#4a9032', '#7a4a2a': '#55331d',
  '#c8323c': '#94222b',
};

class Spr {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c; }
  get(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? null : this.p[y * this.w + x]; }
  ellipse(cx, cy, rx, ry, c) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c); }
  rect(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, c); }
  poly(pts, c) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) this.set(x, y, c);
    }
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  shade() { // bottom-right rim shading
    const q = this.p.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y);
      if (c && SHADE[c] && (!this.get(x + 1, y) || !this.get(x, y + 1))) q[y * this.w + x] = SHADE[c];
    }
    this.p = q;
  }
  outline(col) {
    const q = this.p.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx, y + dy))) q[y * this.w + x] = col;
    }
    this.p = q;
  }
}

// ---------- FOXY (sly, anthropomorphic, facing right) ----------
function foxy(outfit, outlineCol = C.K) {
  const s = new Spr(30, 38);
  // hood (rogue) sits behind head
  if (outfit === 'rogue') s.ellipse(15.5, 13.5, 7.5, 6.5, C.GR);
  // tail
  s.ellipse(9.5, 30, 4, 4, C.O); s.ellipse(5.5, 27, 4, 4.5, C.O); s.ellipse(3.5, 22.5, 3, 3.5, C.O); s.ellipse(2.8, 20, 2, 2.2, C.W);
  // legs
  const legC = outfit === 'ninja' ? C.IN : C.B;
  s.rect(13, 31, 2, 5, legC); s.rect(17, 31, 2, 5, legC); s.rect(13, 35, 3, 1, C.B); s.rect(17, 35, 3, 1, C.B);
  // body
  s.ellipse(16, 26, 4.5, 6, C.O); s.ellipse(17.5, 27, 2, 4, C.W);
  s.rect(12, 22, 2, 6, C.O); s.rect(12, 27, 2, 1, C.B); // back arm

  // ---- body outfits ----
  if (outfit === 'rogue') {
    s.poly([[10, 20], [22, 20], [23, 34], [9, 34]], C.GR);
    s.ellipse(17.5, 27, 1.6, 3.5, C.W);
    s.line(13, 21, 21, 29, C.BN); s.rect(20, 29, 3, 3, C.BN); // satchel
  }
  if (outfit === 'gent') {
    s.rect(14, 21, 6, 8, C.PU); s.poly([[15, 21], [19, 21], [17, 24]], C.W);
    s.set(17, 25, C.Y); s.set(17, 27, C.Y);
  }
  if (outfit === 'ninja') {
    s.ellipse(16, 26, 4.6, 6.1, C.IN); s.poly([[15, 21], [19, 21], [17, 24]], C.W);
    s.rect(12, 27, 9, 1, C.RD); s.rect(12, 22, 2, 6, C.IN);
  }
  if (outfit === 'detective') {
    s.poly([[11, 20], [21, 20], [23, 34], [9, 34]], C.TN);
    s.line(16, 21, 17, 33, SHADE[C.TN]); s.rect(10, 27, 13, 1, C.FD);
  }
  // front arm
  const armC = outfit === 'ninja' ? C.IN : outfit === 'detective' ? C.TN : outfit === 'rogue' ? C.GR : C.O;
  s.rect(19, 22, 2, 5, armC); s.rect(19, 26, 2, 1, outfit === 'gent' ? C.WH : C.B);
  if (outfit === 'gent') { s.line(21, 25, 22, 35, C.BN); s.rect(20, 24, 3, 1, C.Y); } // cane

  // head + ears
  s.ellipse(16, 14, 6, 5, C.O);
  s.poly([[10, 12], [11, 3], [15, 10]], C.O); s.poly([[16, 10], [19, 3], [22, 12]], C.O);
  s.poly([[11.5, 10], [11.6, 6], [13.6, 10]], C.B); s.poly([[17.4, 10], [19, 6], [20.4, 10]], C.B);
  // muzzle
  s.poly([[19, 13], [27, 16], [19, 18.5]], C.W); s.ellipse(18, 17, 3, 1.8, C.W);

  // scarf / collar
  if (outfit === 'rogue') { s.rect(12, 19, 10, 2, C.RD); s.poly([[12, 19], [5, 17], [6, 21], [12, 21]], C.RD); }
  if (outfit === 'detective') { s.poly([[11, 17], [15, 21], [11, 22]], C.TN); s.poly([[21, 17], [18, 21], [22, 22]], C.TN); }
  if (outfit === 'ninja') { s.rect(10, 11, 12, 1, C.RD); s.line(10, 11, 4, 8, C.RD); s.line(10, 12, 3, 12, C.RD); }

  s.shade();
  // ---- face (unshaded details) ----
  s.set(27, 16, C.K); s.set(26, 16, C.K); // nose
  // sly half-lidded eyes: heavy lid line, slanted brow
  s.set(13, 12, C.K); s.set(14, 13, C.K); s.set(15, 13, C.K); s.set(16, 13, C.K);
  s.set(15, 14, C.Y); s.set(16, 14, C.K);
  s.set(19, 13, C.K); s.set(20, 13, C.K); s.set(21, 12, C.K); s.set(22, 11, C.K);
  s.set(19, 14, C.Y); s.set(20, 14, C.K);
  // smirk
  s.set(21, 18, C.K); s.set(22, 18, C.K); s.set(23, 17, C.K);

  // ---- hats / accessories over head ----
  if (outfit === 'gent') {
    s.rect(13, 1, 6, 7, C.HT); s.rect(13, 6, 6, 1, C.PU); s.rect(11, 8, 10, 1, C.HT);
    s.set(18, 14, C.Y); s.set(21, 14, C.Y); s.set(19, 15, C.Y); s.set(20, 15, C.Y); s.line(21, 15, 21, 20, C.Y); // monocle
  }
  if (outfit === 'detective') {
    s.rect(12, 5, 8, 4, C.FD); s.rect(12, 7, 8, 1, C.K); s.rect(9, 9, 14, 1, C.FD); s.set(15, 5, null); s.set(16, 5, null);
  }
  s.outline(outlineCol);
  return s;
}

// ---------- HAMSY (cute, anthropomorphic, front-facing) ----------
function hamsy(outfit, outlineCol = C.K) {
  const s = new Spr(24, 24);
  if (outfit === 'explorer') s.rect(4, 12, 16, 7, C.BN); // backpack peeking
  s.ellipse(5.5, 4.5, 2, 2, C.G1); s.ellipse(18.5, 4.5, 2, 2, C.G1);
  s.ellipse(12, 15, 8, 7, C.G1); s.ellipse(12, 10, 7.5, 6, C.G1);
  s.ellipse(12, 12.5, 3.6, 2.4, C.CR); s.ellipse(12, 17, 5, 4, C.CR);
  // body outfits
  if (outfit === 'explorer') { s.rect(7, 16, 11, 6, C.GR); s.line(8, 13, 8, 16, C.GR); s.line(16, 13, 16, 16, C.GR); s.set(8, 16, C.Y); s.set(16, 16, C.Y); }
  if (outfit === 'mechanic') { s.ellipse(12, 18, 7, 4.5, C.OR); s.rect(6, 18, 13, 1, C.BN); s.set(9, 18, C.Y); s.set(13, 18, C.Y); }
  if (outfit === 'samurai') { s.ellipse(12, 18, 7.2, 4.6, C.KR); s.poly([[9, 14], [15, 14], [12, 18]], C.WH); s.rect(5, 19, 15, 1, C.IN); }
  if (outfit === 'rain') { s.ellipse(12, 17.5, 8.2, 5.2, C.RY); s.line(12, 14, 12, 22, SHADE[C.RY]); s.set(11, 16, C.WH); s.set(11, 19, C.WH); }
  // paws + feet
  s.ellipse(8.5, 15.5, 1.3, 1, C.PK); s.ellipse(15.5, 15.5, 1.3, 1, C.PK);
  const feet = outfit === 'rain' ? C.BL : C.PK;
  s.rect(6, 21, 4, 2, feet); s.rect(14, 21, 4, 2, feet);
  if (outfit === 'samurai') s.line(19, 12, 22, 22, C.WD); // wooden sword
  s.shade();
  // face
  s.set(5, 4, C.PK); s.set(18, 4, C.PK);
  s.rect(8, 8, 2, 3, C.K); s.set(8, 8, C.WH); s.rect(15, 8, 2, 3, C.K); s.set(15, 8, C.WH);
  s.set(6, 11, C.PK); s.set(7, 11, C.PK); s.set(17, 11, C.PK); s.set(18, 11, C.PK);
  s.set(12, 11, C.PK); s.set(12, 12, C.K); s.set(11, 13, C.K); s.set(13, 13, C.K); // tiny "w" mouth
  // hats
  if (outfit === 'explorer') { s.poly([[6, 5], [12, 0], [19, 3], [12, 5]], C.LF); s.line(8, 4, 17, 2, SHADE[C.LF]); }
  if (outfit === 'mechanic') {
    s.rect(4, 5, 16, 1, C.BN);
    for (const cx of [8.5, 15.5]) { s.ellipse(cx, 5, 2, 1.8, C.Y); s.ellipse(cx, 5, 1.1, 1, C.TL); }
  }
  if (outfit === 'samurai') { s.ellipse(12, 3, 1.6, 1.6, C.BN); s.rect(11, 4, 3, 1, C.RD); }
  if (outfit === 'rain') { s.ellipse(12, 4.5, 9.5, 1.6, C.RY); s.ellipse(12, 3, 5, 2.5, C.RY); }
  s.outline(outlineCol);
  return s;
}

// ---------- scene panel ----------
function panel(opt) {
  const W = 72, H = 52, img = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // dithered 2-band sky
    const t = y / H; const band = t > 0.55 || (t > 0.45 && (x + y) % 2 === 0);
    img[y * W + x] = band ? opt.sky2 : opt.sky1;
  }
  opt.deco?.(img, W, H);
  const groundY = 44;
  for (let y = groundY; y < H; y++) for (let x = 0; x < W; x++) {
    let c = y < groundY + 2 ? opt.top : opt.soil;
    if (y === groundY && x % 5 === 0) c = opt.topLight;
    if (y > groundY + 3 && (x * 7 + y * 3) % 11 === 0) c = opt.soilDot;
    img[y * W + x] = c;
  }
  const blit = (s, ox, oy) => { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.get(x, y); if (c) img[(oy + y) * W + ox + x] = c; } };
  const f = foxy(opt.fox, opt.outline), h = hamsy(opt.ham, opt.outline);
  blit(f, 8, groundY - 37); blit(h, 42, groundY - 23);
  return { W, H, img };
}

const OPTIONS = [
  { id: 'P1_rogue_explorer', fox: 'rogue', ham: 'explorer', sky1: '#9fd8e8', sky2: '#c8ecd0', top: '#5fb04a', topLight: '#8ad65f', soil: '#8a5a3a', soilDot: '#6b4228',
    deco: (img, W) => { for (const [cx, r] of [[60, 9], [4, 7]]) for (let y = 14; y < 44; y++) for (let x = cx - 2; x <= cx + 2; x++) if (x >= 0 && x < W) img[y * W + x] = '#6b4a30'; for (const [cx, cy] of [[60, 12], [4, 14]]) for (let y = 0; y < 30; y++) for (let x = 0; x < W; x++) if ((x - cx) ** 2 / 64 + (y - cy) ** 2 / 36 <= 1) img[y * W + x] = (x + y) % 3 ? '#3f8f4a' : '#4fa85a'; } },
  { id: 'P2_gent_mechanic', fox: 'gent', ham: 'mechanic', sky1: '#5a4038', sky2: '#7a5848', top: '#a07850', topLight: '#c89a68', soil: '#4a3028', soilDot: '#3a221c',
    deco: (img, W) => { for (const [cx, cy, r] of [[58, 14, 8], [10, 10, 5]]) for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= r && d >= r - 2) img[y * W + x] = '#c8963a'; if (d < 1.5) img[y * W + x] = '#c8963a'; } } },
  { id: 'P3_ninja_samurai', fox: 'ninja', ham: 'samurai', sky1: '#1a1d3a', sky2: '#2a2f5a', top: '#4a7a5a', topLight: '#6aa07a', soil: '#2a2a3a', soilDot: '#1a1a2a',
    deco: (img, W) => { for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if ((x - 58) ** 2 + (y - 9) ** 2 <= 25) img[y * W + x] = '#f6e8b0'; for (const x0 of [2, 30, 66]) for (let y = 0; y < 44; y++) { img[y * W + x0] = '#3a6a4a'; img[y * W + x0 + 1] = y % 7 === 0 ? '#2a4a3a' : '#4a8a5a'; } for (const [x, y] of [[20, 20], [50, 26], [36, 12]]) img[y * W + x] = '#e8ff7a'; } },
  { id: 'P4_detective_rain', fox: 'detective', ham: 'rain', outline: '#5a4a6a', sky1: '#c8c0e8', sky2: '#e8d8f0', top: '#9a8ab8', topLight: '#b8aad0', soil: '#6a5a88', soilDot: '#5a4a78',
    deco: (img, W) => { for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if ((x * 3 + y * 7) % 29 === 0) img[y * W + x] = '#a8b8e8'; for (let y = 22; y < 44; y++) for (let x = 56; x < 72; x++) img[y * W + x] = y < 25 ? ((x >> 1) % 2 ? '#f59ab0' : '#fff3dc') : '#e8c8b0'; } },
];

// ---------- PNG writer ----------
function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function png(file, W, H, img, scale) {
  const w = W * scale, h = H * scale, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const c = img[Math.floor(y / scale) * W + Math.floor(x / scale)];
      const o = y * (w * 4 + 1) + 1 + x * 4;
      if (c) { const [r, g, b] = hex(c); raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255; }
    }
  }
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// panels + combined 2x2 board
const panels = OPTIONS.map((o) => { const p = panel(o); png(path.join(OUT, `${o.id}.png`), p.W, p.H, p.img, 8); return p; });
const gap = 2, BW = panels[0].W * 2 + gap * 3, BH = panels[0].H * 2 + gap * 3, board = new Array(BW * BH).fill('#1e1a24');
panels.forEach((p, i) => { const ox = gap + (i % 2) * (p.W + gap), oy = gap + Math.floor(i / 2) * (p.H + gap); for (let y = 0; y < p.H; y++) for (let x = 0; x < p.W; x++) board[(oy + y) * BW + ox + x] = p.img[y * p.W + x]; });
png(path.join(OUT, 'pixel_options_board.png'), BW, BH, board, 6);
// raw 1x sprites (game-ready)
for (const o of OPTIONS) { const f = foxy(o.fox, o.outline), h = hamsy(o.ham, o.outline); png(path.join(OUT, `sprite_foxy_${o.fox}.png`), f.w, f.h, f.p, 1); png(path.join(OUT, `sprite_hamsy_${o.ham}.png`), h.w, h.h, h.p, 1); }
console.log('wrote', fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).join(', '));
