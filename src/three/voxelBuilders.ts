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
  const repX = Math.max(1, Math.round(w * 0.65));
  const repZ = Math.max(1, Math.round(d * 0.65));

  const topTex = (topKind === 'stone' ? tex.stoneBricks : topKind === 'cobble' ? tex.cobble : tex.grassTop).clone();
  topTex.needsUpdate = true;
  topTex.repeat.set(repX, repZ);

  const sideTex = (topKind === 'grass' ? tex.grassSide : tex.stoneBricks).clone();
  sideTex.needsUpdate = true;
  sideTex.repeat.set(repX, 1);

  const sideZTex = (topKind === 'grass' ? tex.grassSide : tex.stoneBricks).clone();
  sideZTex.needsUpdate = true;
  sideZTex.repeat.set(repZ, 1);

  const dirtTex = tex.dirt.clone();
  dirtTex.needsUpdate = true;
  dirtTex.repeat.set(repX, repZ);

  const sideXMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.9, metalness: 0.0 });
  const sideZMat = new THREE.MeshStandardMaterial({ map: sideZTex, roughness: 0.9, metalness: 0.0 });
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.88, metalness: 0.0 });
  const botMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.95, metalness: 0.0 });

  // Crisp 1-unit thick Minecraft island base (clean overhanging grass turf on all 4 faces)
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.92, d),
    [sideZMat, sideZMat, topMat, botMat, sideXMat, sideXMat]
  );
  slab.position.y = -0.46;
  slab.receiveShadow = true;
  group.add(slab);

  if (topKind === 'grass') {
    const subTex = tex.dirt.clone();
    subTex.needsUpdate = true;
    subTex.repeat.set(repX, 0.4);
    const subMat = new THREE.MeshStandardMaterial({ map: subTex, roughness: 0.96, metalness: 0.0 });
    const dirtLayer = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), subMat);
    dirtLayer.position.y = -1.1;
    group.add(dirtLayer);
  }
  return group;
}

export function createStonePath(tex: VoxelTextureLib, w: number, d: number, x = 0, z = 0): THREE.Mesh {
  const t = tex.stoneBricks.clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(1, Math.round(w * 0.6)), Math.max(1, Math.round(d * 0.6)));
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

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.86, 3.6, 0.86), logMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const canopyBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 3.8), leafMat);
  canopyBase.position.y = 3.7;
  canopyBase.castShadow = true;
  canopyBase.receiveShadow = true;
  g.add(canopyBase);

  const canopyMid = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.1, 3.1), leafMat);
  canopyMid.position.y = 4.65;
  canopyMid.castShadow = true;
  g.add(canopyMid);

  const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 1.9), leafMat);
  canopyTop.position.y = 5.4;
  canopyTop.castShadow = true;
  g.add(canopyTop);

  g.scale.setScalar(scale);
  return g;
}

export function createLanternPost(tex: VoxelTextureLib, height = 2.8, armDir: 1 | -1 = 1): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.45, metalness: 0.65 });
  const glowMat = new THREE.MeshStandardMaterial({
    map: tex.lanternBody,
    emissiveMap: tex.lanternBody,
    emissive: 0xffc66d,
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, height, 0.24), woodMat);
  post.position.y = height / 2;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.18), woodMat);
  arm.position.set(armDir * 0.34, height - 0.1, 0);
  g.add(arm);

  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), ironMat);
  chain.position.set(armDir * 0.62, height - 0.27, 0);
  g.add(chain);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), ironMat);
  cap.position.set(armDir * 0.62, height - 0.39, 0);
  g.add(cap);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), glowMat);
  lamp.position.set(armDir * 0.62, height - 0.62, 0);
  g.add(lamp);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), ironMat);
  base.position.set(armDir * 0.62, height - 0.84, 0);
  g.add(base);

  return g;
}

