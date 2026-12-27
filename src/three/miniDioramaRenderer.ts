import * as THREE from 'three';
import {
  createAltarStand,
  createCradle,
  createDoubleBed,
  createDraftingTable,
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
 * WebGLRenderer in crisp 3/4 isometric diorama framing matching Image 2.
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

  const cam = new THREE.PerspectiveCamera(35, w / h, 0.1, 100);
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
    scene.background = new THREE.Color(0x191826);

    const hemi = new THREE.HemisphereLight(0xd2e2ff, 0x2c2740, 1.48);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.75);
    key.position.set(7, 12, 9);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7c9eff, 0.68);
    rim.position.set(-7, 6, -7);
    scene.add(rim);

    if (id === 'officiant') {
      scene.add(createTerrainBlock(tex, 5.4, 4.6, 'stone'));
      const altar = createAltarStand(tex);
      altar.position.set(0, 0, -0.25);
      scene.add(altar);

      const officiant = createMinecraftVillager(tex, {
        robeColor: 0x8b1e24,
        apronColor: 0xf4ede0,
        trimColor: 0xeab308,
        isOfficiant: true,
        raisedArms: true,
      });
      officiant.position.set(0, 0, -1.3);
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
      bride.position.set(-1.45, 0, 0.72);
      bride.rotation.y = 0.55;
      scene.add(bride);

      const groom = createMinecraftVillager(tex, {
        robeColor: 0x1e3a8a,
        trimColor: 0xf59e0b,
        holdingGift: 'ring',
        heartGlyph: 'engaged',
      });
      groom.position.set(1.45, 0, 0.72);
      groom.rotation.y = -0.55;
      scene.add(groom);

      const warm = new THREE.PointLight(0xffb347, 3.6, 8);
      warm.position.set(0, 2.2, 0.3);
      scene.add(warm);

      cam.position.set(2.0, 4.35, 7.25);
      cam.lookAt(0, 1.0, -0.15);
    } else if (id === 'courtship') {
      scene.add(createTerrainBlock(tex, 5.4, 4.8, 'grass'));
      const lamp = createLanternPost(tex, 2.4, 1);
      lamp.position.set(-2.05, 0, -1.55);
      scene.add(lamp);

      const f = createFlower('poppy', tex);
      f.position.set(1.9, 0, 1.55);
      scene.add(f);
      const d = createFlower('dandelion', tex);
      d.position.set(-1.9, 0, 1.55);
      scene.add(d);

      const mother = createMinecraftVillager(tex, {
        robeColor: 0x6b4226,
        apronColor: 0x9b6b43,
        hairColor: '#4A2F20',
        hairLong: true,
        blush: true,
        eyeColor: '#4B3621',
        heartGlyph: 'courting',
      });
      mother.position.set(1.15, 0, -0.15);
      mother.rotation.y = -0.45;
      scene.add(mother);

      const father = createMinecraftVillager(tex, {
        robeColor: 0x6b4226,
        holdingGift: 'poppy',
        heartGlyph: 'courting',
      });
      father.position.set(-1.15, 0, -0.15);
      father.rotation.y = 0.45;
      scene.add(father);

      const babyBoy = createMinecraftVillager(tex, {
        robeColor: 0x64686c,
        babyStyle: 'boy',
        isBaby: true,
      });
      babyBoy.position.set(-0.62, 0, 1.15);
      scene.add(babyBoy);

      const babyGirl = createMinecraftVillager(tex, {
        robeColor: 0xb06d7a,
        hairColor: '#543525',
        hairLong: true,
        redBow: true,
        blush: true,
        babyStyle: 'girl',
        isBaby: true,
      });
      babyGirl.position.set(0.62, 0, 1.15);
      scene.add(babyGirl);

      cam.position.set(-2.2, 3.85, 6.95);
      cam.lookAt(0, 1.08, 0.1);
    } else if (id === 'family_home') {
      scene.add(createTerrainBlock(tex, 6.0, 5.0, 'grass'));
      scene.add(createStonePath(tex, 5.2, 4.1, 0, 0));

      const bed = createDoubleBed(tex, 0xdc2626);
      bed.position.set(-1.15, 0.08, -0.25);
      scene.add(bed);

      const cradle = createCradle(tex, true);
      cradle.position.set(1.25, 0.08, 0.1);
      scene.add(cradle);

      const lamp = createLanternPost(tex, 2.55, -1);
      lamp.position.set(2.2, 0.08, -1.45);
      scene.add(lamp);

      const warm = new THREE.PointLight(0xffb347, 3.8, 8);
      warm.position.set(1.6, 2.1, -1.1);
      scene.add(warm);

      cam.position.set(4.5, 4.3, 6.3);
      cam.lookAt(0, 0.45, -0.1);
    } else if (id === 'registry_board') {
      scene.add(createTerrainBlock(tex, 5.6, 4.8, 'grass'));
      scene.add(createStonePath(tex, 4.8, 3.8, 0.1, 0));

      const board = createRegistryBoard(tex);
      board.position.set(0.25, 0.08, -0.25);
      scene.add(board);

      const table = createDraftingTable(tex);
      table.position.set(1.55, 0.08, 0.75);
      table.rotation.y = -0.35;
      scene.add(table);

      const mayor = createMinecraftVillager(tex, {
        robeColor: 0x1e3a8a,
        trimColor: 0xeab308,
        isMayor: true,
        holdingGift: 'book',
      });
      mayor.position.set(-1.2, 0.08, 0.35);
      mayor.rotation.y = 0.42;
      scene.add(mayor);

      const lamp = createLanternPost(tex, 2.6, 1);
      lamp.position.set(-2.1, 0.08, -1.4);
      scene.add(lamp);

      const warm = new THREE.PointLight(0xffb347, 4.0, 8);
      warm.position.set(-1.3, 2.1, -1.0);
      scene.add(warm);

      cam.position.set(-3.3, 3.85, 6.75);
      cam.lookAt(0.15, 0.95, 0.05);
    } else if (id === 'wedding_hall') {
      scene.add(createTerrainBlock(tex, 9.8, 7.6, 'grass'));
      scene.add(createStonePath(tex, 2.2, 2.8, 0, 2.2));
      const hall = createWeddingHall(tex);
      hall.position.set(-0.2, 0, -0.7);
      hall.scale.setScalar(0.84);
      scene.add(hall);

      const tree = createOakTree(tex, 0.68);
      tree.position.set(3.55, 0, -1.55);
      scene.add(tree);

      const l1 = createLanternPost(tex, 2.45, 1);
      l1.position.set(-2.35, 0, 2.35);
      scene.add(l1);
      const l2 = createLanternPost(tex, 2.45, -1);
      l2.position.set(2.05, 0, 2.35);
      scene.add(l2);

      const warm = new THREE.PointLight(0xffa733, 4.6, 10);
      warm.position.set(-0.1, 2.5, 1.8);
      scene.add(warm);

      cam.position.set(6.8, 5.7, 10.9);
      cam.lookAt(0.15, 1.65, -0.2);
    } else {
      // mourning
      scene.add(createTerrainBlock(tex, 5.4, 4.8, 'grass'));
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
      elder.position.set(0.95, 0, 0.25);
      elder.rotation.y = -0.48;
      scene.add(elder);

      const lamp = createLanternPost(tex, 2.45, 1);
      lamp.position.set(-2.05, 0, -1.45);
      scene.add(lamp);

      const cool = new THREE.PointLight(0x94a3b8, 3.0, 7);
      cool.position.set(-0.5, 2.2, 0.5);
      scene.add(cool);

      cam.position.set(3.2, 3.6, 6.0);
      cam.lookAt(0, 0.95, 0.05);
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
