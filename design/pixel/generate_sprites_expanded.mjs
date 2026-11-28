// Expanded TRUE pixel-art options (P5-P8) + Common Enemy Villain (Baron Corvus) for Hamsy & Foxy.
// Zero external dependencies: renders shapes on low-res grid, auto-shades, auto-outlines, writes PNGs.
// Usage: node design/pixel/generate_sprites_expanded.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.dirname(fileURLToPath(import.meta.url));

const C = {
  K: '#221629',
  O: '#e8692a',
  W: '#f7f0e3',
  B: '#4a2a26',
  Y: '#ffcc33',
  G1: '#e8b04a',
  CR: '#fff3dc',
  PK: '#f59ab0',
  WH: '#ffffff',
  // P5 Pirate / Sailor
  RD: '#c83434',
  NV: '#24345a',
  GD: '#f2c14e',
  SB: '#4d88d6',
  BN: '#6e4328',
  // P6 Alchemy / Magic
  PU: '#5b3696',
  PR: '#8a5ad6',
  CY: '#4ef0e0',
  EM: '#52d67a',
  // P7 Sci-Fi / Polarity Lab
  DK: '#1b2238',
  MG: '#ff4da6',
  MN: '#4ff2c2',
  GL: '#b8f4ff',
  SL: '#8898b8',
  // P8 Winter Cabin
  CB: '#b82c42',
  TL: '#36a8b8',
  IC: '#cfefff',
  // Boss Baron Corvus
  CRW: '#252b44',
  CRW2: '#39456b',
  BRS: '#d49a3a',
};

const SHADE = {
  '#e8692a': '#b5441e',
  '#f7f0e3': '#d8c6ad',
  '#e8b04a': '#c0862e',
  '#fff3dc': '#ead2ac',
  '#c83434': '#941f24',
  '#24345a': '#16213c',
  '#f2c14e': '#c49228',
  '#4d88d6': '#2e5fa3',
  '#6e4328': '#4d2d1a',
  '#5b3696': '#3d226b',
  '#8a5ad6': '#633ba8',
  '#4ef0e0': '#28b8ad',
  '#52d67a': '#33a054',
  '#1b2238': '#101424',
  '#ff4da6': '#c42978',
  '#4ff2c2': '#29b88f',
  '#8898b8': '#5d6b8a',
  '#b82c42': '#841b2c',
  '#36a8b8': '#217987',
  '#cfefff': '#9bcce6',
  '#252b44': '#161a2b',
  '#39456b': '#242c47',
  '#d49a3a': '#9c6c20',
};

class Spr {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.p = new Array(w * h).fill(null);
  }
  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c;
  }
  get(x, y) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.p[y * this.w + x];
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c);
  }
  rect(x0, y0, w, h, c) {
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++) this.set(x, y, c);
  }
  poly(pts, c) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i],
            [xj, yj] = pts[j];
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
            inside = !inside;
        }
        if (inside) this.set(x, y, c);
      }
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++)
      this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  shade() {
    const q = this.p.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        if (c && SHADE[c] && (!this.get(x + 1, y) || !this.get(x, y + 1)))
          q[y * this.w + x] = SHADE[c];
      }
    this.p = q;
  }
  outline(col) {
    const q = this.p.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => this.get(x + dx, y + dy))
        )
          q[y * this.w + x] = col;
      }
    this.p = q;
  }
}