export function createFlower(kind: 'poppy' | 'dandelion', tex?: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x357424, roughness: 0.9 });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), stemMat);
  stem.position.y = 0.22;
  g.add(stem);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.08), stemMat);
  leaf.position.set(0.05, 0.2, 0);
  leaf.rotation.z = 0.35;
  g.add(leaf);

  const petalMat = tex
    ? new THREE.MeshStandardMaterial({
        map: kind === 'poppy' ? tex.poppyFlower : tex.dandelionFlower,
        roughness: 0.65,
      })
    : new THREE.MeshStandardMaterial({
        color: kind === 'poppy' ? 0xdc2626 : 0xfacc15,
        roughness: 0.62,
      });

  const petal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), petalMat);
  petal.position.y = 0.5;
  g.add(petal);

  const center = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.14),
    new THREE.MeshStandardMaterial({ color: kind === 'poppy' ? 0x1e1b18 : 0xca8a04, roughness: 0.7 })
  );
  center.position.y = 0.58;
  g.add(center);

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
    map: opts.hairLong || opts.redBow || opts.flowerCrown || opts.isElder
      ? tex.villagerHairSide(hair, skin, opts.hairLong, seed + 2)
      : tex.villagerSkin(skin, seed + 2),
    roughness: 0.86,
  });
  const hairTopMat = new THREE.MeshStandardMaterial({
    map: opts.hairLong || opts.redBow || opts.flowerCrown || opts.isElder
      ? tex.villagerSkin(hair, seed + 3)
      : tex.villagerSkin(skin, seed + 3),
    roughness: 0.88,
  });
  const hairBlockMat = new THREE.MeshStandardMaterial({
    map: tex.villagerSkin(hair, seed + 8),
    roughness: 0.86,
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
    roughness: 0.78,
  });

  if (opts.isBaby) {
    // Native Minecraft Chibi Baby Proportions (oversized square/tall head + compact torso & cute dangling side arms!)
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.3, 0.24),
      [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
    );
    skirt.position.y = 0.15;
    skirt.castShadow = true;
    g.add(skirt);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.3, 0.26),
      [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
    );
    torso.position.y = 0.44;
    torso.castShadow = true;
    g.add(torso);

    for (const side of [-1, 1]) {
      const babyArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.13), skinMat);
      babyArm.position.set(side * 0.25, 0.43, 0);
      babyArm.castShadow = true;
      g.add(babyArm);
    }

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.54, 0.48),
      [hairSideMat, hairSideMat, hairTopMat, skinMat, faceMat, hairSideMat]
    );
    head.position.y = 0.86;
    head.castShadow = true;
    g.add(head);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.13), skinMat);
    nose.position.set(0, 0.74, 0.28);
    g.add(nose);

    if (opts.hairLong) {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.08), hairBlockMat);
      backHair.position.set(0, 0.78, -0.24);
      g.add(backHair);
    }

    if (opts.redBow) {
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
      const bowCenter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }));
      bowCenter.position.set(0.2, 1.13, 0.21);
      g.add(bowCenter);
      const bowL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.07), bowMat);
      bowL.position.set(0.13, 1.15, 0.22);
      g.add(bowL);
      const bowR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.07), bowMat);
      bowR.position.set(0.27, 1.15, 0.22);
      g.add(bowR);
    }

    return g;
  }

  // Adult Minecraft Villager Proportions (tall robe + sloped crossed sleeves + tall villager head & nose)
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.74, 0.4),
    [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
  );
  skirt.position.y = 0.37;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  g.add(skirt);

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.62, 0.42),
    [plainRobeMat, plainRobeMat, plainRobeMat, plainRobeMat, robeMat, plainRobeMat]
  );
  torso.position.y = 1.04;
  torso.castShadow = true;
  g.add(torso);

  if (opts.raisedArms) {
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.22), sleeveMat);
      arm.position.set(side * 0.45, 1.28, 0.2);
      arm.rotation.x = -Math.PI / 2.6;
      arm.castShadow = true;
      g.add(arm);
    }
  } else {
    // Classic Minecraft villager angled folded sleeves + joined chest cuff
    for (const side of [-1, 1]) {
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.48, 0.21), sleeveMat);
      upperArm.position.set(side * 0.42, 1.13, 0.11);
      upperArm.rotation.x = -0.72;
      upperArm.castShadow = true;
      g.add(upperArm);
    }
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.23), sleeveMat);
    forearm.position.set(0, 0.94, 0.28);
    forearm.rotation.x = -0.45;
    forearm.castShadow = true;
    g.add(forearm);
  }

  // Tall classic Minecraft Villager head (0.56 x 0.68 x 0.56)
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.68, 0.56),
    [hairSideMat, hairSideMat, hairTopMat, skinMat, faceMat, hairSideMat]
  );
  head.position.y = 1.69;
  head.castShadow = true;
  g.add(head);

  // Classic protruding hanging villager nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.17), skinMat);
  nose.position.set(0, 1.52, 0.35);
  g.add(nose);

  // 3D Sculpted Long Hair Curtain & Side Locks (matching Female Villager in Image 2)
  if (opts.hairLong) {
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.6), hairBlockMat);
    hairTop.position.set(0, 2.02, -0.01);
    g.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.86, 0.1), hairBlockMat);
    hairBack.position.set(0, 1.58, -0.27);
    hairBack.castShadow = true;
    g.add(hairBack);

    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.18), hairBlockMat);
      sideLock.position.set(side * 0.29, 1.64, 0.12);
      g.add(sideLock);
    }
  }

  // Officiant / Mayor Crown Cap (matching Mayor in Image 2 bottom-right)
  if (opts.isOfficiant || opts.isMayor) {
    const hatColor = opts.isOfficiant ? 0x7f1d1d : 0xb91c1c;
    const crownBand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), trimMat);
    crownBand.position.y = 2.04;
    g.add(crownBand);

    const hatTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.18, 0.52),
      new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.65 })
    );
    hatTop.position.y = 2.18;
    g.add(hatTop);
  }

  // Blossom vine crown with voxel petals
  if (opts.flowerCrown) {
    const vine = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.08, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x4d9236, roughness: 0.8 })
    );
    vine.position.y = 2.0;
    g.add(vine);
    const blooms: [number, number, number][] = [
      [-0.2, 0.31, 0xf9a8d4],
      [-0.04, 0.32, 0xfde047],
      [0.12, 0.31, 0xffffff],
      [0.24, 0.3, 0xf472b6],
      [-0.31, 0.08, 0xfca5a5],
      [0.31, 0.06, 0xf9a8d4],
    ];
    for (const [bx, bz, col] of blooms) {
      const petal = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.1),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
      );
      petal.position.set(bx, 2.05, bz);
      g.add(petal);
    }
  }

  // Optional held gift item
  if (opts.holdingGift === 'poppy') {
    const pop = createFlower('poppy', tex);
    pop.position.set(0.32, 0.84, 0.42);
    pop.rotation.x = 0.25;
    pop.scale.setScalar(0.85);
    g.add(pop);
  } else if (opts.holdingGift === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.04, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.85 })
    );
    ring.position.set(0, 1.12, 0.43);
    g.add(ring);
  } else if (opts.holdingGift === 'book') {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 })
    );
    book.position.set(0.24, 1.06, 0.41);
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
    sprite.scale.set(0.68, 0.68, 1);
    sprite.position.set(0, 2.58, 0);
    sprite.userData.isFloatingHeart = true;
    sprite.userData.baseY = 2.58;
    g.add(sprite);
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

  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 5.2), stoneMat);
  base.position.y = 0.2;
  base.receiveShadow = true;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 4.6), plankMat);
  body.position.y = 2.0;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const sx of [-3.3, 3.3]) {
    for (const sz of [-2.3, 2.3]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), logMat);
      pillar.position.set(sx, 2.1, sz);
      pillar.castShadow = true;
      g.add(pillar);
    }
  }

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

  const steps = 4;
  for (let i = 0; i < steps; i++) {
    const depth = 5.4 - i * 1.1;
    const y = 3.7 + i * 0.55;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.56, depth), roofMat);
    tier.position.y = y;
    tier.castShadow = true;
    g.add(tier);
  }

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

  for (const lx of [-0.88, 0.88]) {
    for (const lz of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), woodMat);
      leg.position.set(lx, 0.14, lz);
      g.add(leg);
    }
  }

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 2.04), woodMat);
  frame.position.y = 0.36;
  frame.castShadow = true;
  g.add(frame);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 1.42), sheetMat);
  blanket.position.set(0, 0.62, 0.28);
  blanket.castShadow = true;
  g.add(blanket);

  for (const px of [-0.48, 0.48]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 0.56), pillowMat);
    pillow.position.set(px, 0.62, -0.7);
    g.add(pillow);
  }

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.58, 0.14), woodMat);
  board.position.set(0, 0.76, -1.0);
  g.add(board);

  return g;
}

