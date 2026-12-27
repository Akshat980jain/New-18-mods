/**
 * Generates high-detail, Faithful-style shaded Minecraft pixel-art PNG textures
 * directly inside mod/src/main/resources/assets/villagerrelations/.
 *
 * Uses smooth hue-shifted shading ramps, value-noise fabric/skin texture (no harsh
 * salt-and-pepper noise), soft cheek blush radial falloff, layered glossy eyes,
 * sculpted hair/bows/floral crowns, and beveled 32x32 block & item art.
 *
 * Zero external dependencies (Node built-in fs, path, zlib).
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// ---------------- Pure PNG RGBA Writer ----------------
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------- Color & Smooth Noise Utilities ----------------
type RGB = [number, number, number];
type RGBA = [number, number, number, number];

function clamp(v: number, lo = 0, hi = 255): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const tt = Math.max(0, Math.min(1, t));
  return [clamp(lerp(a[0], b[0], tt)), clamp(lerp(a[1], b[1], tt)), clamp(lerp(a[2], b[2], tt))];
}

/** Hue-shifted shading ramp: shadows pull slightly warmer/plum, highlights lift warmer cream */
function ramp(hex: string, amount: number): RGB {
  const [r, g, b] = hexToRgb(hex);
  if (amount >= 0) {
    return [
      clamp(r + amount * 1.05),
      clamp(g + amount * 0.96),
      clamp(b + amount * 0.78),
    ];
  }
  return [
    clamp(r + amount * 0.88),
    clamp(g + amount * 1.04),
    clamp(b + amount * 0.92),
  ];
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth organic bilinear value noise (-0.5 .. +0.5) for painterly pixel clusters */
function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) - 0.5;
}

function fbm(x: number, y: number, scale: number, seed: number): number {
  return smoothNoise(x, y, scale, seed) * 0.65 + smoothNoise(x, y, scale * 0.5, seed + 37) * 0.35;
}

class PixelCanvas {
  width: number;
  height: number;
  data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  set(x: number, y: number, col: string | RGB | RGBA, alpha = 255) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    let r: number, g: number, b: number, a: number;
    if (typeof col === 'string') {
      [r, g, b] = hexToRgb(col);
      a = alpha;
    } else if (col.length === 4) {
      [r, g, b, a] = col;
    } else {
      [r, g, b] = col;
      a = alpha;
    }
    const idx = (iy * this.width + ix) * 4;
    if (a >= 255) {
      this.data[idx] = clamp(r);
      this.data[idx + 1] = clamp(g);
      this.data[idx + 2] = clamp(b);
      this.data[idx + 3] = 255;
    } else if (a <= 0) {
      this.data[idx + 3] = 0;
    } else {
      const sa = a / 255;
      const da = this.data[idx + 3] / 255;
      const oa = sa + da * (1 - sa);
      this.data[idx] = clamp((r * sa + this.data[idx] * da * (1 - sa)) / oa);
      this.data[idx + 1] = clamp((g * sa + this.data[idx + 1] * da * (1 - sa)) / oa);
      this.data[idx + 2] = clamp((b * sa + this.data[idx + 2] * da * (1 - sa)) / oa);
      this.data[idx + 3] = clamp(oa * 255);
    }
  }

  clearRect(x: number, y: number, w: number, h: number) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const ix = Math.floor(x + dx);
        const iy = Math.floor(y + dy);
        if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) continue;
        const idx = (iy * this.width + ix) * 4;
        this.data[idx] = 0;
        this.data[idx + 1] = 0;
        this.data[idx + 2] = 0;
        this.data[idx + 3] = 0;
      }
    }
  }

  rect(x: number, y: number, w: number, h: number, col: string | RGB | RGBA, alpha = 255) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) this.set(x + dx, y + dy, col, alpha);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, col: string | RGB, maxAlpha = 255, soft = false) {
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (d <= 1) {
          const a = soft ? Math.round(maxAlpha * (1 - d * d)) : maxAlpha;
          if (a > 0) this.set(x, y, col, a);
        }
      }
    }
  }

  shadedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    baseHex: string,
    seed: number,
    opts?: { scale?: number; variance?: number; aoEdges?: number; topLight?: number; quantize?: number }
  ) {
    const scale = opts?.scale ?? 4;
    const variance = opts?.variance ?? 26;
    const aoEdges = opts?.aoEdges ?? 16;
    const topLight = opts?.topLight ?? 12;
    const quantize = opts?.quantize ?? 6;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        let delta = fbm(dx + x, dy + y, scale, seed) * variance;
        const vy = dy / Math.max(1, h - 1);
        delta += (0.5 - vy) * topLight;
        const edgeDist = Math.min(dx, dy, w - 1 - dx, h - 1 - dy);
        if (edgeDist === 0) delta -= aoEdges;
        else if (edgeDist === 1) delta -= aoEdges * 0.4;
        if (quantize > 0) delta = Math.round(delta / quantize) * quantize;
        this.set(x + dx, y + dy, ramp(baseHex, delta));
      }
    }
  }

  woodPlank(x: number, y: number, w: number, h: number, baseHex: string, seed: number, vertical = false) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const u = vertical ? dy : dx;
        const v = vertical ? dx : dy;
        const wave = Math.sin((u + fbm(dx, dy, 5, seed) * 6) * 0.55) * 8;
        const grain = fbm(vertical ? dx * 2.4 : dx * 0.45, vertical ? dy * 0.45 : dy * 2.4, 3.2, seed + 13) * 32;
        const knotDist = Math.hypot((u - (vertical ? h : w) * 0.35), (v - (vertical ? w : h) * 0.6) * 1.8);
        const knot = knotDist < 2.2 ? -24 : knotDist < 3.6 ? -10 : 0;
        const delta = Math.round((wave + grain + knot) / 6) * 6;
        this.set(x + dx, y + dy, ramp(baseHex, delta));
      }
    }
  }

  save(relPath: string) {
    const full = path.resolve(relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, encodePng(this.width, this.height, this.data));
  }
}

const ROOT = 'mod/src/main/resources/assets/villagerrelations';

