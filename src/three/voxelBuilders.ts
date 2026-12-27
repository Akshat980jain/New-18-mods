import * as THREE from 'three';
import { VoxelTextureLib } from './voxelTextures';

export interface VillagerBuildOpts {
  robeColor: number;
  apronColor?: number;
  trimColor?: number;
  skinColor?: string;
  hairColor?: string;
  eyeColor?: string;
  blush?: boolean;
  hairLong?: boolean;
  redBow?: boolean;
  isBaby?: boolean;
  babyStyle?: 'boy' | 'girl';
  isOfficiant?: boolean;
  isMayor?: boolean;
  isElder?: boolean;
  raisedArms?: boolean;
  flowerCrown?: boolean;
  heartGlyph?: 'courting' | 'engaged' | 'married' | 'widowed';
  holdingGift?: 'poppy' | 'ring' | 'cake' | 'book';
}

export function createTerrainBlock(
  tex: VoxelTextureLib,
  w: number,
  d: number,
  topKind: 'grass' | 'stone' | 'cobble' = 'grass'
): THREE.Group {
  const group = new THREE.Group();
  const topTex = topKind === 'stone' ? tex.stoneBricks.clone() : topKind === 'cobble' ? tex.cobble.clone() : tex.grassTop.clone();
  topTex.needsUpdate = true;
  topTex.repeat.set(w / 2, d / 2);

  const sideTex = topKind === 'grass' ? tex.grassSide.clone() : tex.stoneBricks.clone();
  sideTex.needsUpdate = true;
  sideTex.repeat.set(w / 2, 0.5);

  const dirtTex = tex.dirt.clone();
  dirtTex.needsUpdate = true;
  dirtTex.repeat.set(w / 2, d / 2);

  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.92, metalness: 0.0 });
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.9, metalness: 0.0 });
  const botMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.95, metalness: 0.0 });

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.9, d),
    [sideMat, sideMat, topMat, botMat, sideMat, sideMat]
  );
  slab.position.y = -0.45;
  slab.receiveShadow = true;
  group.add(slab);

  if (topKind === 'grass') {
    const subMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.96, metalness: 0.0 });
    const dirtLayer = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.55, d - 0.04), subMat);
    dirtLayer.position.y = -1.16;
    group.add(dirtLayer);
  }
  return group;
}

export function createStonePath(tex: VoxelTextureLib, w: number, d: number, x = 0, z = 0): THREE.Mesh {
  const t = tex.stoneBricks.clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(1, w * 0.5), Math.max(1, d * 0.5));
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.05 });
  const path = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
  path.position.set(x, 0.04, z);
  path.receiveShadow = true;
  return path;
}

export function createOakTree(tex: VoxelTextureLib, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: tex.oakLeaves, roughness: 0.85 });

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 0.85), logMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 3.8), leafMat);
  canopy1.position.y = 3.9;
  canopy1.castShadow = true;
  canopy1.receiveShadow = true;
  g.add(canopy1);

  const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 2.6), leafMat);
  canopy2.position.y = 5.1;
  canopy2.castShadow = true;
  g.add(canopy2);

  g.scale.setScalar(scale);
  return g;
}

export function createLanternPost(tex: VoxelTextureLib, height = 2.8, armDir: 1 | -1 = 1): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.9 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.4, metalness: 0.7 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xffa733,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, height, 0.24), woodMat);
  post.position.y = height / 2;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.18), woodMat);
  arm.position.set(armDir * 0.34, height - 0.1, 0);
  g.add(arm);

  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), ironMat);
  chain.position.set(armDir * 0.62, height - 0.28, 0);
  g.add(chain);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), ironMat);
  cap.position.set(armDir * 0.62, height - 0.4, 0);
  g.add(cap);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), glowMat);
  lamp.position.set(armDir * 0.62, height - 0.64, 0);
  g.add(lamp);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), ironMat);
  base.position.set(armDir * 0.62, height - 0.86, 0);
  g.add(base);

  return g;
}

export function createFlower(kind: 'poppy' | 'dandelion'): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.48, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3b7a2a, roughness: 0.9 })
  );
  stem.position.y = 0.24;
  g.add(stem);

  const petal = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.24, 0.28),
    new THREE.MeshStandardMaterial({
      color: kind === 'poppy' ? 0xdc2626 : 0xfacc15,
      emissive: kind === 'poppy' ? 0x3b0707 : 0x3a2d00,
      emissiveIntensity: 0.25,
      roughness: 0.6,
    })
  );
  petal.position.y = 0.56;
  g.add(petal);
  return g;
}