function foxyExpanded(outfit, outlineCol = C.K) {
  const s = new Spr(30, 38);
  // tail
  s.ellipse(9.5, 30, 4, 4, C.O);
  s.ellipse(5.5, 27, 4, 4.5, C.O);
  s.ellipse(3.5, 22.5, 3, 3.5, C.O);
  s.ellipse(2.8, 20, 2, 2.2, C.W);
  // legs
  const legC = outfit === 'cyber' ? C.DK : outfit === 'winter' ? C.BN : C.B;
  s.rect(13, 31, 2, 5, legC);
  s.rect(17, 31, 2, 5, legC);
  s.rect(13, 35, 3, 1, C.B);
  s.rect(17, 35, 3, 1, C.B);
  // base body
  s.ellipse(16, 26, 4.5, 6, C.O);
  s.ellipse(17.5, 27, 2, 4, C.W);
  s.rect(12, 22, 2, 6, C.O);

  if (outfit === 'pirate') {
    s.poly([[10, 20], [21, 20], [23, 33], [9, 33]], C.RD);
    s.rect(15, 21, 3, 11, C.W);
    s.rect(10, 27, 12, 1, C.BN);
    s.rect(16, 27, 2, 1, C.GD); // belt buckle
    s.set(14, 23, C.GD);
    s.set(19, 23, C.GD);
  }
  if (outfit === 'wizard') {
    s.poly([[10, 20], [22, 20], [24, 34], [8, 34]], C.PU);
    s.rect(16, 20, 2, 14, C.PR);
    s.set(13, 28, C.GD);
    s.set(20, 31, C.GD);
    s.set(12, 24, C.CY);
  }
  if (outfit === 'cyber') {
    s.rect(11, 20, 10, 11, C.DK);
    s.rect(11, 20, 10, 1, C.MG);
    s.line(13, 21, 13, 30, C.CY);
    s.line(19, 21, 19, 30, C.MG);
  }
  if (outfit === 'winter') {
    s.poly([[10, 20], [22, 20], [23, 32], [9, 32]], C.CB);
    s.rect(9, 31, 14, 2, C.W); // fluffy white parka trim
    s.rect(15, 21, 2, 10, C.W);
  }

  // front arm + tool
  const armC =
    outfit === 'pirate'
      ? C.RD
      : outfit === 'wizard'
        ? C.PU
        : outfit === 'cyber'
          ? C.DK
          : C.CB;
  s.rect(19, 22, 2, 5, armC);
  s.rect(19, 26, 2, 1, outfit === 'cyber' ? C.MG : C.B);

  if (outfit === 'wizard') {
    s.line(21, 26, 26, 21, C.BN);
    s.ellipse(27, 20, 1.5, 1.5, C.CY); // glowing wand tip
  }
  if (outfit === 'cyber') {
    s.rect(20, 25, 4, 3, C.SL);
    s.set(23, 25, C.MG);
    s.set(23, 27, C.CY); // polarity magnet gauntlet
  }
  if (outfit === 'winter') {
    s.line(21, 26, 25, 21, C.BN);
    s.line(23, 20, 27, 22, C.IC); // ice-pick
  }

  // head + ears
  s.ellipse(16, 14, 6, 5, C.O);
  s.poly([[10, 12], [11, 3], [15, 10]], C.O);
  s.poly([[16, 10], [19, 3], [22, 12]], C.O);
  s.poly([[11.5, 10], [11.6, 6], [13.6, 10]], C.B);
  s.poly([[17.4, 10], [19, 6], [20.4, 10]], C.B);
  // muzzle
  s.poly([[19, 13], [27, 16], [19, 18.5]], C.W);
  s.ellipse(18, 17, 3, 1.8, C.W);

  if (outfit === 'winter') {
    s.rect(11, 19, 11, 2, C.TL);
    s.poly([[12, 19], [6, 22], [7, 25], [13, 21]], C.TL); // cozy scarf
  }

  s.shade();
  // face details (sly)
  s.set(27, 16, C.K);
  s.set(26, 16, C.K);
  // sly eyes
  s.set(13, 12, C.K);
  s.set(14, 13, C.K);
  s.set(15, 13, C.K);
  s.set(16, 13, C.K);
  s.set(15, 14, C.Y);
  s.set(16, 14, C.K);
  s.set(19, 13, C.K);
  s.set(20, 13, C.K);
  s.set(21, 12, C.K);
  s.set(22, 11, C.K);
  s.set(19, 14, C.Y);
  s.set(20, 14, C.K);
  // smirk
  s.set(21, 18, C.K);
  s.set(22, 18, C.K);
  s.set(23, 17, C.K);

  // hats & visors
  if (outfit === 'pirate') {
    s.poly([[8, 9], [16, 3], [24, 9]], C.NV);
    s.rect(9, 8, 14, 2, C.NV);
    s.rect(10, 8, 12, 1, C.GD);
    s.set(16, 6, C.W); // tiny skull/star badge
    // eyepatch on back eye
    s.rect(14, 12, 3, 3, C.K);
    s.line(11, 11, 18, 13, C.K);
  }
  if (outfit === 'wizard') {
    s.poly([[10, 9], [14, 0], [21, 9]], C.PU);
    s.rect(8, 8, 15, 2, C.PU);
    s.rect(11, 7, 9, 1, C.GD);
    s.set(15, 4, C.GD);
  }
  if (outfit === 'cyber') {
    s.rect(13, 12, 10, 3, C.MG);
    s.rect(15, 13, 6, 1, C.WH); // glowing visor shine
  }
  if (outfit === 'winter') {
    s.ellipse(16, 8, 6, 2.5, C.CB);
    s.rect(10, 9, 12, 2, C.W); // furry ear-flap trim
  }

  s.outline(outlineCol);
  return s;
}

