import * as THREE from 'three';

function clamp(v: number, lo = 0, hi = 255): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function hexToRgb(hex: string | number): [number, number, number] {
  const raw = typeof hex === 'number' ? hex.toString(16).padStart(6, '0') : hex.replace('#', '');
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

function rgbCss(r: number, g: number, b: number, a = 1): string {
  return a >= 1
    ? `rgb(${clamp(r)},${clamp(g)},${clamp(b)})`
    : `rgba(${clamp(r)},${clamp(g)},${clamp(b)},${a})`;
}

/** Hue-shifted Faithful-style ramp: cool/deep shadows, warm sunlit highlights */
function ramp(hex: string | number, amount: number, a = 1): string {
  const [r, g, b] = hexToRgb(hex);
  if (amount >= 0) {
    return rgbCss(r + amount * 1.05, g + amount * 0.96, b + amount * 0.78, a);
  }
  return rgbCss(r + amount * 0.88, g + amount * 1.04, b + amount * 0.92, a);
}

function lerpColor(a: string | number, b: string | number, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const tt = Math.max(0, Math.min(1, t));
  return rgbCss(r1 + (r2 - r1) * tt, g1 + (g2 - g1) * tt, b1 + (b2 - b1) * tt);
}

function hash2D(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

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
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy - 0.5;
}

function fbm(x: number, y: number, scale: number, seed: number): number {
  return smoothNoise(x, y, scale, seed) * 0.65 + smoothNoise(x, y, scale * 0.5, seed + 41) * 0.35;
}

function makePixelTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function paintShadedBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  baseHex: string | number,
  seed: number,
  scale = 5,
  variance = 22,
  ao = 14,
  quantize = 5
) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      let d = fbm(x + dx, y + dy, scale, seed) * variance;
      const edge = Math.min(dx, dy, w - 1 - dx, h - 1 - dy);
      if (edge === 0) d -= ao;
      else if (edge === 1) d -= ao * 0.4;
      d += (0.5 - dy / Math.max(1, h - 1)) * 10;
      if (quantize > 0) d = Math.round(d / quantize) * quantize;
      ctx.fillStyle = ramp(baseHex, d);
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}

function paintWoodPlank(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  baseHex: string,
  seed: number,
  vertical = false
) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const u = vertical ? dy : dx;
      const v = vertical ? dx : dy;
      const wave = Math.sin((u + fbm(dx, dy, 5, seed) * 5) * 0.52) * 8;
      const grain = fbm(vertical ? dx * 2.2 : dx * 0.45, vertical ? dy * 0.45 : dy * 2.2, 3.4, seed + 13) * 28;
      const knotDist = Math.hypot(u - (vertical ? h : w) * 0.36, (v - (vertical ? w : h) * 0.58) * 1.7);
      const knot = knotDist < 2.2 ? -22 : knotDist < 3.5 ? -9 : 0;
      const d = Math.round((wave + grain + knot) / 5) * 5;
      ctx.fillStyle = ramp(baseHex, d);
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}

export interface VillagerFaceOpts {
  skin: string;
  hair: string;
  browColor?: string;
  eyeColor?: string;
  blush?: boolean;
  hairLong?: boolean;
  redBow?: boolean;
  flowerCrown?: boolean;
  isElder?: boolean;
  seed?: number;
}

export interface VillagerRobeOpts {
  robeColor: number;
  apronColor?: number;
  trimColor?: number;
  isOfficiant?: boolean;
  isMayor?: boolean;
  isBaby?: boolean;
  babyStyle?: 'boy' | 'girl';
  seed?: number;
}

export interface VoxelTextureLib {
  grassTop: THREE.CanvasTexture;
  grassSide: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  stoneBricks: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  oakPlanks: THREE.CanvasTexture;
  spruceRoof: THREE.CanvasTexture;
  oakLog: THREE.CanvasTexture;
  oakLeaves: THREE.CanvasTexture;
  lanternBody: THREE.CanvasTexture;
  poppyFlower: THREE.CanvasTexture;
  dandelionFlower: THREE.CanvasTexture;
  windowGlow: THREE.CanvasTexture;
  parchment: THREE.CanvasTexture;
  altarCloth: THREE.CanvasTexture;
  altarSide: THREE.CanvasTexture;
  cradleWood: THREE.CanvasTexture;
  bedBlanket: (hex: number) => THREE.CanvasTexture;
  villagerSkin: (skin: string, seed?: number) => THREE.CanvasTexture;
  villagerHairSide: (hair: string, skin: string, hairLong?: boolean, seed?: number) => THREE.CanvasTexture;
  villagerFace: (opts: VillagerFaceOpts) => THREE.CanvasTexture;
  villagerRobe: (opts: VillagerRobeOpts) => THREE.CanvasTexture;
  villagerSleeve: (robeColor: number, trimColor?: number, seed?: number) => THREE.CanvasTexture;
  floatingHeart: (glyph: 'courting' | 'engaged' | 'married' | 'widowed') => THREE.CanvasTexture;
  dispose: () => void;
}

