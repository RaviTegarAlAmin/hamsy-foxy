// Canonical TRUE pixel-art sprite generator for Hamsy & Foxy (v4 — Bipedal Sly Foxy + Sturdy Mechanic Hamsy).
// - Foxy (36x42): Humanized, bipedal, SLY rogue fox (walks on two legs!), narrow half-lidded eyes,
//   crooked smirk, flowing teal neckerchief, dark leather rogue vest & belt, bushy white-tipped tail.
//   Poses: idle, run, leap
// - Hamsy (30x30): Cute yet sturdy/reliable mechanic hamster, brass forehead goggles, utility harness,
//   acorn backpack that doubles as an Acorn Nut-Jetpack, brass wrench, and compact Ball Roll.
//   Poses: idle, jetpack, roll
// Usage: node design/pixel/generate_canonical_sprites.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.dirname(fileURLToPath(import.meta.url));

const C = {
  K: '#26181c',   // warm dark ink outline
  // Foxy
  O: '#e86f2c',   // fox vibrant orange
  O2: '#ff944d',  // fox highlight
  W: '#fff4e0',   // cream/white fur
  B: '#3e231d',   // dark brown boots/ear tips/gloves
  VS: '#4f3a32',  // rogue leather vest
  VS2: '#6e5246', // vest highlight
  TL: '#1e9a8a',  // signature teal neckerchief
  TL2: '#3cc7b2', // teal highlight
  Y: '#ffbe33',   // sly amber eye / brass buckle
  // Hamsy
  G1: '#f0be67',  // warm golden fur
  G2: '#ffd98a',  // golden highlight
  CR: '#fff6e4',  // cream belly/muzzle
  PK: '#f298a8',  // rosy cheek / paws
  BR: '#6e4023',  // leather harness / acorn cap
  AC: '#a36535',  // acorn pack shell
  BRS: '#d99e32', // brass goggles / wrench
  GLS: '#78d8d0', // goggle glass teal
  SL: '#94a6bd',  // steel wrench / nozzle
  FL1: '#ff6624', // jetpack flame outer
  FL2: '#ffe45c', // jetpack flame core
  WH: '#ffffff',
};

const SHADE = {
  '#e86f2c': '#bd4a1c',
  '#fff4e0': '#e0cdb0',
  '#4f3a32': '#362620',
  '#1e9a8a': '#126b62',
  '#f0be67': '#c9913b',
  '#fff6e4': '#e6d2b3',
  '#a36535': '#75431f',
  '#6e4023': '#4a2914',
  '#d99e32': '#a36d1a',
  '#94a6bd': '#65758c',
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
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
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
  outline(col = C.K) {
    const q = this.p.slice();
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx, y + dy)))
          q[y * this.w + x] = col;
      }
    this.p = q;
  }
}