export function createCradle(tex: VoxelTextureLib, occupied = true): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.cradleWood, roughness: 0.82 });
  const woolMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 1.38), woolMat);
  base.position.y = 0.34;
  base.castShadow = true;
  g.add(base);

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
    baby.position.set(0, 0.34, -0.08);
    baby.rotation.x = -Math.PI / 2.2;
    g.add(baby);
  }

  return g;
}

export function createRegistryBoard(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.86 });
  const plankMat = new THREE.MeshStandardMaterial({ map: tex.oakPlanks, roughness: 0.84 });
  const bookMat = new THREE.MeshStandardMaterial({ map: tex.parchment, roughness: 0.7 });
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.2, 1.16), woodMat);
  base.position.y = 0.1;
  g.add(base);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.76), plankMat);
  collar.position.y = 0.26;
  g.add(collar);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.46), woodMat);
  post.position.y = 0.74;
  post.castShadow = true;
  g.add(post);

  const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.94), plankMat);
  lectern.position.y = 1.28;
  lectern.rotation.x = 0.34;
  lectern.castShadow = true;
  g.add(lectern);

  const cover = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.74), coverMat);
  cover.position.set(0, 1.36, 0.02);
  cover.rotation.x = 0.34;
  g.add(cover);

  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.68), bookMat);
  ledger.position.set(0, 1.4, 0.02);
  ledger.rotation.x = 0.34;
  g.add(ledger);

  return g;
}

export function createDraftingTable(tex: VoxelTextureLib): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.88 });
  const plankMat = new THREE.MeshStandardMaterial({ map: tex.oakPlanks, roughness: 0.84 });
  const paperMat = new THREE.MeshStandardMaterial({ map: tex.parchment, roughness: 0.72 });
  const sealMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const lampMat = new THREE.MeshStandardMaterial({
    map: tex.lanternBody,
    emissiveMap: tex.lanternBody,
    emissive: 0xffc66d,
    emissiveIntensity: 0.9,
  });

  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), woodMat);
      leg.position.set(lx, 0.39, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.94), plankMat);
  top.position.y = 0.82;
  top.castShadow = true;
  g.add(top);

  const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.58), paperMat);
  scroll.position.set(-0.14, 0.9, 0.04);
  scroll.rotation.y = 0.12;
  g.add(scroll);

  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), sealMat);
  seal.position.set(0.06, 0.93, 0.16);
  g.add(seal);

  const miniLamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), lampMat);
  miniLamp.position.set(0.42, 1.02, -0.2);
  g.add(miniLamp);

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

  const poppy = createFlower('poppy', tex);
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