// ---------------- 1. High-Detail 32x32 Block Textures ----------------
function genAltarStandTop() {
  const c = new PixelCanvas(32, 32);
  // Carved beveled oak border with knots
  c.woodPlank(0, 0, 32, 32, '#7D5432', 1101);
  // Outer bevel highlight & lower shadow
  c.rect(0, 0, 32, 1, ramp('#7D5432', 36));
  c.rect(0, 0, 1, 32, ramp('#7D5432', 24));
  c.rect(0, 31, 32, 1, ramp('#7D5432', -38));
  c.rect(31, 0, 1, 32, ramp('#7D5432', -32));
  // Recessed inner AO groove around altar cloth
  c.rect(3, 3, 26, 26, '#3D2514');
  // Draped ivory linen altar cloth with subtle woven cross-hatch
  c.shadedRect(4, 4, 24, 24, '#F5F0E6', 1102, { scale: 5, variance: 14, aoEdges: 14, topLight: 10, quantize: 4 });
  for (let y = 5; y < 27; y++) {
    for (let x = 5; x < 27; x++) {
      if ((x + y) % 4 === 0 && (x % 2 === 0)) c.set(x, y, '#E6DECE', 70);
    }
  }
  // Ornate braided gold embroidery frame
  for (let i = 5; i <= 26; i++) {
    const gCol = i % 2 === 0 ? '#EAB308' : '#C68D18';
    c.set(i, 5, gCol);
    c.set(i, 6, i % 2 === 0 ? '#B47910' : '#D99E20');
    c.set(i, 26, gCol);
    c.set(i, 25, i % 2 === 0 ? '#9E680C' : '#C68D18');
    c.set(5, i, gCol);
    c.set(6, i, i % 2 === 0 ? '#B47910' : '#D99E20');
    c.set(26, i, gCol);
    c.set(25, i, i % 2 === 0 ? '#9E680C' : '#C68D18');
  }
  // Corner gold diamond rosettes
  for (const [cx, cy] of [[6, 6], [25, 6], [6, 25], [25, 25]]) {
    c.rect(cx - 1, cy - 1, 3, 3, '#CA8A04');
    c.set(cx, cy, '#FEF08A');
  }
  // Dimensional crimson velvet vow cross with gold inner lining
  c.rect(14, 9, 4, 14, '#78141E');
  c.rect(9, 14, 14, 4, '#78141E');
  c.rect(13, 8, 6, 16, '#EAB308');
  c.rect(8, 13, 16, 6, '#EAB308');
  c.rect(14, 9, 4, 14, '#B3212E');
  c.rect(9, 14, 14, 4, '#B3212E');
  c.shadedRect(14, 9, 4, 14, '#BE2634', 1103, { scale: 3, variance: 20, aoEdges: 16, topLight: 14, quantize: 4 });
  c.shadedRect(9, 14, 14, 4, '#BE2634', 1104, { scale: 3, variance: 20, aoEdges: 16, topLight: 14, quantize: 4 });
  c.rect(15, 15, 2, 2, '#FDE047'); // golden jewel center
  c.set(15, 15, '#FFFFFF');
  // Subtle melted wax drop near top-left & right candles
  c.ellipse(9, 9, 2, 1.5, '#FAF8F2');
  c.ellipse(23, 22, 1.8, 1.5, '#FAF8F2');
  c.save(`${ROOT}/textures/block/altar_stand_top.png`);
}

function genAltarStandSide() {
  const c = new PixelCanvas(32, 32);
  // Fluted carved oak pedestal with rich vertical grain
  c.woodPlank(0, 0, 32, 32, '#7B5330', 1105, true);
  // Recessed center paneling
  c.rect(3, 11, 26, 16, '#4E311B');
  c.woodPlank(4, 12, 24, 14, '#8A5F39', 1106, true);
  c.rect(4, 12, 24, 1, ramp('#8A5F39', -26));
  c.rect(4, 25, 24, 1, ramp('#8A5F39', 24));
  // Lower pedestal molding
  c.rect(0, 27, 32, 1, '#3D2513');
  c.woodPlank(0, 28, 32, 4, '#624024', 1107, false);
  c.rect(0, 28, 32, 1, ramp('#624024', 22));
  c.rect(0, 31, 32, 1, ramp('#624024', -28));
  // Soft drop shadow beneath draped altar cloth
  c.rect(0, 10, 32, 2, [30, 16, 8, 110]);
  // Draped ivory linen top overhang with vertical cloth folds
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 32; x++) {
      const fold = Math.sin(x * 0.85) * 10;
      const noise = fbm(x, y, 4, 1108) * 10;
      c.set(x, y, ramp('#F4EFE5', Math.round((fold + noise) / 4) * 4));
    }
  }
  // Ornate braided gold hem + scalloped crimson fringe tassels
  c.rect(0, 8, 32, 1, '#EAB308');
  c.rect(0, 9, 32, 1, '#A97310');
  for (let x = 0; x < 32; x++) {
    if (x % 4 < 3) {
      c.set(x, 10, x % 4 === 1 ? '#DC2626' : '#9F1D28');
      if (x % 4 === 1) c.set(x, 11, '#B91C1C');
    }
  }
  // Hanging center crimson velvet stole with embroidered gold cross & bottom fringe
  c.shadedRect(12, 0, 8, 19, '#9F1D28', 1109, { scale: 3, variance: 18, aoEdges: 20, topLight: 8, quantize: 4 });
  c.rect(11, 0, 1, 19, '#D99E20');
  c.rect(20, 0, 1, 19, '#D99E20');
  c.rect(12, 18, 8, 2, '#EAB308');
  // Gold cross on stole
  c.rect(15, 7, 2, 7, '#FACC15');
  c.rect(13, 9, 6, 2, '#FACC15');
  c.set(15, 9, '#FEF9C3');
  // Hanging tassel strands below stole
  for (let x = 11; x <= 20; x += 2) {
    c.rect(x, 20, 1, 2, '#EAB308');
    c.set(x, 22, '#92400E');
  }
  c.save(`${ROOT}/textures/block/altar_stand_side.png`);
}