function hamsyExpanded(outfit, outlineCol = C.K) {
  const s = new Spr(24, 24);
  // ears + round cute body
  s.ellipse(5.5, 5, 2, 2, C.G1);
  s.ellipse(18.5, 5, 2, 2, C.G1);
  s.ellipse(12, 15, 8, 7, C.G1);
  s.ellipse(12, 10.5, 7.5, 6, C.G1);
  s.ellipse(12, 13, 3.6, 2.4, C.CR);
  s.ellipse(12, 17, 5, 4, C.CR);

  if (outfit === 'sailor') {
    s.ellipse(12, 18, 7.2, 4.4, C.WH);
    s.rect(6, 17, 13, 1, C.SB);
    s.rect(6, 19, 13, 1, C.SB);
    s.poly([[9, 14], [15, 14], [12, 17]], C.RD); // cute bandana
  }
  if (outfit === 'alchemist') {
    s.ellipse(12, 18, 7.2, 4.6, C.PU);
    s.rect(9, 15, 7, 7, C.CR); // apron
    s.ellipse(18.5, 18, 2.2, 2.5, C.EM); // glowing green potion bottle
    s.rect(18, 15, 2, 1, C.BN);
  }
  if (outfit === 'astro') {
    s.ellipse(12, 18, 7.4, 4.6, C.WH);
    s.rect(8, 16, 9, 3, C.MN); // repulsor chest badge
    s.rect(6, 19, 13, 1, C.SL);
  }
  if (outfit === 'snow') {
    s.ellipse(12, 18, 7.8, 4.8, C.TL);
    s.rect(6, 17, 13, 1, C.WH);
    s.rect(11, 15, 2, 7, C.CB);
  }

  // paws + feet
  s.ellipse(8.5, 16, 1.3, 1, C.PK);
  s.ellipse(15.5, 16, 1.3, 1, C.PK);
  const footC = outfit === 'astro' ? C.SL : outfit === 'snow' ? C.CB : C.PK;
  s.rect(6, 21, 4, 2, footC);
  s.rect(14, 21, 4, 2, footC);

  s.shade();
  // cute face
  s.set(5, 4.5, C.PK);
  s.set(18, 4.5, C.PK);
  s.rect(8, 8.5, 2, 3, C.K);
  s.set(8, 8.5, C.WH);
  s.rect(15, 8.5, 2, 3, C.K);
  s.set(15, 8.5, C.WH);
  s.set(6, 11.5, C.PK);
  s.set(7, 11.5, C.PK);
  s.set(17, 11.5, C.PK);
  s.set(18, 11.5, C.PK);
  s.set(12, 11.5, C.PK);
  s.set(12, 12.5, C.K);
  s.set(11, 13.5, C.K);
  s.set(13, 13.5, C.K);

  // hats / helmets
  if (outfit === 'sailor') {
    s.rect(7, 2, 10, 3, C.WH);
    s.rect(7, 4, 10, 1, C.SB);
    s.set(12, 3, C.GD);
  }
  if (outfit === 'alchemist') {
    // oversized cute round glasses
    s.rect(7, 8, 4, 1, C.GD);
    s.rect(7, 11, 4, 1, C.GD);
    s.rect(14, 8, 4, 1, C.GD);
    s.rect(14, 11, 4, 1, C.GD);
    s.rect(11, 9, 3, 1, C.GD);
  }
  if (outfit === 'astro') {
    // subtle translucent glass dome rim
    for (let a = 0; a < 360; a += 12) {
      const rx = 12 + Math.cos((a * Math.PI) / 180) * 9.2;
      const ry = 10 + Math.sin((a * Math.PI) / 180) * 7.8;
      if (ry <= 15) s.set(rx, ry, C.GL);
    }
    s.set(7, 5, C.WH);
    s.set(8, 4, C.WH); // glass glint
  }
  if (outfit === 'snow') {
    s.ellipse(12, 4.5, 7, 2.8, C.CB);
    s.rect(5, 5, 14, 2, C.WH);
    s.ellipse(12, 1.5, 2, 1.5, C.WH); // pom-pom!
  }

  s.outline(outlineCol);
  return s;
}