// ---------- FOXY (36x42): Humanized bipedal SLY rogue fox + teal scarf + leather vest ----------
function drawFoxy(pose = 'idle') {
  const s = new Spr(36, 42);
  const leanX = pose === 'run' ? 2 : pose === 'leap' ? 1 : 0;
  const dy = pose === 'leap' ? -2 : 0;

  // Big bushy orange tail with cream tip sweeping behind bipedal body
  if (pose === 'run') {
    s.ellipse(11, 30, 5, 3.2, C.O);
    s.ellipse(6, 28, 4.5, 3, C.O);
    s.ellipse(3.5, 26.5, 2.8, 2.4, C.W);
  } else {
    s.ellipse(12, 31 + dy, 4.5, 4, C.O);
    s.ellipse(7.5, 27 + dy, 4.2, 4.8, C.O);
    s.ellipse(5, 21.5 + dy, 3.6, 3.8, C.O);
    s.ellipse(4.5, 17.5 + dy, 3, 2.8, C.W);
  }

  // Bipedal agile legs & dark rogue boots
  if (pose === 'idle') {
    s.rect(15, 32, 3, 5, C.O);
    s.rect(20, 32, 3, 5, C.O);
    s.rect(15, 36, 4, 4, C.B);
    s.rect(20, 36, 4, 4, C.B);
  } else if (pose === 'run') {
    // energetic bipedal sprint stride
    s.line(16, 32, 10, 38, C.O); s.line(17, 32, 11, 38, C.O);
    s.rect(9, 37, 4, 3, C.B);
    s.line(21, 32, 27, 37, C.O); s.line(22, 32, 28, 37, C.O);
    s.rect(26, 36, 4, 3, C.B);
  } else {
    // acrobatic bipedal jump/dash pose
    s.line(16, 30, 12, 36, C.O); s.line(17, 30, 13, 36, C.O);
    s.rect(11, 35, 3, 3, C.B);
    s.line(21, 30, 26, 33, C.O); s.line(22, 30, 27, 33, C.O);
    s.rect(26, 32, 3, 3, C.B);
  }

  // Lean humanized torso + cream chest fur + rogue leather vest & brass belt
  const tx = 18 + leanX;
  const ty = 26 + dy;
  s.ellipse(tx, ty, 5, 6.5, C.O);
  s.ellipse(tx + 1.5, ty + 0.5, 2.4, 4.8, C.W);
  // fitted rogue vest (open at front so white fur shows!)
  s.poly([[tx - 5, ty - 5], [tx - 1, ty - 5], [tx - 1, ty + 6], [tx - 5, ty + 6]], C.VS);
  s.poly([[tx + 2, ty - 5], [tx + 5, ty - 5], [tx + 5, ty + 6], [tx + 2, ty + 6]], C.VS);
  // utility belt with brass buckle
  s.rect(tx - 5, ty + 4, 11, 2, C.B);
  s.rect(tx, ty + 4, 3, 2, C.Y);

  // Arms (humanized bipedal poses!)
  if (pose === 'idle') {
    // back arm cockily on hip
    s.line(tx - 4, ty - 3, tx - 7, ty + 1, C.O);
    s.line(tx - 7, ty + 1, tx - 4, ty + 4, C.O);
    s.rect(tx - 5, ty + 3, 2, 2, C.B);
    // front arm relaxed with fingerless glove
    s.rect(tx + 4, ty - 3, 2, 6, C.O);
    s.rect(tx + 4, ty + 2, 2, 2, C.B);
  } else if (pose === 'run') {
    s.line(tx - 4, ty - 3, tx - 9, ty + 1, C.O);
    s.rect(tx - 10, ty + 1, 2, 2, C.B);
    s.line(tx + 4, ty - 3, tx + 9, ty, C.O);
    s.rect(tx + 9, ty, 2, 2, C.B);
  } else {
    // leap/dash arm reaching forward
    s.line(tx - 4, ty - 3, tx - 8, ty - 1, C.O);
    s.rect(tx - 9, ty - 1, 2, 2, C.B);
    s.line(tx + 4, ty - 3, tx + 10, ty - 6, C.O);
    s.rect(tx + 10, ty - 7, 2, 2, C.B);
  }

  // Head + pointy dark-tipped ears + sharp fox muzzle
  const hx = 19 + leanX;
  const hy = 13 + dy;
  s.ellipse(hx, hy, 6.2, 5.2, C.O);
  s.poly([[hx - 6, hy - 1], [hx - 5, hy - 10], [hx - 1, hy - 3]], C.O);
  s.poly([[hx - 5.2, hy - 5], [hx - 5, hy - 10], [hx - 2.6, hy - 5]], C.B);
  s.poly([[hx + 1, hy - 3], [hx + 5, hy - 10], [hx + 6, hy - 1]], C.O);
  s.poly([[hx + 2.8, hy - 5], [hx + 5, hy - 10], [hx + 5.2, hy - 5]], C.B);
  // cream cheeks & pointed snout
  s.poly([[hx + 2, hy - 1], [hx + 11, hy + 2], [hx + 2, hy + 4.8]], C.W);
  s.ellipse(hx + 1, hy + 3, 4.5, 2, C.W);

  // Flowing Teal Neckerchief / Scarf around neck!
  const sy = hy + 5;
  s.rect(hx - 5, sy, 10, 3, C.TL);
  s.poly([
    [hx - 5, sy + 1],
    [hx - 13, sy - (pose === 'idle' ? 0 : 2)],
    [hx - 11, sy + 4],
    [hx - 4, sy + 3],
  ], C.TL);
  s.rect(hx + 2, sy + 2, 3, 2, C.TL2); // knot highlight

  s.shade();

  // EXTRA SLY FACE: slanted brows, heavy half-lidded eyes, golden glance, cheeky crooked smirk!
  s.set(hx + 11, hy + 2, C.K);
  s.set(hx + 10, hy + 2, C.K);
  // back sly eye (slanted down toward center)
  s.line(hx - 3, hy - 2, hx, hy - 1, C.K); // slanted cunning brow
  s.rect(hx - 2, hy - 1, 3, 1, C.K);      // heavy half-lid
  s.set(hx - 1, hy, C.Y);
  s.set(hx, hy, C.K);
  // front sly eye (cocky raised outer brow!)
  s.set(hx + 3, hy - 1, C.K);
  s.set(hx + 4, hy - 1, C.K);
  s.set(hx + 5, hy - 2, C.K);
  s.set(hx + 6, hy - 3, C.K); // raised eyebrow arch!
  s.set(hx + 3, hy, C.Y);
  s.set(hx + 4, hy, C.K);
  s.set(hx + 2, hy, C.WH);
  // crooked confident smirk
  s.set(hx + 5, hy + 4, C.K);
  s.set(hx + 6, hy + 4, C.K);
  s.set(hx + 7, hy + 3, C.K);
  s.set(hx + 8, hy + 2, C.K);

  s.outline(C.K);
  return s;
}