function genCradleWood() {
  const c = new PixelCanvas(32, 32);
  // Rich carved oak rails + cozy pastel cream interior peek behind spindles
  c.shadedRect(0, 7, 32, 18, '#EFE6D2', 1201, { scale: 5, variance: 14, aoEdges: 10, topLight: 8, quantize: 4 });
  // Subtle crib shadow behind spindles
  c.rect(0, 7, 32, 3, [60, 38, 20, 110]);
  // Top rounded oak handrail
  c.woodPlank(0, 0, 32, 7, '#A87340', 1202);
  c.rect(0, 0, 32, 1, ramp('#A87340', 38));
  c.rect(0, 1, 32, 1, ramp('#A87340', 18));
  c.rect(0, 6, 32, 1, ramp('#A87340', -36));
  // Bottom carved oak base molding
  c.woodPlank(0, 25, 32, 7, '#9A6736', 1203);
  c.rect(0, 25, 32, 1, ramp('#9A6736', 24));
  c.rect(0, 30, 32, 1, ramp('#9A6736', -22));
  c.rect(0, 31, 32, 1, ramp('#9A6736', -42));
  // Vertical turned spindles with cylindrical shading
  for (let x = 2; x < 30; x += 4) {
    c.rect(x, 7, 1, 18, '#6D4625');
    c.rect(x + 1, 7, 1, 18, '#BA8650');
    c.rect(x + 2, 7, 1, 18, '#9A6838');
    // Subtle knob ring on spindle midpoint
    c.set(x + 1, 15, '#D29F68');
    c.set(x, 16, '#52341A');
  }
  // Thick corner posts
  for (const px of [0, 29]) {
    c.woodPlank(px, 0, 3, 32, '#7D512A', 1204 + px, true);
    c.rect(px, 0, 1, 32, ramp('#7D512A', 22));
    c.rect(px + 2, 0, 1, 32, ramp('#7D512A', -28));
  }
  // Carved & painted rose-heart medallion plaque on center front
  c.rect(11, 11, 10, 10, '#5A381D');
  c.woodPlank(12, 12, 8, 8, '#BE8A54', 1205);
  c.set(14, 14, '#F472B6'); c.set(15, 14, '#F9A8D4'); c.set(17, 14, '#F472B6'); c.set(18, 14, '#EC4899');
  c.rect(13, 15, 6, 1, '#F472B6'); c.set(14, 15, '#FCE7F3');
  c.rect(14, 16, 4, 1, '#EC4899');
  c.rect(15, 17, 2, 1, '#DB2777');
  // Brass corner pins on plaque
  c.set(12, 12, '#FACC15'); c.set(19, 12, '#FACC15');
  c.set(12, 19, '#CA8A04'); c.set(19, 19, '#CA8A04');
  c.save(`${ROOT}/textures/block/cradle_wood.png`);
}

function genRegistryBoardTop() {
  const c = new PixelCanvas(32, 32);
  // Rich mahogany lectern frame with brass corner brackets
  c.woodPlank(0, 0, 32, 32, '#5F3B20', 1301);
  c.rect(0, 0, 32, 1, ramp('#5F3B20', 28));
  c.rect(0, 31, 32, 1, ramp('#5F3B20', -34));
  for (const [bx, by] of [[0, 0], [28, 0], [0, 28], [28, 28]]) {
    c.rect(bx, by, 4, 4, '#C99626');
    c.set(bx + 1, by + 1, '#FEF08A');
  }
  // Drop shadow under open ledger book
  c.rect(3, 3, 27, 27, '#2E1A0D');
  // Leather cover lip peeking around pages
  c.rect(3, 3, 26, 26, '#6D1E2E');
  // Open cream parchment pages with gutter shadow curve
  for (let y = 4; y < 27; y++) {
    for (let x = 4; x < 28; x++) {
      const distCenter = Math.abs(x - 15.5);
      const gutterShadow = distCenter < 1 ? -34 : distCenter < 2.2 ? -18 : distCenter < 3.5 ? -8 : 0;
      const pageEdge = y === 26 ? -16 : 0;
      const n = fbm(x, y, 4, 1302) * 10;
      c.set(x, y, ramp('#F5EAC6', gutterShadow + pageEdge + n));
    }
  }
  // Left page: illuminated red 'V' initial + Resident Directory lines
  c.rect(6, 6, 3, 4, '#9F1239');
  c.set(7, 7, '#FDE047');
  c.rect(10, 6, 4, 1, '#5B4028');
  c.rect(10, 8, 3, 1, '#6E5035');
  for (const ly of [12, 15, 18, 21, 23]) {
    c.rect(6, ly, ly % 2 === 0 ? 7 : 6, 1, '#6E5035');
    c.set(6, ly, '#8B3A2B');
  }
  // Right page: Marriage Entries + ornate embossed crimson wax seal
  for (const ry of [6, 9, 12, 15]) {
    c.rect(18, ry, ry === 15 ? 6 : 8, 1, '#6E5035');
  }
  // Crimson ribbon bookmark draping out the bottom
  c.rect(15, 25, 2, 7, '#B91C1C');
  c.rect(15, 25, 1, 6, '#DC2626');
  c.set(15, 31, '#5F3B20'); // notched tail
  // Embossed wax seal
  c.ellipse(23, 21, 3.2, 3.2, '#7F1D1D');
  c.ellipse(23, 21, 2.3, 2.3, '#DC2626');
  c.set(22, 20, '#FCA5A5');
  c.set(23, 21, '#991B1B');
  c.save(`${ROOT}/textures/block/registry_board_top.png`);
}

function genRegistryBoardSide() {
  const c = new PixelCanvas(32, 32);
  c.woodPlank(0, 0, 32, 32, '#704929', 1303, true);
  c.rect(0, 0, 32, 1, ramp('#704929', 26));
  c.rect(0, 31, 32, 1, ramp('#704929', -32));
  // Recessed brass-framed notice plaque
  c.rect(3, 5, 26, 20, '#3D2513'); // AO
  c.rect(4, 6, 24, 18, '#B88928'); // brass bezel
  c.rect(4, 6, 24, 1, '#FDE047');
  c.rect(4, 23, 24, 1, '#784E0C');
  c.shadedRect(6, 8, 20, 14, '#F1E3B6', 1304, { scale: 4, variance: 14, aoEdges: 16, topLight: 8, quantize: 4 });
  // Brass corner pins
  for (const [px, py] of [[5, 7], [26, 7], [5, 22], [26, 22]]) c.set(px, py, '#FEF08A');
  // Pinned charter lines + tiny wax seal + green heart stamp
  c.rect(8, 10, 14, 1, '#7F1D1D');
  c.rect(8, 13, 10, 1, '#6B5236');
  c.rect(8, 16, 12, 1, '#6B5236');
  c.rect(8, 19, 8, 1, '#6B5236');
  c.ellipse(22, 18, 2.2, 2.2, '#B91C1C');
  c.set(21, 17, '#FCA5A5');
  c.save(`${ROOT}/textures/block/registry_board_side.png`);
}

