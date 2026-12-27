import * as THREE from 'three';
import {
  createAltarStand,
  createCradle,
  createDoubleBed,
  createFlower,
  createGraveMarker,
  createLanternPost,
  createMinecraftVillager,
  createOakTree,
  createRegistryBoard,
  createStonePath,
  createTerrainBlock,
  createWeddingHall,
} from './voxelBuilders';
import { VoxelTextureLib } from './voxelTextures';

export type MiniDioramaId =
  | 'officiant'
  | 'courtship'
  | 'family_home'
  | 'registry_board'
  | 'wedding_hall'
  | 'mourning';

/**
 * Renders each feature card's 3D Minecraft voxel diorama once using a shared
 * WebGLRenderer so all 6 gallery cards display real crisp 3D voxel scenes
 * without spawning extra WebGL contexts (matches reference Screenshot 2).
 */
export function renderMiniDioramaSnapshots(
  renderer: THREE.WebGLRenderer,
  tex: VoxelTextureLib
): Record<MiniDioramaId, string> {
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevPixelRatio = renderer.getPixelRatio();
  const prevShadow = renderer.shadowMap.enabled;

  const w = 520;
  const h = 380;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = false;

  const cam = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
  const ids: MiniDioramaId[] = [
    'officiant',
    'courtship',
    'family_home',
    'registry_board',
    'wedding_hall',
    'mourning',
  ];

  const out = {} as Record<MiniDioramaId, string>;

  for (const id of ids) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b1a2a);

    const hemi = new THREE.HemisphereLight(0xb8c6ff, 0x2a2538, 1.35);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe9c2, 1.6);
    key.position.set(6, 10, 8);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x6c8cff, 0.65);
    rim.position.set(-6, 5, -6);
    scene.add(rim);

    if (id === 'officiant') {
      scene.add(createTerrainBlock(tex, 6.2, 5.2, 'stone'));
      const altar = createAltarStand(tex);
      altar.position.set(0, 0, -0.4);
      scene.add(altar);

      const officiant = createMinecraftVillager(tex, {
        robeColor: 0x8b1e24,
        apronColor: 0xf4ede0,
        trimColor: 0xeab308,
        isOfficiant: true,
        raisedArms: true,
      });
      officiant.position.set(0, 0, -1.5);
      scene.add(officiant);

      const bride = createMinecraftVillager(tex, {
        robeColor: 0xf1ece3,
        apronColor: 0xfffaf0,
        trimColor: 0xeab308,
        hairColor: '#6E4A34',
        hairLong: true,
        blush: true,
        eyeColor: '#4B3621',
        flowerCrown: true,
        heartGlyph: 'engaged',
      });
      bride.position.set(-1.35, 0, 0.65);
      bride.rotation.y = 0.55;
      scene.add(bride);

      const groom = createMinecraftVillager(tex, {
        robeColor: 0x1e3a8a,
        trimColor: 0xf59e0b,
        holdingGift: 'ring',
        heartGlyph: 'engaged',
      });
      groom.position.set(1.35, 0, 0.65);
      groom.rotation.y = -0.55;
      scene.add(groom);

      const warm = new THREE.PointLight(0xffa733, 4, 8);
      warm.position.set(0, 2.2, 0.2);
      scene.add(warm);

      cam.position.set(0.15, 3.25, 7.15);
      cam.lookAt(0, 1.38, -0.15);
    } else if (id === 'courtship') {
      scene.add(createTerrainBlock(tex, 6.0, 5.2, 'grass'));
      const f = createFlower('poppy');
      f.position.set(2.0, 0, 1.6);
      scene.add(f);
      const d = createFlower('dandelion');
      d.position.set(-2.1, 0, 1.5);
      scene.add(d);

      const left = createMinecraftVillager(tex, {
        robeColor: 0x7c3aed,
        apronColor: 0xddd6fe,
        hairColor: '#593A28',
        hairLong: true,
        blush: true,
        heartGlyph: 'courting',
      });
      left.position.set(-1.25, 0, 0.15);
      left.rotation.y = 0.45;
      scene.add(left);

      const right = createMinecraftVillager(tex, {
        robeColor: 0x0f766e,
        holdingGift: 'poppy',
        heartGlyph: 'courting',
      });
      right.position.set(1.25, 0, 0.15);
      right.rotation.y = -0.45;
      scene.add(right);

      const babyBoy = createMinecraftVillager(tex, {
        robeColor: 0x64686c,
        babyStyle: 'boy',
        isBaby: true,
      });
      babyBoy.position.set(-0.62, 0, 1.38);
      scene.add(babyBoy);

      const babyGirl = createMinecraftVillager(tex, {
        robeColor: 0xb06d7a,
        hairColor: '#593A28',
        hairLong: true,
        redBow: true,
        blush: true,
        babyStyle: 'girl',
        isBaby: true,
      });
      babyGirl.position.set(0.62, 0, 1.38);
      scene.add(babyGirl);

      cam.position.set(0, 3.05, 6.85);
      cam.lookAt(0, 1.48, 0.3);
    } else if (id === 'family_home') {
      scene.add(createTerrainBlock(tex, 6.6, 5.4, 'grass'));
      scene.add(createStonePath(tex, 5.8, 4.4, 0, 0));

      const bed = createDoubleBed(tex, 0xdc2626);
      bed.position.set(-1.25, 0.08, -0.3);
      scene.add(bed);

      const cradle = createCradle(tex, true);
      cradle.position.set(1.35, 0.08, 0.1);
      scene.add(cradle);

      const lamp = createLanternPost(tex, 2.7, -1);
      lamp.position.set(2.55, 0.08, -1.6);
      scene.add(lamp);

      const warm = new THREE.PointLight(0xffb347, 4, 8);
      warm.position.set(1.8, 2.1, -1.2);
      scene.add(warm);

      cam.position.set(3.2, 4.2, 6.8);
      cam.lookAt(0, 0.65, -0.1);
    } else if (id === 'registry_board') {
      scene.add(createTerrainBlock(tex, 6.4, 5.2, 'stone'));
      const board = createRegistryBoard(tex);
      board.position.set(0.65, 0, 0.1);
      scene.add(board);

      const mayor = createMinecraftVillager(tex, {
        robeColor: 0x15803d,
        isMayor: true,
        holdingGift: 'book',
      });
      mayor.position.set(-1.2, 0, 0.3);
      mayor.rotation.y = 0.45;
      scene.add(mayor);

      const lamp = createLanternPost(tex, 2.8, -1);
      lamp.position.set(2.4, 0, -1.5);
      scene.add(lamp);

      const warm = new THREE.PointLight(0xffb347, 4.5, 8);
      warm.position.set(1.7, 2.2, -1.1);
      scene.add(warm);

      cam.position.set(0.3, 3.1, 7.2);
      cam.lookAt(0, 1.2, 0);
    } else if (id === 'wedding_hall') {
      scene.add(createTerrainBlock(tex, 10.6, 8.2, 'grass'));
      scene.add(createStonePath(tex, 2.2, 3.0, 0, 2.5));
      const hall = createWeddingHall(tex);
      hall.position.set(0, 0, -0.8);
      hall.scale.setScalar(0.86);
      scene.add(hall);

      const tree = createOakTree(tex, 0.72);
      tree.position.set(3.9, 0, -1.6);
      scene.add(tree);

      const l1 = createLanternPost(tex, 2.5, 1);
      l1.position.set(-2.3, 0, 2.6);
      scene.add(l1);
      const l2 = createLanternPost(tex, 2.5, -1);
      l2.position.set(2.3, 0, 2.6);
      scene.add(l2);

      const warm = new THREE.PointLight(0xffa733, 5, 10);
      warm.position.set(0, 2.6, 1.9);
      scene.add(warm);

      cam.position.set(4.5, 5.2, 10.6);
      cam.lookAt(0, 1.9, -0.2);
    } else {
      // mourning
      scene.add(createTerrainBlock(tex, 6.2, 5.2, 'grass'));
      const grave = createGraveMarker(tex);
      grave.position.set(-0.9, 0, -0.2);
      scene.add(grave);

      const elder = createMinecraftVillager(tex, {
        robeColor: 0x475569,
        apronColor: 0x94a3b8,
        eyeColor: '#3B82F6',
        isElder: true,
        heartGlyph: 'widowed',
      });
      elder.position.set(0.95, 0, 0.2);
      elder.rotation.y = -0.5;
      scene.add(elder);

      const lamp = createLanternPost(tex, 2.6, 1);
      lamp.position.set(-2.3, 0, -1.4);
      scene.add(lamp);

      const cool = new THREE.PointLight(0x94a3b8, 3.2, 7);
      cool.position.set(-0.6, 2.2, 0.5);
      scene.add(cool);

      cam.position.set(0.45, 2.95, 6.6);
      cam.lookAt(0, 1.35, 0.05);
    }

    renderer.render(scene, cam);
    out[id] = renderer.domElement.toDataURL('image/png');
  }

  // Restore hero renderer state cleanly
  renderer.setPixelRatio(prevPixelRatio);
  renderer.setSize(prevSize.x, prevSize.y, false);
  renderer.shadowMap.enabled = prevShadow;

  return out;
}