export function createVoxelTextures(): VoxelTextureLib {
  const tracked: THREE.Texture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    tracked.push(t);
    return t;
  };

  // 32x32 Faithful-style Lush Grass Top with organic blade clusters
  const grassTop = reg(makePixelTexture(32, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 32, 32, '#629E3E', 11, 5.5, 32, 5, 6);
    for (let i = 0; i < 48; i++) {
      const gx = Math.floor(hash2D(i, 1, 17) * 30);
      const gy = Math.floor(hash2D(i, 2, 17) * 29);
      ctx.fillStyle = hash2D(i, 3, 17) > 0.38 ? '#78BA4B' : '#4A7C2C';
      ctx.fillRect(gx, gy, 1, 2);
      ctx.fillRect(gx + 1, gy + 1, 1, 2);
    }
  }));

  // 32x32 Rich Earth Dirt with layered smooth pebbles
  const dirt = reg(makePixelTexture(32, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 32, 32, '#825A3C', 22, 5.5, 34, 6, 6);
    for (let i = 0; i < 20; i++) {
      const px = Math.floor(hash2D(i, 4, 29) * 29);
      const py = Math.floor(hash2D(i, 5, 29) * 29);
      ctx.fillStyle = i % 2 === 0 ? '#63432B' : '#A47D5E';
      ctx.fillRect(px, py, 2, 1);
      ctx.fillRect(px, py + 1, 1, 1);
    }
  }));

  // 32x32 Grass Side with sculpted organic overhanging turf & ambient shadow
  const grassSide = reg(makePixelTexture(32, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 32, 32, '#825A3C', 33, 5.5, 32, 4, 6);
    for (let x = 0; x < 32; x++) {
      const drip = 7 + Math.round(fbm(x, 0, 3.8, 34) * 5 + Math.sin(x * 0.72) * 1.5);
      ctx.fillStyle = 'rgba(20,12,6,0.36)';
      ctx.fillRect(x, drip, 1, 2);
      for (let y = 0; y < drip; y++) {
        const d = y === 0 ? 18 : y === drip - 1 ? -24 : Math.round(fbm(x, y, 3.5, 35) * 18);
        ctx.fillStyle = ramp('#629E3E', d);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }));

  // 32x32 Beveled Stone Bricks with mortar AO & subtle moss crevices
  const stoneBricks = reg(makePixelTexture(32, (ctx) => {
    const drawBrick = (x: number, y: number, w: number, h: number, s: number) => {
      paintShadedBlock(ctx, x, y, w, h, '#7E8289', s, 4.5, 26, 18, 5);
      ctx.fillStyle = '#A6ABB3';
      ctx.fillRect(x + 1, y + 1, w - 2, 1);
      ctx.fillRect(x + 1, y + 1, 1, h - 3);
      ctx.fillStyle = '#474B52';
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x + w - 1, y, 1, h);
    };
    ctx.fillStyle = '#383B41';
    ctx.fillRect(0, 0, 32, 32);
    drawBrick(0, 0, 15, 15, 44);
    drawBrick(16, 0, 16, 15, 45);
    drawBrick(0, 16, 7, 16, 46);
    drawBrick(8, 16, 15, 16, 47);
    drawBrick(24, 16, 8, 16, 48);
    // Faint mossy accents in a couple mortar joints
    ctx.fillStyle = '#536D45';
    ctx.fillRect(15, 12, 2, 3);
    ctx.fillRect(7, 25, 2, 2);
  }));

  const cobble = reg(makePixelTexture(32, (ctx) => {
    ctx.fillStyle = '#3E4147';
    ctx.fillRect(0, 0, 32, 32);
    const stones: [number, number, number, number][] = [
      [1, 1, 9, 7], [11, 1, 10, 8], [22, 1, 9, 7],
      [1, 9, 12, 8], [14, 10, 8, 7], [23, 9, 8, 8],
      [1, 18, 8, 6], [10, 18, 11, 6], [22, 18, 9, 6],
      [1, 25, 11, 6], [13, 25, 9, 6], [23, 25, 8, 6],
    ];
    stones.forEach(([x, y, w, h], idx) => {
      paintShadedBlock(ctx, x, y, w, h, idx % 3 === 0 ? '#878B93' : '#737780', 55 + idx, 3.5, 22, 14, 5);
    });
  }));

  // 32x32 Warm Oak Planks with smooth grain, knots & beveled seams
  const oakPlanks = reg(makePixelTexture(32, (ctx) => {
    const tones = ['#AA7946', '#A0703E', '#B4824E', '#9C6D3C'];
    for (let i = 0; i < 4; i++) {
      const y = i * 8;
      paintWoodPlank(ctx, 0, y, 32, 8, tones[i], 66 + i * 7);
      ctx.fillStyle = ramp(tones[i], 28);
      ctx.fillRect(0, y + 1, 32, 1);
      ctx.fillStyle = '#5B3B21';
      ctx.fillRect(0, y, 32, 1);
    }
    ctx.fillStyle = '#5B3B21';
    ctx.fillRect(14, 0, 1, 8);
    ctx.fillRect(6, 8, 1, 8);
    ctx.fillRect(24, 16, 1, 8);
    ctx.fillRect(11, 24, 1, 8);
  }));

  // 32x32 Shingled Spruce Chapel Roof
  const spruceRoof = reg(makePixelTexture(32, (ctx) => {
    for (let i = 0; i < 4; i++) {
      const y = i * 8;
      paintWoodPlank(ctx, 0, y, 32, 8, i % 2 === 0 ? '#6C4026' : '#613821', 77 + i * 9);
      ctx.fillStyle = '#8F5838';
      ctx.fillRect(0, y + 1, 32, 1);
      ctx.fillStyle = '#2B180D';
      ctx.fillRect(0, y, 32, 1);
      for (let x = (i % 2) * 4; x < 32; x += 8) {
        ctx.fillStyle = '#3B2214';
        ctx.fillRect(x, y, 1, 8);
      }
    }
  }));

  const oakLog = reg(makePixelTexture(32, (ctx) => {
    paintWoodPlank(ctx, 0, 0, 32, 32, '#61462C', 88, true);
    for (let x = 0; x < 32; x += 4) {
      ctx.fillStyle = 'rgba(28,18,9,0.45)';
      ctx.fillRect(x, 0, 1, 32);
    }
  }));

  // 32x32 Lush Leaf Clusters with sunlit tips & deep interior occlusion
  const oakLeaves = reg(makePixelTexture(32, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 32, 32, '#356C25', 99, 4.2, 42, 8, 8);
    for (let i = 0; i < 36; i++) {
      const lx = Math.floor(hash2D(i, 1, 101) * 29);
      const ly = Math.floor(hash2D(i, 2, 101) * 29);
      ctx.fillStyle = i % 3 === 0 ? '#5CA640' : '#234717';
      ctx.fillRect(lx, ly, 2, 2);
    }
  }));

  // 16x16 Iron Frame Minecraft Lantern with golden glowing core
  const lanternBody = reg(makePixelTexture(16, (ctx) => {
    ctx.fillStyle = '#242731';
    ctx.fillRect(0, 0, 16, 16);
    // Corner iron bars
    ctx.fillStyle = '#3B404F';
    ctx.fillRect(1, 1, 2, 14);
    ctx.fillRect(13, 1, 2, 14);
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 14, 16, 2);
    // Warm flickering ember glow
    const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
    g.addColorStop(0, '#FFFBEB');
    g.addColorStop(0.5, '#FDE047');
    g.addColorStop(1, '#EA8A1A');
    ctx.fillStyle = g;
    ctx.fillRect(3, 2, 10, 12);
    // Cross-iron lattice bars
    ctx.fillStyle = '#272A36';
    ctx.fillRect(3, 6, 10, 1);
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillStyle = '#FFFCE0';
    ctx.fillRect(5, 4, 2, 2);
    ctx.fillRect(9, 9, 2, 2);
  }));

  // 16x16 Faithful-style Poppy Blossom top/side texture (scarlet petals + dark seed eye)
  const poppyFlower = reg(makePixelTexture(16, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 16, 16, '#DC2626', 211, 3.2, 24, 16, 4);
    ctx.fillStyle = '#F87171';
    ctx.fillRect(2, 2, 3, 2);
    ctx.fillRect(11, 2, 3, 2);
    ctx.fillRect(2, 12, 3, 2);
    // Dark stamen eye center
    ctx.fillStyle = '#1E1B18';
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillStyle = '#451A03';
    ctx.fillRect(5, 6, 1, 4);
    ctx.fillRect(10, 6, 1, 4);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillRect(3, 4, 1, 1);
  }));

  const dandelionFlower = reg(makePixelTexture(16, (ctx) => {
    paintShadedBlock(ctx, 0, 0, 16, 16, '#FACC15', 212, 3.2, 24, 14, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(3, 3, 4, 4);
    ctx.fillRect(9, 4, 3, 3);
    ctx.fillStyle = '#CA8A04';
    ctx.fillRect(6, 6, 4, 4);
  }));

  const windowGlow = reg(makePixelTexture(32, (ctx) => {
    ctx.fillStyle = '#4B311B';
    ctx.fillRect(0, 0, 32, 32);
    const drawPane = (px: number, py: number) => {
      const grad = ctx.createRadialGradient(px + 6, py + 6, 1, px + 6, py + 6, 8);
      grad.addColorStop(0, '#FFFCE0');
      grad.addColorStop(0.55, '#FDE047');
      grad.addColorStop(1, '#EA8A1A');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, 11, 11);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(px + 2, py + 2, 2, 4);
    };
    drawPane(3, 3);
    drawPane(18, 3);
    drawPane(3, 18);
    drawPane(18, 18);
  }));

  // 32x32 Registry Board Open Parchment Ledger
  const parchment = reg(makePixelTexture(32, (ctx) => {
    paintWoodPlank(ctx, 0, 0, 32, 32, '#5F3B20', 122);
    ctx.fillStyle = '#6D1E2E';
    ctx.fillRect(2, 2, 28, 28);
    for (let y = 3; y < 28; y++) {
      for (let x = 3; x < 29; x++) {
        const dc = Math.abs(x - 15.5);
        const gutter = dc < 1 ? -34 : dc < 2.4 ? -16 : dc < 4 ? -6 : 0;
        const n = fbm(x, y, 4, 123) * 10;
        ctx.fillStyle = ramp('#F5EAC6', gutter + n);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#9F1239';
    ctx.fillRect(5, 5, 3, 4);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(6, 6, 1, 2);
    ctx.fillStyle = '#6E5035';
    for (const ly of [6, 11, 14, 17, 20, 23]) ctx.fillRect(ly === 6 ? 9 : 5, ly, 7, 1);
    for (const ry of [6, 9, 12, 15]) ctx.fillRect(18, ry, 8, 1);
    ctx.fillStyle = '#9F1239';
    ctx.fillRect(15, 25, 2, 7);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(21, 19, 5, 5);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillRect(22, 20, 1, 1);
  }));

  // 32x32 Altar Draped Cloth Top
  const altarCloth = reg(makePixelTexture(32, (ctx) => {
    paintWoodPlank(ctx, 0, 0, 32, 32, '#7D5432', 133);
    ctx.fillStyle = '#3D2514';
    ctx.fillRect(3, 3, 26, 26);
    paintShadedBlock(ctx, 4, 4, 24, 24, '#F5F0E6', 134, 5, 14, 12, 4);
    for (let i = 5; i <= 26; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#EAB308' : '#C68D18';
      ctx.fillRect(i, 5, 1, 1); ctx.fillRect(i, 26, 1, 1);
      ctx.fillRect(5, i, 1, 1); ctx.fillRect(26, i, 1, 1);
    }
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(13, 8, 6, 16);
    ctx.fillRect(8, 13, 16, 6);
    paintShadedBlock(ctx, 14, 9, 4, 14, '#BE2634', 135, 3, 18, 14, 4);
    paintShadedBlock(ctx, 9, 14, 14, 4, '#BE2634', 136, 3, 18, 14, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(15, 15, 2, 2);
  }));

  // 32x32 Altar Pedestal Side with velvet stole & gold cross
  const altarSide = reg(makePixelTexture(32, (ctx) => {
    paintWoodPlank(ctx, 0, 0, 32, 32, '#7B5330', 137, true);
    ctx.fillStyle = '#4E311B';
    ctx.fillRect(3, 11, 26, 16);
    paintWoodPlank(ctx, 4, 12, 24, 14, '#8A5F39', 138, true);
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 32; x++) {
        ctx.fillStyle = ramp('#F4EFE5', Math.round((Math.sin(x * 0.85) * 10 + fbm(x, y, 4, 139) * 10) / 4) * 4);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(0, 8, 32, 1);
    ctx.fillStyle = '#A97310';
    ctx.fillRect(0, 9, 32, 1);
    paintShadedBlock(ctx, 12, 0, 8, 19, '#9F1D28', 140, 3, 18, 18, 4);
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(11, 0, 1, 19); ctx.fillRect(20, 0, 1, 19);
    ctx.fillRect(12, 18, 8, 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(15, 7, 2, 7); ctx.fillRect(13, 9, 6, 2);
  }));

  // 32x32 Carved Cradle Wood with turned spindles & rose heart medallion
  const cradleWood = reg(makePixelTexture(32, (ctx) => {
    paintShadedBlock(ctx, 0, 7, 32, 18, '#EFE6D2', 141, 5, 14, 10, 4);
    paintWoodPlank(ctx, 0, 0, 32, 7, '#A87340', 142);
    ctx.fillStyle = ramp('#A87340', 30); ctx.fillRect(0, 0, 32, 1);
    paintWoodPlank(ctx, 0, 25, 32, 7, '#9A6736', 143);
    for (let x = 2; x < 30; x += 4) {
      ctx.fillStyle = '#6D4625'; ctx.fillRect(x, 7, 1, 18);
      ctx.fillStyle = '#C49059'; ctx.fillRect(x + 1, 7, 1, 18);
      ctx.fillStyle = '#9A6838'; ctx.fillRect(x + 2, 7, 1, 18);
    }
    ctx.fillStyle = '#5A381D'; ctx.fillRect(11, 11, 10, 10);
    paintWoodPlank(ctx, 12, 12, 8, 8, '#BE8A54', 144);
    ctx.fillStyle = '#F472B6'; ctx.fillRect(14, 14, 2, 1); ctx.fillRect(17, 14, 2, 1); ctx.fillRect(13, 15, 6, 1);
    ctx.fillStyle = '#EC4899'; ctx.fillRect(14, 16, 4, 1);
    ctx.fillStyle = '#DB2777'; ctx.fillRect(15, 17, 2, 1);
  }));

  // 32x32 Quilted Stitched Double Bed Blanket with turned white sheet fold
  const bedBlanket = (hex: number) =>
    reg(makePixelTexture(32, (ctx) => {
      const base = `#${hex.toString(16).padStart(6, '0')}`;
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          if (y < 4) {
            ctx.fillStyle = ramp('#F5F2EC', y === 3 ? -18 : fbm(x, y, 4, 150) * 10);
          } else {
            const quilt = Math.sin(x * 0.4) * Math.sin(y * 0.4) * 10;
            const seam = (x % 8 === 0 || y % 8 === 0) ? -18 : 0;
            const n = fbm(x, y, 4.5, 151) * 12;
            ctx.fillStyle = ramp(base, Math.round((quilt + seam + n) / 4) * 4);
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = ramp(base, -40);
      ctx.fillRect(0, 4, 32, 1);
    }));

  // 32x32 Smooth Shaded Villager Skin (no noisy confetti!)
  const villagerSkin = (skin: string, seed = 140) =>
    reg(makePixelTexture(32, (ctx) => {
      paintShadedBlock(ctx, 0, 0, 32, 32, skin, seed, 6, 16, 10, 4);
    }));

  // 32x32 Side/Back Flowing Hair Panel
  const villagerHairSide = (hair: string, skin: string, hairLong = false, seed = 141) =>
    reg(makePixelTexture(32, (ctx) => {
      paintShadedBlock(ctx, 0, 0, 32, 32, skin, seed, 6, 14, 10, 4);
      const hairH = hairLong ? 27 : 12;
      for (let y = 0; y < hairH; y++) {
        for (let x = 0; x < 32; x++) {
          const drip = hairLong && y > 22 && (x % 5 === 0);
          if (!drip) {
            const strand = Math.sin((x + fbm(x, y, 4, seed + 5) * 3) * 0.85) * 10;
            const sheen = Math.exp(-Math.pow((y - hairH * 0.32) / (hairH * 0.25), 2)) * 16;
            const edge = y === hairH - 1 ? -18 : 0;
            ctx.fillStyle = ramp(hair, Math.round((strand + sheen + edge) / 4) * 4);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }));

  // 32x32 Classic Expressive Minecraft Villager Face (Vanilla + Faithful proportions matching Image 2)
  const villagerFace = (opts: VillagerFaceOpts) =>
    reg(makePixelTexture(32, (ctx) => {
      const { skin, hair, browColor, eyeColor = '#16A34A', blush, hairLong, redBow, flowerCrown, isElder, seed = 144 } = opts;
      const hBase = isElder ? '#CBD5E1' : hair;
      paintShadedBlock(ctx, 0, 0, 32, 32, skin, seed, 6, 12, 8, 4);

      // Soft forehead glow & chin ambient shadow
      const fGrad = ctx.createRadialGradient(16, 10, 2, 16, 10, 12);
      fGrad.addColorStop(0, ramp(skin, 18, 0.32));
      fGrad.addColorStop(1, ramp(skin, 0, 0));
      ctx.fillStyle = fGrad;
      ctx.fillRect(0, 0, 32, 22);
      ctx.fillStyle = 'rgba(42,24,14,0.16)';
      ctx.fillRect(0, 29, 32, 3);

      // Hair cap only if character wears hair (female, babies, flower crown), classic bare brow for traditional adult male villagers unless tinted
      if (hairLong || redBow || flowerCrown || isElder) {
        const hairH = hairLong ? 7 : 6;
        for (let y = 0; y < hairH; y++) {
          for (let x = 0; x < 32; x++) {
            const parting = y >= 4 && ((x >= 9 && x <= 12) || (x >= 19 && x <= 22));
            if (!parting) {
              const strand = Math.sin((x + fbm(x, y, 4, seed + 2) * 2.5) * 0.85) * 10;
              const sheen = y === 2 ? 14 : 0;
              ctx.fillStyle = ramp(hBase, Math.round((strand + sheen + (y === hairH - 1 ? -14 : 0)) / 4) * 4);
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }
      if (hairLong) {
        for (let y = 6; y < 27; y++) {
          for (let x = 0; x < 4; x++) {
            const d = Math.sin(x * 1.1) * 10 + (y === 26 ? -18 : 0);
            ctx.fillStyle = ramp(hBase, d);
            ctx.fillRect(x, y, 1, 1);
            ctx.fillRect(31 - x, y, 1, 1);
          }
        }
      }

      // Authentic Villager Brow / Unibrow (separated slender brows for females/babies, bold brow for adult male)
      const brow = isElder ? '#E2E8F0' : (browColor ?? '#3A2216');
      if (hairLong || blush) {
        ctx.fillStyle = ramp(brow, -4);
        ctx.fillRect(4, 12, 8, 2);
        ctx.fillRect(20, 12, 8, 2);
      } else {
        ctx.fillStyle = ramp(brow, 4);
        ctx.fillRect(4, 11, 24, 3);
        ctx.fillStyle = ramp(brow, -16);
        ctx.fillRect(4, 14, 24, 1);
      }

      // Crisp Vanilla-Faithful Eyes: bright outer sclera + rich iris + dark upper lash + white glint
      const drawEye = (ex: number, ey: number, isLeft: boolean) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(ex, ey, 8, 5);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(ex, ey, 8, 1);
        if (hairLong || blush) {
          ctx.fillStyle = '#24150E';
          ctx.fillRect(ex, ey, 8, 1);
        }
        const ix = isLeft ? ex + 3 : ex + 1;
        for (let dy = 0; dy < 5; dy++) {
          ctx.fillStyle = lerpColor(ramp(eyeColor, -34), ramp(eyeColor, 36), dy / 4);
          ctx.fillRect(ix, ey + dy, 4, 1);
        }
        ctx.fillStyle = '#0F1A14';
        ctx.fillRect(ix + 1, ey + 1, 2, 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(ix, ey + 1, 1, 1);
        ctx.fillStyle = ramp(skin, -18);
        ctx.fillRect(ex, ey + 5, 8, 1);
      };
      drawEye(4, 15, true);
      drawEye(20, 15, false);

      // Soft radial rosy cheeks on female/baby characters
      if (blush) {
        for (const cx of [5.5, 26.5]) {
          const bGrad = ctx.createRadialGradient(cx, 23, 0.5, cx, 23, 4.2);
          bGrad.addColorStop(0, 'rgba(232,126,132,0.68)');
          bGrad.addColorStop(1, 'rgba(232,126,132,0)');
          ctx.fillStyle = bGrad;
          ctx.fillRect(cx - 5, 19, 10, 8);
        }
      }

      // Classic subtle villager mouth line under nose
      ctx.fillStyle = ramp(skin, -42);
      ctx.fillRect(13, 27, 6, 1);

      if (redBow) {
        ctx.fillStyle = '#7F1D1D'; ctx.fillRect(19, 1, 11, 7);
        ctx.fillStyle = '#DC2626'; ctx.fillRect(20, 2, 4, 5);
        ctx.fillStyle = '#EF4444'; ctx.fillRect(25, 2, 4, 5);
        ctx.fillStyle = '#991B1B'; ctx.fillRect(24, 3, 2, 3);
        ctx.fillStyle = '#FCA5A5'; ctx.fillRect(20, 2, 2, 1); ctx.fillRect(26, 2, 2, 1);
      }

      if (flowerCrown) {
        for (let x = 0; x < 32; x++) {
          const wave = Math.round(Math.sin(x * 0.45) * 0.8);
          ctx.fillStyle = x % 2 === 0 ? '#5BA446' : '#3C752B';
          ctx.fillRect(x, 5 + wave, 1, 2);
        }
        const blooms: [number, number, string, string][] = [
          [5, 4, '#F472B6', '#FCE7F3'],
          [11, 5, '#FACC15', '#FEF9C3'],
          [17, 4, '#FFFFFF', '#FDE047'],
          [23, 5, '#FB7185', '#FFE4E6'],
          [28, 4, '#F472B6', '#FCE7F3'],
        ];
        for (const [bx, by, petal, center] of blooms) {
          ctx.fillStyle = petal;
          ctx.fillRect(bx - 1, by, 3, 1);
          ctx.fillRect(bx, by - 1, 1, 3);
          ctx.fillStyle = center;
          ctx.fillRect(bx, by, 1, 1);
        }
      }
    }));

  // 32x32 Woven Pleated Villager Robe / Pinafore / Vestments
  const villagerRobe = (opts: VillagerRobeOpts) =>
    reg(makePixelTexture(32, (ctx) => {
      const { robeColor, apronColor, trimColor, isOfficiant, isMayor, babyStyle, seed = 155 } = opts;
      const base = `#${robeColor.toString(16).padStart(6, '0')}`;
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const fold = Math.sin(x * 0.65) * 14;
          const weave = fbm(x, y, 4.5, seed) * 14;
          const hemAo = y >= 29 ? -22 : y <= 1 ? 10 : 0;
          ctx.fillStyle = ramp(base, Math.round((fold + weave + hemAo) / 4) * 4);
          ctx.fillRect(x, y, 1, 1);
        }
      }

      if (babyStyle === 'girl') {
        paintShadedBlock(ctx, 8, 3, 16, 23, '#F5E7EA', seed + 4, 4, 12, 14, 4);
        // Waist ribbon & tiny bow
        ctx.fillStyle = '#8E4E5E'; ctx.fillRect(0, 14, 32, 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(14, 14, 4, 2);
        ctx.fillStyle = '#E87992'; ctx.fillRect(15, 15, 2, 1);
        // Scalloped white lace hem
        for (let x = 0; x < 32; x += 2) {
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, 28, 1, 2);
        }
      } else if (babyStyle === 'boy') {
        paintShadedBlock(ctx, 0, 14, 32, 4, '#5B3921', seed + 5, 3, 12, 14, 4);
        ctx.fillStyle = '#CA8A04'; ctx.fillRect(13, 14, 6, 4);
        ctx.fillStyle = '#4A2F1C'; ctx.fillRect(14, 15, 4, 2);
        ctx.fillStyle = '#FEF08A'; ctx.fillRect(13, 14, 2, 1);
        paintShadedBlock(ctx, 0, 28, 32, 4, '#4A2F1C', seed + 6, 3, 10, 14, 4);
      } else if (apronColor !== undefined) {
        const apHex = `#${apronColor.toString(16).padStart(6, '0')}`;
        paintShadedBlock(ctx, 6, 2, 20, 24, apHex, seed + 7, 4.5, 12, 16, 4);
        for (let y = 2; y < 26; y += 2) {
          ctx.fillStyle = ramp(apHex, -32);
          ctx.fillRect(7, y, 1, 1);
          ctx.fillRect(24, y, 1, 1);
        }
        ctx.fillStyle = ramp(apHex, -26);
        ctx.fillRect(6, 12, 20, 2);
      }

      if (trimColor !== undefined) {
        const tHex = `#${trimColor.toString(16).padStart(6, '0')}`;
        ctx.fillStyle = tHex;
        ctx.fillRect(0, 0, 32, 2);
        ctx.fillRect(0, 28, 32, 3);
        ctx.fillStyle = ramp(tHex, 30);
        ctx.fillRect(0, 28, 32, 1);
      }

      if (isOfficiant) {
        paintShadedBlock(ctx, 12, 0, 8, 30, '#D97706', seed + 8, 3, 16, 18, 4);
        ctx.fillStyle = '#FEF08A'; ctx.fillRect(14, 1, 4, 26);
        for (const cy of [7, 15, 22]) {
          ctx.fillStyle = '#9F1D28';
          ctx.fillRect(15, cy, 2, 5);
          ctx.fillRect(14, cy + 1, 4, 2);
        }
      }

      if (isMayor) {
        for (let i = 0; i < 30; i++) {
          const sx = Math.min(27, Math.floor(i * 0.85));
          ctx.fillStyle = '#DC2626'; ctx.fillRect(sx, i, 5, 1);
          ctx.fillStyle = '#FDE047'; ctx.fillRect(sx, i, 1, 1);
          ctx.fillStyle = '#CA8A04'; ctx.fillRect(sx + 4, i, 1, 1);
        }
        ctx.fillStyle = '#FACC15'; ctx.fillRect(12, 9, 6, 6);
        ctx.fillStyle = '#EF4444'; ctx.fillRect(14, 11, 2, 2);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(13, 10, 1, 1);
      }
    }));

  const villagerSleeve = (robeColor: number, trimColor?: number, seed = 166) =>
    reg(makePixelTexture(32, (ctx) => {
      const base = `#${robeColor.toString(16).padStart(6, '0')}`;
      paintShadedBlock(ctx, 0, 0, 32, 32, base, seed, 4.5, 18, 12, 4);
      if (trimColor !== undefined) {
        const tHex = `#${trimColor.toString(16).padStart(6, '0')}`;
        ctx.fillStyle = tHex; ctx.fillRect(0, 24, 32, 4);
        ctx.fillStyle = ramp(tHex, 28); ctx.fillRect(0, 24, 32, 1);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 29, 32, 3);
    }));

  const floatingHeart = (glyph: 'courting' | 'engaged' | 'married' | 'widowed') => {
    const tex = makePixelTexture(32, (ctx) => {
      ctx.clearRect(0, 0, 32, 32);

      const paintPattern = (rows: string[], palette: Record<string, string>, ox = 0, oy = 0) => {
        for (let r = 0; r < rows.length; r++) {
          const line = rows[r];
          for (let c = 0; c < line.length; c++) {
            const ch = line[c];
            const col = palette[ch];
            if (col) {
              ctx.fillStyle = col;
              ctx.fillRect((c + ox) * 2, (r + oy) * 2, 2, 2);
            }
          }
        }
      };

      if (glyph === 'courting') {
        // Pink outline Minecraft heart (11x10 centered in 16x16 grid)
        paintPattern(
          [
            '..OO...OO..',
            '.OPPI.IPPO.',
            'OPPPPOPPPPO',
            'OP..PPP..PO',
            'OP.......PO',
            '.OP.....PO.',
            '..OP...PO..',
            '...OP.PO...',
            '....OPO....',
            '.....O.....',
          ],
          { O: '#831843', P: '#F9A8D4', I: '#FCE7F3' },
          2,
          3
        );
      } else if (glyph === 'engaged') {
        // Gold outline heart + diamond engagement ring accent
        paintPattern(
          [
            '.OO...OO....DDD.',
            'OGGI.IGGO..DWWWD',
            'OGGGOGGGGO.DGGGD',
            'OG.....GGO.GGGG.',
            'OG.....GGO.GGGG.',
            '.OG...GGO..GGGG.',
            '..OG.GGO....GG..',
            '...OGGO.........',
            '....OO..........',
          ],
          {
            O: '#78350F',
            G: '#FACC15',
            I: '#FEF9C3',
            D: '#38BDF8',
            W: '#E0F2FE',
          },
          0,
          3
        );
      } else if (glyph === 'married') {
        // Classic Minecraft solid shaded red heart
        paintPattern(
          [
            '..OO...OO..',
            '.ORRO.ORRO.',
            'ORWWROORRRO',
            'ORWWRRRRRRO',
            'ORRRRRRRRRO',
            '.ORRRRRRRO.',
            '..ORRRRRO..',
            '...ORRRO...',
            '....ORO....',
            '.....O.....',
          ],
          { O: '#450A0A', R: '#EF4444', W: '#FCA5A5' },
          2,
          3
        );
      } else {
        // Slate/gray split broken heart (Sec. 5.2 Widowed)
        paintPattern(
          [
            '..OO....OO..',
            '.OSSO..OSSO.',
            'OSLLSO.OSSSO',
            'OSSSSO..OSSO',
            'OSSSSO.OSSSO',
            '.OSSO..OSSO.',
            '..OSO...OSO.',
            '...OO...OO..',
            '....O...O...',
          ],
          { O: '#1E293B', S: '#94A3B8', L: '#CBD5E1' },
          2,
          3
        );
      }
    });
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return reg(tex);
  };

  return {
    grassTop,
    grassSide,
    dirt,
    stoneBricks,
    cobble,
    oakPlanks,
    spruceRoof,
    oakLog,
    oakLeaves,
    lanternBody,
    poppyFlower,
    dandelionFlower,
    windowGlow,
    parchment,
    altarCloth,
    altarSide,
    cradleWood,
    bedBlanket,
    villagerSkin,
    villagerHairSide,
    villagerFace,
    villagerRobe,
    villagerSleeve,
    floatingHeart,
    dispose: () => {
      for (const t of tracked) t.dispose();
    },
  };
}