// ---------------- 2. High-Detail 32x32 Item Textures ----------------
function drawWeddingRing32(
  file: string,
  metalDark: string,
  metalMid: string,
  metalHi: string,
  metalSpec: string,
  gem?: { dark: string; mid: string; bright: string; spec: string }
) {
  const c = new PixelCanvas(32, 32);
  const cx = 15.5;
  const cy = 17.5;
  // Sculpted 3D elliptical band with directional top-left specular lighting
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - cx) / 10.2;
      const dy = (y - cy) / 9.0;
      const r = Math.hypot(dx, dy);
      if (r >= 0.62 && r <= 1.0) {
        const isEdge = r < 0.7 || r > 0.92;
        if (isEdge) {
          c.set(x, y, metalDark);
        } else {
          // Light direction from top-left (-0.6, -0.8) + inner band shading
          const nx = dx / r;
          const ny = dy / r;
          const lit = (-nx * 0.55 - ny * 0.72) * 0.5 + 0.5;
          const tube = 1 - Math.abs((r - 0.81) / 0.11);
          const shadeVal = lit * 0.65 + tube * 0.35;
          if (shadeVal > 0.82) c.set(x, y, metalSpec);
          else if (shadeVal > 0.62) c.set(x, y, metalHi);
          else if (shadeVal > 0.38) c.set(x, y, metalMid);
          else c.set(x, y, metalDark);
        }
      }
    }
  }
  // Subtle lower warm bounce on inner bottom arc
  for (let x = 12; x <= 19; x++) {
    c.set(x, 24, metalHi);
  }
  if (gem) {
    // Prong-set multi-faceted crown diamond / jewel
    c.rect(11, 5, 10, 7, gem.dark);
    c.rect(12, 4, 8, 9, gem.dark);
    c.rect(13, 3, 6, 11, gem.dark);
    // Prong claws
    c.rect(11, 9, 2, 2, metalMid);
    c.rect(19, 9, 2, 2, metalDark);
    c.set(11, 8, metalSpec);
    c.set(20, 8, metalHi);
    // Faceted gem fill
    c.rect(13, 4, 6, 2, gem.bright);
    c.rect(12, 6, 8, 3, gem.mid);
    c.rect(13, 9, 6, 2, gem.dark);
    c.rect(14, 5, 3, 2, gem.spec);
    c.set(13, 6, gem.bright);
    c.set(18, 7, gem.bright);
    c.set(15, 10, gem.mid);
    // Crisp 4-point sparkle star top-left of gem
    c.set(8, 5, '#FFFFFF');
    c.set(8, 4, '#FFFFFF', 150);
    c.set(8, 6, '#FFFFFF', 150);
    c.set(7, 5, '#FFFFFF', 150);
    c.set(9, 5, '#FFFFFF', 150);
  } else {
    // Subtle brushed highlight gleam on iron wedding band
    c.set(9, 12, '#FFFFFF');
    c.set(10, 11, '#FFFFFF', 180);
  }
  c.save(`${ROOT}/textures/item/${file}`);
}

function genDivorceScroll() {
  const c = new PixelCanvas(32, 32);
  // Crisp parchment scroll silhouette with cylindrical shading
  c.rect(6, 5, 20, 22, '#4A301B'); // outer outline
  // Top rolled parchment cylinder
  c.rect(5, 4, 22, 5, '#4A301B');
  for (let y = 5; y < 8; y++) {
    for (let x = 6; x < 26; x++) {
      const grad = y === 5 ? 20 : y === 6 ? 8 : -16;
      c.set(x, y, ramp('#F2E4BA', grad + fbm(x, y, 4, 2101) * 10));
    }
  }
  // Spiral roll ends
  c.rect(5, 5, 2, 3, '#A6834D'); c.set(5, 6, '#5A3E22');
  c.rect(25, 5, 2, 3, '#8C6B3A'); c.set(26, 6, '#5A3E22');
  // Aged parchment body with diagonal shadow
  c.shadedRect(7, 9, 18, 14, '#F5E9C4', 2102, { scale: 5, variance: 16, aoEdges: 18, topLight: 8, quantize: 4 });
  // Bottom rolled cylinder
  c.rect(5, 23, 22, 5, '#4A301B');
  for (let y = 24; y < 27; y++) {
    for (let x = 6; x < 26; x++) {
      const grad = y === 24 ? 14 : y === 25 ? -4 : -26;
      c.set(x, y, ramp('#E7D4A0', grad + fbm(x, y, 4, 2103) * 10));
    }
  }
  c.rect(5, 24, 2, 3, '#9E7943');
  c.rect(25, 24, 2, 3, '#826133');
  // Subtle jagged separation tear hint & ink text lines
  for (const ly of [11, 13, 19, 21]) {
    c.rect(9, ly, 12, 1, '#785A3A');
  }
  // Red silk ribbon band around middle
  c.rect(6, 15, 20, 3, '#7F1D1D');
  c.rect(7, 15, 18, 2, '#B91C1C');
  c.rect(7, 15, 18, 1, '#DC2626');
  // Ribbon trailing tails
  c.rect(18, 18, 2, 5, '#991B1B');
  c.rect(19, 18, 1, 4, '#DC2626');
  // Embossed wax seal stamp
  c.ellipse(16, 16.5, 4.2, 4.2, '#5B1117');
  c.ellipse(16, 16.5, 3.3, 3.3, '#B91C1C');
  c.ellipse(15.5, 16, 2.2, 2.2, '#DC2626');
  c.set(14, 15, '#FCA5A5');
  // Tiny crack line across seal symbolizing divorce
  c.set(16, 14, '#4A1215'); c.set(15, 16, '#4A1215'); c.set(17, 18, '#4A1215');
  c.save(`${ROOT}/textures/item/divorce_scroll.png`);
}