// ---------- HAMSY (30x30): Cute, sturdy, reliable mechanic hamster + Acorn Pack / Nut-Jetpack ----------
function drawHamsy(pose = 'idle') {
  const s = new Spr(30, 30);

  if (pose === 'roll') {
    s.ellipse(15, 16, 9, 9, C.G1);
    s.ellipse(18, 17, 5, 5.5, C.CR);
    s.ellipse(13, 11, 4, 2, C.G2);
    s.ellipse(17, 10, 1.8, 1.5, C.G1);
    s.ellipse(22, 13, 1.5, 1.5, C.G1);
    s.shade();
    s.set(17, 10, C.PK);
    s.set(18, 15, C.K); s.set(19, 14, C.K);
    s.set(22, 16, C.K); s.set(21, 15, C.K);
    s.set(20, 17, C.PK);
    s.set(14, 21, C.PK); s.set(15, 21, C.PK);
    s.outline(C.K);
    return s;
  }

  const dy = pose === 'jetpack' ? -3 : 0;

  // Acorn Backpack (doubles as Nut-Jetpack!)
  s.ellipse(7, 16 + dy, 4.5, 5.5, C.AC);
  s.ellipse(7, 12 + dy, 4.8, 2.4, C.BR);
  s.rect(6, 9 + dy, 2, 2, C.BR);
  s.rect(5, 20 + dy, 4, 2, C.SL);
  s.set(6, 15 + dy, C.BRS); s.set(8, 15 + dy, C.BRS);

  if (pose === 'jetpack') {
    s.poly([[4, 22 + dy], [9, 22 + dy], [6, 29], [5, 26]], C.FL1);
    s.poly([[5, 22 + dy], [8, 22 + dy], [6.5, 27]], C.FL2);
    s.set(6, 23 + dy, C.WH);
  }

  // Sturdy, strong chubby body & head
  s.ellipse(14, 6 + dy, 2.2, 2.2, C.G1);
  s.ellipse(21, 6 + dy, 2.2, 2.2, C.G1);
  s.ellipse(17, 18 + dy, 8.2, 7.8, C.G1);
  s.ellipse(17.5, 11.5 + dy, 7.5, 6.2, C.G1);
  s.ellipse(19.5, 18.5 + dy, 5.2, 5.5, C.CR);
  s.ellipse(19.5, 13 + dy, 4.2, 2.8, C.CR);

  // Mechanic leather harness straps + brass tool belt
  s.line(12, 14 + dy, 14, 21 + dy, C.BR);
  s.line(13, 14 + dy, 15, 21 + dy, C.BR);
  s.line(22, 14 + dy, 22, 21 + dy, C.BR);
  s.rect(10, 20 + dy, 14, 2, C.BR);
  s.rect(17, 20 + dy, 3, 2, C.BRS);

  const footY = pose === 'jetpack' ? 25 + dy : 25;
  s.rect(11, footY, 4, 2, C.PK);
  s.rect(19, footY, 4, 2, C.PK);

  s.ellipse(14, 17.5 + dy, 2, 1.5, C.G1);
  s.ellipse(23, 17 + dy, 2, 1.5, C.G1);

  if (pose === 'idle') {
    s.line(23, 17, 27, 11, C.SL);
    s.line(24, 17, 28, 11, C.SL);
    s.ellipse(27.5, 10, 2.2, 2.2, C.BRS);
    s.set(28, 9, null);
  }

  s.shade();
  s.set(14, 6 + dy, C.PK);
  s.set(21, 6 + dy, C.PK);
  s.rect(15, 10 + dy, 2, 3, C.K); s.set(15, 10 + dy, C.WH);
  s.rect(21, 10 + dy, 2, 3, C.K); s.set(21, 10 + dy, C.WH);
  s.rect(12, 13 + dy, 2, 1, C.PK);
  s.rect(23, 13 + dy, 2, 1, C.PK);
  s.set(19, 12 + dy, C.PK);
  s.set(18, 13 + dy, C.K); s.set(19, 13 + dy, C.K); s.set(20, 13 + dy, C.K);

  // Brass Mechanic Goggles
  s.rect(12, 6 + dy, 12, 2, C.BR);
  for (const gx of [15.5, 20.5]) {
    s.ellipse(gx, 6.5 + dy, 2.4, 2.2, C.BRS);
    s.ellipse(gx, 6.5 + dy, 1.3, 1.2, C.GLS);
    s.set(gx - 1, 6 + dy, C.WH);
  }

  s.outline(C.K);
  return s;
}