export function createMinecraftVillager(tex: VoxelTextureLib, opts: VillagerBuildOpts): THREE.Group {
  const g = new THREE.Group();
  const skin = opts.skinColor ?? '#C59272';
  const hair = opts.isElder ? '#CBD5E1' : (opts.hairColor ?? '#4A3122');
  const seed = Math.abs((opts.robeColor ^ (opts.isBaby ? 97 : 13)) % 997);

  const skinMat = new THREE.MeshStandardMaterial({
    map: tex.villagerSkin(skin, seed + 1),
    roughness: 0.84,
  });
  const hairSideMat = new THREE.MeshStandardMaterial({
    map: tex.villagerHairSide(hair, skin, opts.hairLong, seed + 2),
    roughness: 0.86,
  });
  const hairTopMat = new THREE.MeshStandardMaterial({
    map: tex.villagerSkin(hair, seed + 3),
    roughness: 0.88,
  });
  const robeMat = new THREE.MeshStandardMaterial({
    map: tex.villagerRobe({
      robeColor: opts.robeColor,
      apronColor: opts.apronColor,
      trimColor: opts.trimColor,
      isOfficiant: opts.isOfficiant,
      isMayor: opts.isMayor,
      isBaby: opts.isBaby,
      babyStyle: opts.babyStyle,
      seed: seed + 4,
    }),
    roughness: 0.82,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    map: tex.villagerSleeve(opts.robeColor, opts.trimColor, seed + 5),
    roughness: 0.82,
  });
  const plainRobeMat = new THREE.MeshStandardMaterial({
    map: tex.villagerRobe({
      robeColor: opts.robeColor,
      trimColor: opts.trimColor,
      seed: seed + 6,
    }),
    roughness: 0.84,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimColor ?? 0xf59e0b, roughness: 0.32, metalness: 0.55 });

  // Lower body / legs with textured woven skirt + hem trim
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.82, 0.42),
    [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
  );
  skirt.position.y = 0.41;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  g.add(skirt);

  // Upper torso with textured front robes/sash/stole/pinafore
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.68, 0.46),
    [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
  );
  torso.position.y = 1.16;
  torso.castShadow = true;
  g.add(torso);

  // Arms (folded villager style or raised ceremony pose) with cuffed sleeve texture
  if (opts.raisedArms) {
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), sleeveMat);
      arm.position.set(side * 0.48, 1.42, 0.2);
      arm.rotation.x = -Math.PI / 2.6;
      arm.castShadow = true;
      g.add(arm);
    }
  } else {
    const crossed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.34), sleeveMat);
    crossed.position.set(0, 1.16, 0.2);
    crossed.castShadow = true;
    g.add(crossed);
  }

  // Head with authentic shaded Minecraft villager face, side hair, back hair & top hair
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex.villagerFace({
      skin,
      hair,
      eyeColor: opts.eyeColor,
      blush: opts.blush,
      hairLong: opts.hairLong,
      redBow: opts.redBow,
      flowerCrown: opts.flowerCrown,
      isElder: opts.isElder,
      seed: seed + 7,
    }),
    roughness: 0.8,
  });
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.74, 0.68),
    [hairSideMat, hairSideMat, hairTopMat, skinMat, faceMat, hairSideMat]
  );
  head.position.y = 1.87;
  head.castShadow = true;
  g.add(head);

  // Classic protruding villager nose with mottled shaded skin
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), skinMat);
  nose.position.set(0, 1.72, 0.41);
  g.add(nose);

  // Raised voxel red hair bow (matches attached baby girl villager PNG!)
  if (opts.redBow) {
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const bowCenter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }));
    bowCenter.position.set(0.28, 2.22, 0.28);
    g.add(bowCenter);
    const bowWingL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), bowMat);
    bowWingL.position.set(0.19, 2.25, 0.3);
    g.add(bowWingL);
    const bowWingR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), bowMat);
    bowWingR.position.set(0.36, 2.25, 0.3);
    g.add(bowWingR);
  }

  // Officiant / Mayor Hat / Crown
  if (opts.isOfficiant || opts.isMayor) {
    const hatColor = opts.isOfficiant ? 0x7f1d1d : 0xd97706;
    const crownBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.16, 0.74),
      trimMat
    );
    crownBand.position.y = 2.26;
    g.add(crownBand);

    const hatTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.62),
      new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.65 })
    );
    hatTop.position.y = 2.4;
    g.add(hatTop);
  }

  // Blossom vine crown with tiny pink/yellow/white voxel flowers (matches attached flower crown ref!)
  if (opts.flowerCrown) {
    const vine = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.08, 0.74),
      new THREE.MeshStandardMaterial({ color: 0x4d9236, roughness: 0.8 })
    );
    vine.position.y = 2.2;
    g.add(vine);
    const blooms: [number, number, number][] = [
      [-0.24, 0.37, 0xf9a8d4],
      [-0.06, 0.38, 0xfde047],
      [0.14, 0.37, 0xffffff],
      [0.28, 0.36, 0xf472b6],
      [-0.37, 0.1, 0xfca5a5],
      [0.37, 0.08, 0xf9a8d4],
    ];
    for (const [bx, bz, col] of blooms) {
      const petal = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.11),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
      );
      petal.position.set(bx, 2.25, bz);
      g.add(petal);
    }
  }

  // Optional held gift item
  if (opts.holdingGift === 'poppy') {
    const pop = createFlower('poppy');
    pop.position.set(0.38, 1.0, 0.48);
    pop.rotation.x = 0.25;
    pop.scale.setScalar(0.85);
    g.add(pop);
  } else if (opts.holdingGift === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.045, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 })
    );
    ring.position.set(0, 1.32, 0.46);
    g.add(ring);
  } else if (opts.holdingGift === 'book') {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 })
    );
    book.position.set(0.28, 1.24, 0.44);
    g.add(book);
  }

  // Floating relationship status sprite (Sec. 5.2)
  if (opts.heartGlyph) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.floatingHeart(opts.heartGlyph),
        transparent: true,
        depthWrite: false,
      })
    );
    sprite.scale.set(0.72, 0.72, 1);
    sprite.position.set(0, 2.86, 0);
    sprite.userData.isFloatingHeart = true;
    sprite.userData.baseY = 2.86;
    g.add(sprite);
  }

  if (opts.isBaby) {
    g.scale.setScalar(0.56);
  }

  return g;
}