function genGuideBook() {
  const c = new PixelCanvas(32, 32);
  // Dark espresso outline
  c.rect(5, 3, 22, 26, '#291019');
  // Layered cream page block on bottom & right edge
  c.rect(7, 25, 19, 3, '#EADCB2');
  c.rect(7, 26, 19, 1, '#CBB57E');
  c.rect(7, 27, 19, 1, '#9E8550');
  // Rounded burgundy leather spine with raised gold-stitched ribs
  c.shadedRect(6, 4, 5, 22, '#5C1B30', 2201, { scale: 4, variance: 14, aoEdges: 14, topLight: 10, quantize: 4 });
  for (const ry of [7, 13, 19, 23]) {
    c.rect(6, ry, 5, 1, '#D99E20');
    c.set(7, ry, '#FEF08A');
  }
  // Plump plum/crimson leather front cover
  c.shadedRect(11, 4, 15, 21, '#8A233B', 2202, { scale: 5, variance: 18, aoEdges: 22, topLight: 12, quantize: 4 });
  // Ornate brass corner brackets
  for (const [bx, by] of [[11, 4], [23, 4], [11, 22], [23, 22]]) {
    c.rect(bx, by, 3, 3, '#B88418');
    c.set(bx + 1, by + 1, '#FEF08A');
  }
  // Raised gilded heart emblem in cover center
  const hMap = [
    '01100110',
    '12211221',
    '12322221',
    '12222221',
    '01222210',
    '00122100',
    '00011000',
  ];
  for (let y = 0; y < hMap.length; y++) {
    for (let x = 0; x < 8; x++) {
      const ch = hMap[y][x];
      if (ch === '1') c.set(14 + x, 11 + y, '#B45309');
      else if (ch === '2') c.set(14 + x, 11 + y, '#FACC15');
      else if (ch === '3') c.set(14 + x, 11 + y, '#FFFFFF');
    }
  }
  // Brass locking clasp strap on right edge
  c.rect(23, 13, 5, 4, '#5A3A12');
  c.rect(24, 14, 3, 2, '#FACC15');
  c.set(24, 14, '#FEF9C3');
  c.save(`${ROOT}/textures/item/guide_book.png`);
}

// ---------------- 3. Ultra-Detailed 128x128 Minecraft Villager Entity UV Skins ----------------
// Scaled 2x from standard 64x64 Minecraft VillagerEntity UV layout so EVERY curve,
// eyelash, iris glint, blush gradient, braid, petal, lace ruffle & fold reads crisply!

function drawDetailedEye(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  irisHex: string,
  skinHex: string,
  isLeft: boolean
) {
  // Subtle upper eyelid crease shadow
  c.rect(x, y - 1, w, 1, ramp(skinHex, -34));
  // Soft off-white sclera with slight top shadow
  c.rect(x, y, w, h, '#F4F6F8');
  c.rect(x, y, w, 1, '#D8DCE2');
  // Thick curved dark lash line
  c.rect(x, y, w, 1, '#261710');
  if (isLeft) c.set(x, y + 1, '#3D251A');
  else c.set(x + w - 1, y + 1, '#3D251A');
  // Gradient iris (deep top → bright luminous bottom)
  const ix = isLeft ? x + 2 : x;
  const iw = Math.max(2, w - 2);
  for (let dy = 0; dy < h - 1; dy++) {
    const t = dy / Math.max(1, h - 2);
    const col = lerpRgb(ramp(irisHex, -42), ramp(irisHex, 34), t);
    c.rect(ix, y + 1 + dy, iw, 1, col);
  }
  // Crisp dark pupil + luminous white catchlight + soft lower reflection
  c.rect(ix, y + 1, Math.min(2, iw), 2, '#0F1A14');
  c.set(ix, y + 1, '#FFFFFF');
  c.set(ix + Math.min(1, iw - 1), y + h - 1, ramp(irisHex, 72));
  // Soft lower lashline AO
  c.rect(x, y + h, w, 1, ramp(skinHex, -20));
}