// ---------- COMMON ENEMY BOSS: BARON CORVUS (Clockwork Magpie Collector, 40x46) ----------
function baronCorvus() {
  const s = new Spr(40, 46);
  // royal crimson velvet cape billowing behind
  s.poly([[8, 18], [32, 18], [37, 41], [3, 41]], C.RD);
  s.rect(5, 39, 30, 2, C.GD); // gold cape hem
  // feathered torso + brass breastplate
  s.ellipse(20, 28, 8.5, 10, C.CRW);
  s.ellipse(20, 29, 5, 7, C.W); // magpie white belly
  s.rect(15, 22, 10, 3, C.BRS);
  s.set(20, 23, C.CY); // glowing core gem
  // mechanical brass claws/legs
  s.rect(15, 38, 2, 5, C.BRS);
  s.rect(23, 38, 2, 5, C.BRS);
  s.rect(13, 43, 6, 1, C.GD);
  s.rect(21, 43, 6, 1, C.GD);
  // dramatic wings (one holding brass gear staff)
  s.poly([[11, 20], [3, 28], [9, 34], [14, 26]], C.CRW2);
  s.poly([[29, 20], [36, 26], [31, 33], [26, 26]], C.CRW2);
  // clockwork gear staff
  s.line(35, 12, 35, 42, C.BRS);
  s.ellipse(35, 11, 3.5, 3.5, C.GD);
  s.ellipse(35, 11, 1.5, 1.5, C.CY);
  // head + sharp beak
  s.ellipse(20, 14, 6.5, 5.5, C.CRW);
  s.poly([[14, 13], [5, 15.5], [14, 17]], C.BRS); // sharp golden-brass beak
  // crooked tall brass-banded crown top-hat
  s.rect(14, 2, 12, 8, C.DK);
  s.rect(14, 7, 12, 2, C.GD);
  s.rect(11, 9, 18, 2, C.DK);
  s.set(17, 4, C.GD);
  s.set(20, 3, C.GD);
  s.set(23, 4, C.GD);

  s.shade();
  // menacing glowing eyes + clockwork monocle
  s.rect(15, 12, 3, 2, C.Y);
  s.set(15, 12, C.K); // angry brow
  s.ellipse(22, 13, 2.2, 2.2, C.GD);
  s.ellipse(22, 13, 1.2, 1.2, C.MG); // glowing magenta monocle
  s.outline(C.K);
  return s;
}