export function createWeddingHall(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const plankMat = new THREE.MeshStandardMaterial({ map: tex.oakPlanks, roughness: 0.88 });
  const logMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.spruceRoof, roughness: 0.85 });
  const winMat = new THREE.MeshStandardMaterial({
    map: tex.windowGlow,
    emissive: 0xffa733,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneBricks, roughness: 0.88 });

  // Foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 5.2), stoneMat);
  base.position.y = 0.2;
  base.receiveShadow = true;
  g.add(base);

  // Walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 4.6), plankMat);
  body.position.y = 2.0;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Corner oak pillars
  for (const sx of [-3.3, 3.3]) {
    for (const sz of [-2.3, 2.3]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), logMat);
      pillar.position.set(sx, 2.1, sz);
      pillar.castShadow = true;
      g.add(pillar);
    }
  }

  // Door & glowing windows on front facade
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.9, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.9 })
  );
  door.position.set(0, 1.35, 2.32);
  g.add(door);

  for (const wx of [-1.9, 1.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.14), winMat);
    win.position.set(wx, 2.05, 2.32);
    g.add(win);
  }

  // Stepped gable spruce roof
  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const depth = 5.4 - i * 1.1;
    const y = 3.7 + i * 0.55;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.56, depth), roofMat);
    tier.position.y = y;
    tier.castShadow = true;
    g.add(tier);
  }

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.4, 0.85), stoneMat);
  chimney.position.set(2.1, 5.5, -0.6);
  g.add(chimney);

  return g;
}

export function createAltarStand(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.88 });
  const clothMat = new THREE.MeshStandardMaterial({ map: tex.altarCloth, roughness: 0.72 });
  const sideClothMat = new THREE.MeshStandardMaterial({ map: tex.altarSide, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 1.2), woodMat);
  plinth.position.y = 0.11;
  g.add(plinth);

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.92, 0.76),
    [sideClothMat, sideClothMat, woodMat, woodMat, sideClothMat, sideClothMat]
  );
  stand.position.y = 0.68;
  stand.castShadow = true;
  g.add(stand);

  const top = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.02), clothMat);
  top.position.y = 1.22;
  top.castShadow = true;
  g.add(top);

  // Two candles + flame embers
  for (const cx of [-0.36, 0.36]) {
    const candle = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
    );
    candle.position.set(cx, 1.47, 0);
    g.add(candle);

    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.12, 0.1),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xff9f1c,
        emissiveIntensity: 2.2,
      })
    );
    flame.position.set(cx, 1.7, 0);
    g.add(flame);
  }

  // Golden chalice centerpiece
  const cup = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.22), goldMat);
  cup.position.set(0, 1.44, 0);
  g.add(cup);

  return g;
}