function paintEntityHead128(
  c: PixelCanvas,
  skinHex: string,
  eyeHex: string,
  opts: {
    browColor?: string;
    hairColor?: string;
    hairLong?: boolean;
    redBow?: boolean;
    blush?: boolean;
    flowerCrown?: boolean;
    elderGrey?: boolean;
    officiantCap?: boolean;
    seed: number;
  }
) {
  // 2x Minecraft Villager Head UV coords:
  // Top (16,0,16,16), Bottom (32,0,16,16), Right (0,16,16,20), Front (16,16,16,20),
  // Left (32,16,16,20), Back (48,16,16,20), Nose (48,0,16,12)
  const skinRegions: [number, number, number, number][] = [
    [16, 0, 16, 16], [32, 0, 16, 16], [0, 16, 16, 20],
    [16, 16, 16, 20], [32, 16, 16, 20], [48, 16, 16, 20], [48, 0, 16, 12],
  ];
  for (const [rx, ry, rw, rh] of skinRegions) {
    c.shadedRect(rx, ry, rw, rh, skinHex, opts.seed + rx, {
      scale: 4.5, variance: 14, aoEdges: 12, topLight: 12, quantize: 4,
    });
  }
  // Nose ridge highlight & underside shadow
  c.rect(50, 2, 4, 8, ramp(skinHex, 14));
  c.rect(48, 10, 16, 2, ramp(skinHex, -28));

  // Subtle forehead highlight & jawline contour on front face (16,16,16,20)
  c.ellipse(24, 21, 5, 3, ramp(skinHex, 16), 90, true);
  c.rect(16, 34, 16, 2, ramp(skinHex, -16), 110);

  // Soft rosy blush gradient (matches attached baby girl & flower crown refs!)
  if (opts.blush) {
    c.ellipse(18.5, 29.5, 2.8, 1.8, '#E99092', 155, true);
    c.ellipse(29.5, 29.5, 2.8, 1.8, '#E99092', 155, true);
  }

  // Sculpted expressive brows
  const brow = opts.elderGrey ? '#CFD6DE' : (opts.browColor ?? '#442C1E');
  c.rect(18, 22, 12, 2, ramp(brow, 6));
  c.rect(18, 23, 12, 1, ramp(brow, -16));
  c.set(18, 22, ramp(brow, -18));
  c.set(29, 22, ramp(brow, -18));
  if (opts.elderGrey) {
    // Bushy weathered silver brow tufts
    c.rect(17, 21, 4, 1, '#E2E8F0');
    c.rect(27, 21, 4, 1, '#E2E8F0');
  }

  // Detailed shaded Minecraft eyes (front face x=18..22 and x=26..30, y=24..28)
  drawDetailedEye(c, 18, 24, 4, 3, eyeHex, skinHex, true);
  drawDetailedEye(c, 26, 24, 4, 3, eyeHex, skinHex, false);

  // Soft sculpted mouth
  c.rect(22, 32, 4, 1, ramp(skinHex, -46));
  c.rect(23, 33, 2, 1, ramp(skinHex, -22), 130);

  // Layered shaded hair + flowing bangs & braided side curtains
  if (opts.hairColor) {
    const hBase = opts.elderGrey ? '#C9D0D8' : opts.hairColor;
    const paintHair = (x: number, y: number, w: number, h: number, s: number) => {
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const strand = Math.sin((dx + fbm(dx, dy, 4, s) * 2.5) * 1.1) * 10;
          const sheen = Math.exp(-Math.pow((dy - h * 0.35) / (h * 0.25), 2)) * 16;
          const edge = dy === h - 1 ? -18 : 0;
          c.set(x + dx, y + dy, ramp(hBase, Math.round((strand + sheen + edge) / 4) * 4));
        }
      }
    };
    paintHair(16, 0, 16, 16, opts.seed + 20); // crown top
    paintHair(48, 16, 16, opts.hairLong ? 19 : 13, opts.seed + 21); // back hair
    paintHair(0, 16, 16, opts.hairLong ? 17 : 8, opts.seed + 22); // right side
    paintHair(32, 16, 16, opts.hairLong ? 17 : 8, opts.seed + 23); // left side
    // Curved wispy bangs over forehead
    paintHair(16, 16, 16, 5, opts.seed + 24);
    for (let x = 18; x < 30; x++) {
      const notch = (x >= 20 && x <= 22) || (x >= 25 && x <= 27);
      if (notch) c.set(x, 20, ramp(skinHex, -8)); // soft hair parting
    }
    if (opts.hairLong) {
      // Soft side locks descending past cheeks
      paintHair(16, 20, 2, 13, opts.seed + 25);
      paintHair(30, 20, 2, 13, opts.seed + 26);
      // Hair tie beads on braids
      c.rect(16, 29, 2, 1, '#E87992');
      c.rect(30, 29, 2, 1, '#E87992');
    }
  }

  // Sculpted glossy crimson hair bow with knot & tails (matches attached baby girl PNG!)
  if (opts.redBow) {
    // Hat layer + head layer copy
    for (const ox of [16, 80]) {
      c.rect(ox + 9, 17, 6, 4, '#7F1D1D');
      c.rect(ox + 10, 17, 2, 3, '#DC2626');
      c.rect(ox + 12, 18, 2, 2, '#991B1B'); // knot
      c.rect(ox + 13, 17, 2, 3, '#EF4444');
      c.set(ox + 10, 17, '#FCA5A5');
      c.set(ox + 14, 17, '#FCA5A5');
      // Draped ribbon tails
      c.rect(ox + 11, 21, 1, 2, '#991B1B');
      c.rect(ox + 14, 21, 1, 2, '#B91C1C');
    }
  }

  // Delicate multi-petal blossom floral wreath crown (matches attached flower crown PNG!)
  if (opts.flowerCrown) {
    for (let x = 64; x < 128; x++) {
      const wave = Math.round(Math.sin(x * 0.45) * 0.8);
      c.set(x, 20 + wave, x % 2 === 0 ? '#5BA446' : '#3C752B');
      c.set(x, 21 + wave, x % 3 === 0 ? '#4B8E34' : '#2E5B1F');
      // Mirror onto base head top band so it's visible even without outer hat layer
      if (x >= 80 && x < 96) {
        c.set(x - 64, 20 + wave, x % 2 === 0 ? '#5BA446' : '#3C752B');
      }
    }
    const blossoms: [number, number, string, string][] = [
      [81, 19, '#F472B6', '#FCE7F3'], // pink rose
      [84, 20, '#FACC15', '#FEF9C3'], // yellow buttercup
      [87, 19, '#FFFFFF', '#FDE047'], // white daisy
      [90, 20, '#FB7185', '#FFE4E6'], // peach blossom
      [94, 19, '#F472B6', '#FCE7F3'], // pink rose
      [71, 20, '#FACC15', '#FEF9C3'],
      [104, 20, '#FFFFFF', '#FDE047'],
      [116, 20, '#FB7185', '#FFE4E6'],
    ];
    for (const [bx, by, petal, center] of blossoms) {
      c.set(bx - 1, by, petal); c.set(bx + 1, by, petal);
      c.set(bx, by - 1, petal); c.set(bx, by + 1, petal);
      c.set(bx, by, center);
      if (bx >= 80 && bx < 96) {
        c.set(bx - 64, by, center);
        c.set(bx - 65, by, petal);
        c.set(bx - 63, by, petal);
      }
    }
  }

  // Ornate Officiant bishop mitre cap with gold filigree & ruby jewel
  if (opts.officiantCap) {
    c.shadedRect(80, 0, 16, 16, '#8F1D27', opts.seed + 30, { scale: 4, variance: 18, aoEdges: 22, topLight: 12, quantize: 4 });
    c.shadedRect(64, 16, 64, 7, '#8F1D27', opts.seed + 31, { scale: 4, variance: 18, aoEdges: 20, topLight: 10, quantize: 4 });
    c.rect(64, 22, 64, 2, '#EAB308');
    c.rect(64, 21, 64, 1, '#FEF08A');
    // Gold front cross emblem with ruby center
    c.rect(87, 16, 2, 6, '#FACC15');
    c.rect(85, 18, 6, 2, '#FACC15');
    c.set(87, 18, '#EF4444');
    c.set(88, 18, '#FCA5A5');
  }
}