function panel(opt) {
  const W = 72,
    H = 52,
    img = new Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = y / H;
      const band = t > 0.55 || (t > 0.45 && (x + y) % 2 === 0);
      img[y * W + x] = band ? opt.sky2 : opt.sky1;
    }
  opt.deco?.(img, W, H);
  const groundY = 44;
  for (let y = groundY; y < H; y++)
    for (let x = 0; x < W; x++) {
      let c = y < groundY + 2 ? opt.top : opt.soil;
      if (y === groundY && x % 5 === 0) c = opt.topLight;
      if (y > groundY + 3 && (x * 7 + y * 3) % 11 === 0) c = opt.soilDot;
      img[y * W + x] = c;
    }
  const blit = (s, ox, oy) => {
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const c = s.get(x, y);
        if (c && oy + y >= 0 && oy + y < H && ox + x >= 0 && ox + x < W)
          img[(oy + y) * W + ox + x] = c;
      }
  };
  const f = foxyExpanded(opt.fox, opt.outline),
    h = hamsyExpanded(opt.ham, opt.outline);
  blit(f, 8, groundY - 37);
  blit(h, 42, groundY - 23);
  return { W, H, img };
}

const OPTIONS_V2 = [
  {
    id: 'P5_sky_pirates',
    fox: 'pirate',
    ham: 'sailor',
    sky1: '#f08a5d',
    sky2: '#ffd384',
    top: '#a86b3a',
    topLight: '#d49456',
    soil: '#6e4328',
    soilDot: '#4d2d1a',
    deco: (img, W) => {
      // fluffy sunset clouds + brass airship railing
      for (const [cx, cy, rx, ry] of [
        [14, 12, 10, 4],
        [56, 16, 12, 5],
      ])
        for (let y = 0; y < 38; y++)
          for (let x = 0; x < W; x++)
            if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
              img[y * W + x] = '#fff3dc';
      for (let x = 0; x < W; x++) {
        img[39 * W + x] = '#d49a3a';
        if (x % 9 === 0) for (let y = 39; y < 44; y++) img[y * W + x] = '#8a5a2a';
      }
    },
  },
  {
    id: 'P6_magic_alchemy',
    fox: 'wizard',
    ham: 'alchemist',
    sky1: '#23163b',
    sky2: '#372459',
    top: '#6e588c',
    topLight: '#947eb5',
    soil: '#3a2b52',
    soilDot: '#261a38',
    deco: (img, W) => {
      // library shelves + floating candles
      for (let x = 2; x < W - 2; x += 14)
        for (let y = 10; y < 44; y++) img[y * W + x] = '#4a3266';
      for (const [cx, cy] of [
        [18, 10],
        [44, 8],
        [62, 14],
      ]) {
        img[cy * W + cx] = '#ffcc33';
        img[(cy - 1) * W + cx] = '#fff3dc';
        img[(cy + 1) * W + cx] = '#f7f0e3';
        img[(cy + 2) * W + cx] = '#f7f0e3';
      }
    },
  },
  {
    id: 'P7_polarity_lab',
    fox: 'cyber',
    ham: 'astro',
    sky1: '#0d1326',
    sky2: '#172240',
    top: '#4ff2c2',
    topLight: '#b8f4ff',
    soil: '#243052',
    soilDot: '#ff4da6',
    deco: (img, W) => {
      // neon grid + glowing polarity coils
      for (let y = 6; y < 44; y += 8)
        for (let x = 0; x < W; x++) img[y * W + x] = '#1f2f57';
      for (let x = 8; x < W; x += 12)
        for (let y = 0; y < 44; y++) img[y * W + x] = '#1f2f57';
      for (let y = 10; y < 44; y++) {
        img[y * W + 62] = y % 3 === 0 ? '#ff4da6' : '#3a4a78';
        img[y * W + 63] = y % 3 === 0 ? '#4ff2c2' : '#3a4a78';
      }
    },
  },
  {
    id: 'P8_winter_cabin',
    fox: 'winter',
    ham: 'snow',
    outline: '#2b2442',
    sky1: '#2a406e',
    sky2: '#5c82b8',
    top: '#eef8ff',
    topLight: '#ffffff',
    soil: '#7aa4cc',
    soilDot: '#557da8',
    deco: (img, W) => {
      // snowy pine mountain + falling snow + warm lantern
      for (let y = 18; y < 44; y++)
        for (let x = 0; x < W; x++)
          if (Math.abs(x - 58) < (y - 18) * 0.7)
            img[y * W + x] = y < 26 ? '#eef8ff' : '#3f638f';
      for (const [sx, sy] of [
        [10, 8],
        [24, 14],
        [38, 6],
        [50, 12],
        [66, 9],
        [16, 26],
        [44, 22],
      ])
        img[sy * W + sx] = '#ffffff';
      // lantern post
      for (let y = 26; y < 44; y++) img[y * W + 66] = '#5a3a28';
      img[25 * W + 66] = '#ffcc33';
      img[25 * W + 65] = '#ff9933';
      img[25 * W + 67] = '#ff9933';
    },
  },
];