export function createDoubleBed(tex: VoxelTextureLib, blanketHex = 0xdc2626): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakPlanks, roughness: 0.85 });
  const sheetMat = new THREE.MeshStandardMaterial({ map: tex.bedBlanket(blanketHex), roughness: 0.8 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });

  // Four legs
  for (const lx of [-0.88, 0.88]) {
    for (const lz of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), woodMat);
      leg.position.set(lx, 0.14, lz);
      g.add(leg);
    }
  }

  // Wide 2x2x1 mattress frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 2.04), woodMat);
  frame.position.y = 0.36;
  frame.castShadow = true;
  g.add(frame);

  // Double quilted blanket
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 1.42), sheetMat);
  blanket.position.set(0, 0.62, 0.28);
  blanket.castShadow = true;
  g.add(blanket);

  // Headboard pillows (two pillows for married couple)
  for (const px of [-0.48, 0.48]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.56), pillowMat);
    pillow.position.set(px, 0.62, -0.7);
    g.add(pillow);
  }

  // Wooden headboard
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.58, 0.14), woodMat);
  board.position.set(0, 0.76, -1.0);
  g.add(board);

  return g;
}

export function createCradle(tex: VoxelTextureLib, occupied = true): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.cradleWood, roughness: 0.82 });
  const woolMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });

  // Base mattress
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 1.38), woolMat);
  base.position.y = 0.34;
  base.castShadow = true;
  g.add(base);

  // Slatted carved side rails with heart motif
  for (const sx of [-0.56, 0.56]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 1.46), woodMat);
    rail.position.set(sx, 0.46, 0);
    g.add(rail);
  }
  for (const sz of [-0.68, 0.68]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.62, 0.12), woodMat);
    end.position.set(0, 0.51, sz);
    g.add(end);
  }

  if (occupied) {
    const baby = createMinecraftVillager(tex, {
      robeColor: 0x15803d,
      skinColor: '#C69676',
      isBaby: true,
    });
    baby.position.set(0, 0.32, -0.1);
    baby.rotation.x = -Math.PI / 2.2;
    g.add(baby);
  }

  return g;
}

export function createRegistryBoard(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.86 });
  const bookMat = new THREE.MeshStandardMaterial({ map: tex.parchment, roughness: 0.72 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.2, 1.12), woodMat);
  base.position.y = 0.1;
  g.add(base);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.1, 0.48), woodMat);
  post.position.y = 0.72;
  post.castShadow = true;
  g.add(post);

  const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.92), woodMat);
  lectern.position.y = 1.32;
  lectern.rotation.x = 0.35;
  lectern.castShadow = true;
  g.add(lectern);

  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.7), bookMat);
  ledger.position.set(0, 1.42, 0.02);
  ledger.rotation.x = 0.35;
  g.add(ledger);

  return g;
}

export function createGraveMarker(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stoneBricks, roughness: 0.92 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 1.2), stoneMat);
  base.position.y = 0.11;
  g.add(base);

  const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.28), stoneMat);
  vertical.position.set(0, 0.78, -0.25);
  vertical.castShadow = true;
  g.add(vertical);

  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.24), stoneMat);
  cross.position.set(0, 1.0, -0.25);
  g.add(cross);

  const poppy = createFlower('poppy');
  poppy.position.set(0.22, 0.22, 0.35);
  poppy.scale.setScalar(0.8);
  g.add(poppy);

  return g;
}

export function createStarfield(count = 190, _radius = 48): THREE.InstancedMesh {
  const starGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfef6d8, fog: false });
  const stars = new THREE.InstancedMesh(starGeo, starMat, count);
  const dummy = new THREE.Object3D();

  let s = 20261226;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    dummy.position.set(
      (rand() - 0.5) * 46,
      1.6 + rand() * 11.2,
      -17 - rand() * 14
    );
    const scale = 0.5 + rand() * 0.75;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  stars.instanceMatrix.needsUpdate = true;
  stars.computeBoundingSphere();
  return stars;
}