function paintEntityBody128(
  c: PixelCanvas,
  robeHex: string,
  opts: {
    apronHex?: string;
    trimHex?: string;
    beltHex?: string;
    stoleHex?: string;
    sashHex?: string;
    shoesHex?: string;
    laceHem?: boolean;
    seed: number;
  }
) {
  const paintFabric = (x: number, y: number, w: number, h: number, s: number) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const fold = Math.sin(dx * 0.72) * 14;
        const weave = fbm(dx, dy, 4.5, s) * 14;
        const hemAo = dy >= h - 3 ? -20 : dy <= 1 ? 10 : 0;
        const d = Math.round((fold + weave + hemAo) / 4) * 4;
        c.set(x + dx, y + dy, ramp(robeHex, d));
      }
    }
  };

  // 2x Minecraft Villager body regions: torso, outer robe skirt, crossed arms, legs
  paintFabric(32, 40, 48, 36, opts.seed + 1);
  paintFabric(0, 76, 56, 40, opts.seed + 2);
  paintFabric(80, 44, 48, 32, opts.seed + 3);
  paintFabric(0, 44, 32, 32, opts.seed + 4);

  if (opts.apronHex) {
    // Soft shaded front apron / pinafore with stitched side seams & pocket
    c.shadedRect(12, 80, 16, 30, opts.apronHex, opts.seed + 5, {
      scale: 4, variance: 12, aoEdges: 14, topLight: 8, quantize: 4,
    });
    for (let y = 80; y < 110; y += 2) {
      c.set(13, y, ramp(opts.apronHex, -28));
      c.set(26, y, ramp(opts.apronHex, -28));
    }
    // Bib waist band & tiny center bow
    c.rect(11, 86, 18, 2, ramp(opts.apronHex, -24));
    c.rect(18, 86, 4, 2, '#FFFFFF');
    c.set(19, 87, '#E892A0');
  }

  if (opts.laceHem) {
    for (let x = 0; x < 56; x += 2) {
      c.rect(x, 111, 1, 2, '#FFFFFF');
      c.set(x + 1, 112, '#F1E5E8');
    }
  }

  if (opts.beltHex) {
    c.shadedRect(0, 84, 56, 4, opts.beltHex, opts.seed + 6, { scale: 3, variance: 12, aoEdges: 16, topLight: 8, quantize: 4 });
    c.rect(18, 84, 4, 4, '#CA8A04');
    c.rect(19, 85, 2, 2, '#4A2F1C');
    c.set(18, 84, '#FEF08A');
  }

  if (opts.trimHex) {
    c.rect(0, 112, 56, 3, opts.trimHex);
    c.rect(0, 111, 56, 1, ramp(opts.trimHex, 30));
    c.rect(32, 40, 48, 2, opts.trimHex);
    c.rect(80, 52, 48, 2, opts.trimHex);
  }

  if (opts.stoleHex) {
    c.shadedRect(16, 76, 8, 37, opts.stoleHex, opts.seed + 7, { scale: 3, variance: 14, aoEdges: 18, topLight: 8, quantize: 4 });
    c.rect(18, 78, 4, 32, '#FEF08A');
    // Crimson velvet crosses along stole
    for (const cy of [86, 96, 104]) {
      c.rect(19, cy, 2, 5, '#9F1D28');
      c.rect(18, cy + 1, 4, 2, '#9F1D28');
    }
    for (let x = 16; x < 24; x += 2) c.rect(x, 113, 1, 2, '#FACC15');
  }

  if (opts.sashHex) {
    for (let i = 0; i < 28; i++) {
      const sx = 6 + Math.floor(i * 0.65);
      c.rect(sx, 76 + i, 5, 1, opts.sashHex);
      c.set(sx, 76 + i, '#FDE047');
      c.set(sx + 4, 76 + i, '#CA8A04');
    }
    // Gleaming golden starburst seal medal
    c.ellipse(17, 88, 3.6, 3.6, '#CA8A04');
    c.ellipse(17, 88, 2.5, 2.5, '#FDE047');
    c.set(17, 88, '#EF4444');
    c.set(16, 87, '#FFFFFF');
  }

  if (opts.shoesHex) {
    c.shadedRect(0, 72, 32, 4, opts.shoesHex, opts.seed + 8, { scale: 3, variance: 10, aoEdges: 16, topLight: 8, quantize: 4 });
  }
}

function genEntityTextures128() {
  const off = new PixelCanvas(128, 128);
  paintEntityHead128(off, '#C89373', '#16A34A', { officiantCap: true, seed: 3001 });
  paintEntityBody128(off, '#8B1E24', { apronHex: '#F5EFE2', trimHex: '#EAB308', stoleHex: '#D97706', shoesHex: '#3B2314', seed: 3002 });
  off.save(`${ROOT}/textures/entity/villager/profession/officiant.png`);

  const boy = new PixelCanvas(128, 128);
  paintEntityHead128(boy, '#C59272', '#16A34A', { browColor: '#3D2417', seed: 3003 });
  paintEntityBody128(boy, '#5E6268', { beltHex: '#5B3921', trimHex: '#484B50', shoesHex: '#5A3A24', seed: 3004 });
  boy.save(`${ROOT}/textures/entity/villager/overlay/baby_boy_outfit.png`);

  const girl = new PixelCanvas(128, 128);
  paintEntityHead128(girl, '#C99577', '#16A34A', { hairColor: '#5A3A28', hairLong: true, redBow: true, blush: true, seed: 3005 });
  paintEntityBody128(girl, '#B06B79', { apronHex: '#F5E7EA', beltHex: '#8E4E5E', laceHem: true, shoesHex: '#6B422A', seed: 3006 });
  girl.save(`${ROOT}/textures/entity/villager/overlay/baby_girl_outfit.png`);

  const bride = new PixelCanvas(128, 128);
  paintEntityHead128(bride, '#D7A98E', '#5C3D26', { hairColor: '#6F4A34', hairLong: true, flowerCrown: true, blush: true, seed: 3007 });
  paintEntityBody128(bride, '#F4EFE7', { apronHex: '#FFFDF8', trimHex: '#EAB308', laceHem: true, shoesHex: '#8C684D', seed: 3008 });
  bride.save(`${ROOT}/textures/entity/villager/overlay/bride_flower_crown.png`);

  const elder = new PixelCanvas(128, 128);
  paintEntityHead128(elder, '#BC8C70', '#3B82F6', { hairColor: '#CBD5E1', elderGrey: true, seed: 3009 });
  paintEntityBody128(elder, '#475569', { apronHex: '#CBD5E1', trimHex: '#94A3B8', shoesHex: '#1E293B', seed: 3010 });
  elder.save(`${ROOT}/textures/entity/villager/overlay/elder_overlay.png`);

  const mayor = new PixelCanvas(128, 128);
  paintEntityBody128(mayor, '#1E3A8A', { sashHex: '#DC2626', trimHex: '#FACC15', shoesHex: '#3B2314', seed: 3011 });
  mayor.save(`${ROOT}/textures/entity/villager/overlay/mayor_sash.png`);
}