// ---------- PNG Writer ----------
function hex(c) {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}
function png(file, W, H, img, scale) {
  const w = W * scale, h = H * scale, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const c = img[Math.floor(y / scale) * W + Math.floor(x / scale)];
      const o = y * (w * 4 + 1) + 1 + x * 4;
      if (c) {
        const [r, g, b] = hex(c);
        raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255;
      }
    }
  }
  const chunk = (t, d) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(t), d]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

const foxyIdle = drawFoxy('idle');
const foxyRun = drawFoxy('run');
const foxyLeap = drawFoxy('leap');
const hamsyIdle = drawHamsy('idle');
const hamsyJetpack = drawHamsy('jetpack');
const hamsyRoll = drawHamsy('roll');

png(path.join(OUT, 'canonical_foxy_idle.png'), foxyIdle.w, foxyIdle.h, foxyIdle.p, 1);
png(path.join(OUT, 'canonical_foxy_run.png'), foxyRun.w, foxyRun.h, foxyRun.p, 1);
png(path.join(OUT, 'canonical_foxy_leap.png'), foxyLeap.w, foxyLeap.h, foxyLeap.p, 1);
png(path.join(OUT, 'canonical_hamsy_idle.png'), hamsyIdle.w, hamsyIdle.h, hamsyIdle.p, 1);
png(path.join(OUT, 'canonical_hamsy_jetpack.png'), hamsyJetpack.w, hamsyJetpack.h, hamsyJetpack.p, 1);
png(path.join(OUT, 'canonical_hamsy_roll.png'), hamsyRoll.w, hamsyRoll.h, hamsyRoll.p, 1);

// Combined showcase strip
const W = 160, H = 92;
const img = new Array(W * H).fill('#f6efe2');
for (let y = 82; y < H; y++)
  for (let x = 0; x < W; x++)
    img[y * W + x] = y < 84 ? '#5ea64e' : (x * 5 + y * 3) % 13 === 0 ? '#5c3c26' : '#7a5035';

const blit = (spr, ox, oy) => {
  for (let y = 0; y < spr.h; y++)
    for (let x = 0; x < spr.w; x++) {
      const c = spr.get(x, y);
      if (c && ox + x >= 0 && ox + x < W && oy + y >= 0 && oy + y < H)
        img[(oy + y) * W + ox + x] = c;
    }
};

// Top row: Bipedal Sly Foxy (idle, run, leap)
blit(foxyIdle, 14, 4);
blit(foxyRun, 64, 4);
blit(foxyLeap, 114, 4);
// Bottom row: Sturdy Mechanic Hamsy (wrench, Acorn Nut-Jetpack, roll)
blit(hamsyIdle, 18, 54);
blit(hamsyJetpack, 66, 50);
blit(hamsyRoll, 114, 56);

png(path.join(OUT, 'canonical_sprites_strip.png'), W, H, img, 6);
console.log('generated bipedal sly Foxy + mechanic Hamsy canonical sprites');