function hex(c) {
  return [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16),
  ];
}
function png(file, W, H, img, scale) {
  const w = W * scale,
    h = H * scale,
    raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const c = img[Math.floor(y / scale) * W + Math.floor(x / scale)];
      const o = y * (w * 4 + 1) + 1 + x * 4;
      if (c) {
        const [r, g, b] = hex(c);
        raw[o] = r;
        raw[o + 1] = g;
        raw[o + 2] = b;
        raw[o + 3] = 255;
      }
    }
  }
  const chunk = (t, d) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(t), d]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

const panels = OPTIONS_V2.map((o) => {
  const p = panel(o);
  png(path.join(OUT, `${o.id}.png`), p.W, p.H, p.img, 8);
  return p;
});

const gap = 2;
const BW = panels[0].W * 2 + gap * 3;
const BH = panels[0].H * 2 + gap * 3;
const board = new Array(BW * BH).fill('#16131c');
panels.forEach((p, i) => {
  const ox = gap + (i % 2) * (p.W + gap);
  const oy = gap + Math.floor(i / 2) * (p.H + gap);
  for (let y = 0; y < p.H; y++)
    for (let x = 0; x < p.W; x++)
      board[(oy + y) * BW + ox + x] = p.img[y * p.W + x];
});
png(path.join(OUT, 'pixel_options_board_v2.png'), BW, BH, board, 6);

// Save 1x game-ready sprites for P5-P8
for (const o of OPTIONS_V2) {
  const f = foxyExpanded(o.fox, o.outline);
  const h = hamsyExpanded(o.ham, o.outline);
  png(path.join(OUT, `sprite_foxy_${o.fox}.png`), f.w, f.h, f.p, 1);
  png(path.join(OUT, `sprite_hamsy_${o.ham}.png`), h.w, h.h, h.p, 1);
}

// Save villain sprite (1x + 8x preview card)
const boss = baronCorvus();
png(path.join(OUT, 'sprite_boss_baron_corvus.png'), boss.w, boss.h, boss.p, 1);
const VW = 72,
  VH = 54,
  vimg = new Array(VW * VH).fill('#1b1429');
for (let y = 0; y < VH; y++)
  for (let x = 0; x < VW; x++)
    if ((x - 36) ** 2 + (y - 24) ** 2 < 260) vimg[y * VW + x] = '#2c1e45';
for (let y = 0; y < boss.h; y++)
  for (let x = 0; x < boss.w; x++) {
    const c = boss.get(x, y);
    if (c) vimg[(4 + y) * VW + (16 + x)] = c;
  }
png(path.join(OUT, 'villain_baron_corvus.png'), VW, VH, vimg, 7);

console.log('generated P5-P8 + Baron Corvus sprites successfully');