// ---------------- 4. Crisp 128x32 GUI Status Icon Atlas (4x 32x32 glossy pixel hearts) ----------------
function drawHeart32(c: PixelCanvas, ox: number, mode: 'outline' | 'ring' | 'solid' | 'broken') {
  for (let y = 3; y < 29; y++) {
    for (let x = 2; x < 30; x++) {
      // Implicit heart curve scaled cleanly to 32x32
      const nx = (x - 15.5) / 11.2;
      const ny = -(y - 14.2) / 10.6;
      const v = Math.pow(nx * nx + ny * ny - 0.65, 3) - nx * nx * ny * ny * ny * 1.15;
      if (v <= 0) {
        if (mode === 'broken') {
          const zig = Math.sin(y * 0.9) * 1.4;
          if (Math.abs(x - (15.5 + zig)) < 1.1) continue;
        }
        const isBorder = v > -0.18;
        const hi = (nx < -0.1 && ny > 0.1 && v < -0.25 && Math.hypot(nx + 0.35, ny - 0.35) < 0.35);
        if (mode === 'outline') {
          if (isBorder) c.set(ox + x, y, '#9D174D');
          else if (hi) c.set(ox + x, y, '#FCE7F3');
          else c.set(ox + x, y, '#F9A8D4', 85);
        } else if (mode === 'ring') {
          if (isBorder) c.set(ox + x, y, '#92400E');
          else if (hi) c.set(ox + x, y, '#FEF9C3');
          else c.set(ox + x, y, ramp('#F59E0B', (ny * 26) | 0));
        } else if (mode === 'solid') {
          if (isBorder) c.set(ox + x, y, '#7F1D1D');
          else if (hi) c.set(ox + x, y, '#FECACA');
          else c.set(ox + x, y, ramp('#EF4444', (ny * 28) | 0));
        } else {
          if (isBorder) c.set(ox + x, y, '#1E293B');
          else if (hi) c.set(ox + x, y, '#CBD5E1');
          else c.set(ox + x, y, ramp('#64748B', (ny * 24) | 0));
        }
      }
    }
  }
  if (mode === 'ring') {
    for (let y = 16; y < 30; y++) {
      for (let x = 16; x < 30; x++) {
        const d = Math.hypot(x - 22.5, y - 22.5);
        if (d >= 3.2 && d <= 5.4) {
          c.set(ox + x, y, d > 4.6 ? '#92400E' : '#FDE047');
        }
      }
    }
    c.rect(ox + 21, 15, 3, 3, '#38BDF8');
    c.set(ox + 22, 16, '#FFFFFF');
  }
}

function genStatusIcons128() {
  const c = new PixelCanvas(128, 32);
  drawHeart32(c, 0, 'outline');
  drawHeart32(c, 32, 'ring');
  drawHeart32(c, 64, 'solid');
  drawHeart32(c, 96, 'broken');
  c.save(`${ROOT}/textures/gui/status_icons.png`);
}

// ---------------- 5. High-Detail 128x128 Mod Icon ----------------
function genModIcon128() {
  const c = new PixelCanvas(128, 128);
  // Deep twilight gradient sky with soft vignette
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const n = fbm(x, y, 12, 4101) * 14;
      const dist = Math.hypot((x - 64) / 72, (y - 64) / 72);
      const base = lerpRgb(hexToRgb('#1E1B3A'), hexToRgb('#0B0917'), dist);
      c.set(x, y, [clamp(base[0] + n), clamp(base[1] + n), clamp(base[2] + n)]);
    }
  }
  // Ornate beveled gold crest border with corner rivets
  c.rect(4, 4, 120, 4, '#EAB308');
  c.rect(4, 4, 4, 120, '#D99E20');
  c.rect(4, 120, 120, 4, '#8A5B0E');
  c.rect(120, 4, 4, 120, '#A16207');
  c.rect(4, 4, 120, 1, '#FEF08A');
  for (const [rx, ry] of [[8, 8], [116, 8], [8, 116], [116, 116]]) {
    c.rect(rx, ry, 4, 4, '#FDE047');
  }
  // 4-point twinkling star sparkles
  for (const [sx, sy] of [[24, 26], [102, 28], [26, 98], [100, 96], [64, 18]]) {
    c.rect(sx - 1, sy, 3, 1, '#FEF08A');
    c.rect(sx, sy - 1, 1, 3, '#FEF08A');
    c.set(sx, sy, '#FFFFFF');
  }
  // Dimensional ruby heart scaled nicely into upper center
  const h = new PixelCanvas(128, 32);
  drawHeart32(h, 64, 'solid');
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const idx = (y * 128 + (64 + x)) * 4;
      if (h.data[idx + 3] > 0) {
        c.rect(32 + x * 2, 22 + y * 2, 2, 2, [h.data[idx], h.data[idx + 1], h.data[idx + 2]]);
      }
    }
  }
  // Gleaming interlocking gold & diamond rings at bottom
  for (let y = 60; y < 114; y++) {
    for (let x = 22; x < 106; x++) {
      const d1 = Math.hypot((x - 50) / 18, (y - 88) / 14);
      const d2 = Math.hypot((x - 78) / 18, (y - 88) / 14);
      if (d1 >= 0.72 && d1 <= 1.0) c.set(x, y, d1 > 0.92 ? '#78350F' : (y < 88 ? '#FEF08A' : '#EAB308'));
      if (d2 >= 0.72 && d2 <= 1.0) c.set(x, y, d2 > 0.92 ? '#0369A1' : (y < 88 ? '#E0F2FE' : '#38BDF8'));
    }
  }
  c.save(`${ROOT}/icon.png`);
}

// Run all generators
genAltarStandTop();
genAltarStandSide();
genCradleWood();
genRegistryBoardTop();
genRegistryBoardSide();
drawWeddingRing32('wedding_ring_iron.png', '#374151', '#9CA3AF', '#D1D5DB', '#FFFFFF');
drawWeddingRing32('wedding_ring_gold.png', '#78350F', '#D97706', '#FACC15', '#FEF9C3', {
  dark: '#92400E', mid: '#F59E0B', bright: '#FDE047', spec: '#FFFFFF',
});
drawWeddingRing32('wedding_ring_diamond.png', '#78350F', '#D97706', '#FACC15', '#FEF9C3', {
  dark: '#0369A1', mid: '#0EA5E9', bright: '#7DD3FC', spec: '#FFFFFF',
});
genDivorceScroll();
genGuideBook();
genEntityTextures128();
genStatusIcons128();
genModIcon128();

console.log('Generated ultra-detailed Faithful-style Minecraft textures successfully.');
