import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Gift,
  Heart,
  HeartCrack,
  Home,
  Landmark,
  RotateCcw,
} from 'lucide-react';
import { createVoxelTextures } from '../three/voxelTextures';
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
  createStarfield,
  createStonePath,
  createTerrainBlock,
  createWeddingHall,
} from '../three/voxelBuilders';
import { MiniDioramaId, renderMiniDioramaSnapshots } from '../three/miniDioramaRenderer';

type CameraPresetKey =
  | 'overview'
  | 'wedding_hall'
  | 'officiant'
  | 'courtship'
  | 'family_home'
  | 'registry'
  | 'mourning';

const CAMERA_PRESETS: Record<CameraPresetKey, { label: string; pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { label: 'Overview', pos: [0, 6.75, 17.5], target: [0, 1.95, -0.35] },
  wedding_hall: { label: 'Wedding Hall', pos: [1.5, 5.2, 7.8], target: [0, 2.4, -3.5] },
  officiant: { label: 'Officiant', pos: [0.5, 3.3, 6.2], target: [0, 1.5, 1.6] },
  courtship: { label: 'Courtship', pos: [-6.4, 3.8, 7.4], target: [-4.8, 1.4, 1.8] },
  family_home: { label: 'Family Home', pos: [7.4, 4.4, 7.8], target: [5.1, 1.0, 0.8] },
  registry: { label: 'Registry', pos: [-7.2, 3.9, 1.8], target: [-5.6, 1.4, -2.5] },
  mourning: { label: 'Mourning', pos: [7.2, 3.6, 0.8], target: [5.8, 1.1, -3.0] },
};

const FEATURE_CARDS: {
  id: MiniDioramaId;
  title: string;
  subtitle: string;
  summary: string;
  highlights: [string, string, string];
  icon: typeof Heart;
  actionTab: 'sim' | 'screens' | 'source' | 'config' | 'cicd';
  screenMode?: 'registry' | 'officiant' | 'gift' | 'guide' | 'assets';
}[] = [
  {
    id: 'officiant',
    title: 'Officiant & Altar',
    subtitle: 'villagerrelations:officiant · Ceremony & Rings',
    summary: 'Registers the Altar Stand workstation, Officiant brain goals, and 3-panel wedding scheduler.',
    highlights: [
      'Altar Stand POI + WalkToAltarTask AI',
      'Iron, Gold (+2), and Diamond (+5) rings',
      '100-tick Altar ceremony & chat toast',
    ],
    icon: Heart,
    actionTab: 'screens',
    screenMode: 'officiant',
  },
  {
    id: 'courtship',
    title: 'Courtship & Gifts',
    subtitle: 'Poppy, Cake & Emerald · Proposal Check',
    summary: 'Consumes gifts to build 0–100 affection, checks adult & relative rules, and unlocks engagement.',
    highlights: [
      'Poppy (+8), Cake (+15), Book (+20), Scrap (+30)',
      'Auto-transitions to COURTING at 60%',
      'Proposal checkmark unlocks at 85%+',
    ],
    icon: Gift,
    actionTab: 'screens',
    screenMode: 'gift',
  },
  {
    id: 'family_home',
    title: 'Double Bed & Cradle',
    subtitle: '8×8×4 Family Home · Shared Sleep & Baby Anchor',
    summary: 'Extends vanilla beds for simultaneous couple sleep and anchors newborn villagers to carved cradles.',
    highlights: [
      '16 DoubleBedBlock variants + dual sleep pose',
      'CradleBlockEntity anchors baby villager growth',
      'Auto-detects unclaimed 8×8×4 family homes',
    ],
    icon: Home,
    actionTab: 'sim',
  },
  {
    id: 'registry_board',
    title: 'Registry Board',
    subtitle: '5-Tab GUI · Directory, Standing & Elections',
    summary: 'Lectern-style village board syncing resident statuses, housing boxes, standing logs, and mayor votes.',
    highlights: [
      'Resident search, filter & column sorting',
      'Deterministic 200-tick Mayor elections',
      'Embedded 7-page Help tab & icon key',
    ],
    icon: BookOpen,
    actionTab: 'screens',
    screenMode: 'registry',
  },
  {
    id: 'wedding_hall',
    title: 'Wedding Hall',
    subtitle: 'villagerbuilder hook · 12-Seat Chapel',
    summary: 'Registers the Wedding Hall structure blueprint with a focal Altar Stand and guest seating.',
    highlights: [
      'Pre-placed Altar Stand POI inside hall',
      'Seats up to 12 high-standing village guests',
      'Optional Mayor ceremony blessing flourish',
    ],
    icon: Landmark,
    actionTab: 'source',
  },
  {
    id: 'mourning',
    title: 'Mourning & Elder',
    subtitle: 'Widowed Timer · Grave Visits & Config',
    summary: 'Applies spouse-death mourning timers, cross grave markers, Village Elder status, and JSON tuning.',
    highlights: [
      '24,000-tick WIDOWED timer & −20% work speed',
      'Cross grave marker spawn & visit goal',
      'Oldest eligible villager gains Elder aura',
    ],
    icon: HeartCrack,
    actionTab: 'config',
  },
];

interface HeroDioramaSectionProps {
  modFileCount: number;
  onNavigateCard: (tab: 'sim' | 'screens' | 'source' | 'config' | 'cicd', screenMode?: 'registry' | 'officiant' | 'gift' | 'guide' | 'assets') => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

export function HeroDioramaSection({ modFileCount, onNavigateCard }: HeroDioramaSectionProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const presetRef = useRef<CameraPresetKey>('overview');
  const transitionRef = useRef(false);
  const [activePreset, setActivePreset] = useState<CameraPresetKey>('overview');
  const [dockVisible, setDockVisible] = useState(true);
  const [snapshots, setSnapshots] = useState<Partial<Record<MiniDioramaId, string>>>({});
  const [webglError, setWebglError] = useState(false);

  const selectPreset = (key: CameraPresetKey) => {
    presetRef.current = key;
    transitionRef.current = true;
    setActivePreset(key);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setDockVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const tex = createVoxelTextures();

    // Generate the 6 real 3D feature diorama card snapshots using the same single WebGL context
    try {
      const cardImgs = renderMiniDioramaSnapshots(renderer, tex);
      setSnapshots(cardImgs);
    } catch {
      // Non-fatal fallback
    }

    // Build Main Starry Night Village Diorama
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0b1a);
    scene.fog = new THREE.FogExp2(0x0d0b1a, 0.016);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.22;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    controls.addEventListener('start', () => {
      transitionRef.current = false;
    });

    // Warm/Cool Night Studio Lighting (balanced so Minecraft pixel textures read crisp, not washed out)
    const hemi = new THREE.HemisphereLight(0xbcd0ff, 0x2a243d, 1.1);
    scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xffeed0, 1.35);
    moonLight.position.set(10, 16, 12);
    if (!isSoftwareGl) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(1024, 1024);
      moonLight.shadow.camera.left = -16;
      moonLight.shadow.camera.right = 16;
      moonLight.shadow.camera.top = 16;
      moonLight.shadow.camera.bottom = -16;
      moonLight.shadow.bias = -0.0005;
    }
    scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight(0x6b8eff, 0.55);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    const warmAisle = new THREE.PointLight(0xffa938, 3.6, 12);
    warmAisle.position.set(0, 3.0, 0.9);
    scene.add(warmAisle);

    const warmHall = new THREE.PointLight(0xffa733, 4.2, 11);
    warmHall.position.set(0, 2.8, -2.0);
    scene.add(warmHall);

    const warmHome = new THREE.PointLight(0xffb857, 3.2, 9);
    warmHome.position.set(5.5, 2.6, 0.4);
    scene.add(warmHome);

    const warmBoard = new THREE.PointLight(0xffb857, 3.2, 9);
    warmBoard.position.set(-5.8, 2.6, -1.8);
    scene.add(warmBoard);

    // Night Sky Moon (unclipped inside sky frame) & Fine Pixel Stars
    const moon = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 2.35, 0.25),
      new THREE.MeshBasicMaterial({ color: 0xf2eddc, fog: false })
    );
    moon.position.set(6.9, 6.8, -22);
    scene.add(moon);
    scene.add(createStarfield(190, 34));

    // Base Village Terrain & Stone-Brick Courtyard
    scene.add(createTerrainBlock(tex, 20.5, 14.5, 'grass'));
    scene.add(createStonePath(tex, 13.8, 3.6, 0, 2.2));
    scene.add(createStonePath(tex, 3.2, 6.8, 0, -0.4));
    scene.add(createStonePath(tex, 4.6, 3.4, -5.8, -2.6));
    scene.add(createStonePath(tex, 4.8, 3.6, 5.4, 0.8));

    // Flanking Blocky Oak Trees (matching Screenshot 1)
    const leftTree = createOakTree(tex, 0.92);
    leftTree.position.set(-7.6, 0, -4.4);
    scene.add(leftTree);
    const rightTree = createOakTree(tex, 0.96);
    rightTree.position.set(7.6, 0, -4.2);
    scene.add(rightTree);

    // Wedding Hall / Chapel at Center Back
    const hall = createWeddingHall(tex);
    hall.position.set(0, 0, -4.2);
    scene.add(hall);

    // Wooden Pergola Archway framing the central wedding aisle
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.oakLog, roughness: 0.9 });
    for (const px of [-2.4, 2.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), woodMat);
      post.position.set(px, 1.55, 0.8);
      post.castShadow = true;
      scene.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.26, 0.34), woodMat);
    beam.position.set(0, 3.15, 0.8);
    beam.castShadow = true;
    scene.add(beam);

    // Hanging Lantern Posts around courtyard
    const l1 = createLanternPost(tex, 2.9, 1);
    l1.position.set(-3.1, 0, 0.6);
    scene.add(l1);
    const l2 = createLanternPost(tex, 2.9, -1);
    l2.position.set(3.1, 0, 0.6);
    scene.add(l2);
    const l3 = createLanternPost(tex, 2.9, 1);
    l3.position.set(-7.2, 0, -1.5);
    scene.add(l3);
    const l4 = createLanternPost(tex, 2.9, -1);
    l4.position.set(7.2, 0, 0.2);
    scene.add(l4);

    // Center Foreground: Altar Stand + Officiant + Bride & Groom (focus anchor)
    const altar = createAltarStand(tex);
    altar.position.set(0, 0.08, 0.35);
    scene.add(altar);

    const floatingSprites: THREE.Sprite[] = [];
    const registerSprites = (obj: THREE.Group) => {
      obj.traverse((child) => {
        if (child instanceof THREE.Sprite && child.userData.isFloatingHeart) {
          floatingSprites.push(child);
        }
      });
    };

    const officiant = createMinecraftVillager(tex, {
      robeColor: 0x8b1e24,
      apronColor: 0xf4ede0,
      trimColor: 0xeab308,
      isOfficiant: true,
      raisedArms: true,
    });
    officiant.position.set(0, 0.08, -0.75);
    scene.add(officiant);

    const elena = createMinecraftVillager(tex, {
      robeColor: 0x991b1b,
      apronColor: 0xfde68a,
      trimColor: 0xfacc15,
      hairColor: '#5C3A26',
      hairLong: true,
      blush: true,
      eyeColor: '#4B3621',
      isMayor: true,
      flowerCrown: true,
      heartGlyph: 'married',
    });
    elena.position.set(-1.15, 0.08, 2.35);
    elena.rotation.y = 0.25;
    scene.add(elena);
    registerSprites(elena);

    const marcus = createMinecraftVillager(tex, {
      robeColor: 0xebe5da,
      apronColor: 0x8c5a32,
      trimColor: 0xd97706,
      eyeColor: '#16A34A',
      heartGlyph: 'married',
    });
    marcus.position.set(1.15, 0.08, 2.35);
    marcus.rotation.y = -0.25;
    scene.add(marcus);
    registerSprites(marcus);

    // Left Foreground: Courtship Pair & Baby Girl Pip (matches attached baby girl villager ref!)
    const mira = createMinecraftVillager(tex, {
      robeColor: 0x7c3aed,
      apronColor: 0xddd6fe,
      hairColor: '#543525',
      hairLong: true,
      blush: true,
      heartGlyph: 'courting',
    });
    mira.position.set(-5.7, 0.08, 2.15);
    mira.rotation.y = 0.45;
    scene.add(mira);
    registerSprites(mira);

    const tobias = createMinecraftVillager(tex, {
      robeColor: 0x5c3c24,
      holdingGift: 'poppy',
      heartGlyph: 'courting',
    });
    tobias.position.set(-3.95, 0.08, 2.25);
    tobias.rotation.y = -0.45;
    scene.add(tobias);
    registerSprites(tobias);

    const pip = createMinecraftVillager(tex, {
      robeColor: 0xb06d7a,
      hairColor: '#543525',
      hairLong: true,
      redBow: true,
      blush: true,
      babyStyle: 'girl',
      isBaby: true,
    });
    pip.position.set(-4.8, 0.08, 3.6);
    scene.add(pip);

    // Back Left: Registry Board + Companion Drafting Table & Librarian Clara
    const board = createRegistryBoard(tex);
    board.position.set(-5.5, 0.08, -2.5);
    scene.add(board);

    const table = createDraftingTable(tex);
    table.position.set(-4.35, 0.08, -1.85);
    table.rotation.y = -0.35;
    scene.add(table);

    const clara = createMinecraftVillager(tex, {
      robeColor: 0x1d4ed8,
      apronColor: 0xf6eed6,
      trimColor: 0xfacc15,
      hairColor: '#6E462C',
      hairLong: true,
      holdingGift: 'book',
      heartGlyph: 'engaged',
    });
    clara.position.set(-7.0, 0.08, -2.4);
    clara.rotation.y = 0.7;
    scene.add(clara);
    registerSprites(clara);

    // Right: Family Home (Double Bed + Occupied Cradle) & Julian
    const bed = createDoubleBed(tex, 0xc8262b);
    bed.position.set(4.8, 0.08, 0.9);
    scene.add(bed);

    const cradle = createCradle(tex, true);
    cradle.position.set(6.7, 0.08, 1.2);
    scene.add(cradle);

    const julian = createMinecraftVillager(tex, {
      robeColor: 0x9a3412,
      apronColor: 0x0369a1,
      trimColor: 0xf59e0b,
      holdingGift: 'ring',
      heartGlyph: 'engaged',
    });
    julian.position.set(5.4, 0.08, 3.0);
    julian.rotation.y = -0.4;
    scene.add(julian);
    registerSprites(julian);

    // Back Right: Mourning Grave Marker & Elder Arthur
    const grave = createGraveMarker(tex);
    grave.position.set(5.6, 0.08, -2.8);
    scene.add(grave);

    const arthur = createMinecraftVillager(tex, {
      robeColor: 0x475569,
      apronColor: 0x94a3b8,
      eyeColor: '#3B82F6',
      isElder: true,
      heartGlyph: 'widowed',
    });
    arthur.position.set(4.4, 0.08, -2.4);
    arthur.rotation.y = 0.6;
    scene.add(arthur);
    registerSprites(arthur);

    // Perimeter Poppies & Dandelions
    const flowerCoords: [number, number, 'poppy' | 'dandelion'][] = [
      [-8.2, 4.6, 'poppy'], [-7.2, 5.1, 'dandelion'], [-2.6, 4.8, 'poppy'],
      [2.8, 4.7, 'dandelion'], [7.4, 4.9, 'poppy'], [8.6, 4.2, 'dandelion'],
      [-8.8, 1.0, 'dandelion'], [8.9, 1.4, 'poppy'],
    ];
    for (const [fx, fz, kind] of flowerCoords) {
      const f = createFlower(kind, tex);
      f.position.set(fx, 0, fz);
      scene.add(f);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Software-safe animation & preset damping loop
    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Gentle bob on floating heart glyphs
      for (let i = 0; i < floatingSprites.length; i++) {
        const sp = floatingSprites[i];
        sp.position.y = (sp.userData.baseY as number) + Math.sin(elapsed * 2.2 + i * 1.1) * 0.09;
      }

      // Smooth damped camera preset transitions
      if (transitionRef.current) {
        const p = CAMERA_PRESETS[presetRef.current];
        _desiredPos.set(...p.pos);
        _desiredTarget.set(...p.target);
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_desiredPos, alpha);
        controls.target.lerp(_desiredTarget, alpha);
        if (camera.position.distanceTo(_desiredPos) < 0.04) {
          camera.position.copy(_desiredPos);
          controls.target.copy(_desiredTarget);
          transitionRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const onResize = () => {
      if (!container) return;
      const nw = Math.max(container.clientWidth, 320);
      const nh = Math.max(container.clientHeight, 320);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      tex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="space-y-10">
      {/* HERO 3D Minecraft Night Village Diorama (matches Screenshot 1) */}
      <section
        data-testid="hero-3d-diorama"
        className="relative w-full h-[540px] lg:h-[600px] rounded-2xl border border-[#262638] bg-[#0D0B1A] overflow-hidden shadow-2xl"
      >
        {/* Dedicated empty WebGL mount container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0D0B1A] text-slate-300 text-sm">
            WebGL preview unavailable in this browser context. Open the Village Sim or Mod Screens tabs for interactive previews.
          </div>
        )}

        {/* Top-Left Overlay Card (solid rgba, no backdrop-filter over WebGL) */}
        <div
          className="absolute top-5 left-5 z-10 max-w-md rounded-xl border border-white/12 px-5 py-3.5 pointer-events-none"
          style={{ backgroundColor: 'rgba(18, 17, 29, 0.78)' }}
        >
          <h1 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
            Villager Relations
          </h1>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Officiant · Courtship · Double Bed · Nursery Cradle · Registry Board · Elections · Mourning
          </p>
        </div>

        {/* Bottom-Center Collapsible Camera Dock (matches Screenshot 1) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[96vw]">
          <button
            type="button"
            onClick={() => setDockVisible((v) => !v)}
            style={{ backgroundColor: 'rgba(18, 17, 29, 0.86)' }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md border border-white/12 text-[11px] font-medium text-slate-200 hover:text-white transition-colors"
          >
            {dockVisible ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            {dockVisible ? 'Hide Views' : 'Show Views'}
          </button>

          {dockVisible && (
            <div
              style={{ backgroundColor: 'rgba(18, 17, 29, 0.90)' }}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-white/12 overflow-x-auto max-w-[94vw]"
            >
              <span className="p-1.5 text-slate-400 shrink-0" aria-hidden="true">
                <Camera className="w-3.5 h-3.5" />
              </span>
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => {
                const active = activePreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectPreset(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#22C55E] text-slate-950 font-semibold'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => selectPreset('overview')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 border-l border-white/10 ml-1 pl-3"
              >
                <RotateCcw className="w-3 h-3" />
                Reset View
              </button>
            </div>
          )}
        </div>
      </section>

      {/* BELOW HERO: Standalone Mod Feature Diorama Cards (matches Screenshot 2 & 3 hover overlay) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Genuine Fabric Mod Systems</h2>
            <p className="text-sm text-slate-400 mt-1">
              Hover any mod diorama to see what it adds in Minecraft, or click to enter its dedicated workspace.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            6 systems · {modFileCount} files · MC 26.2 · Fabric 0.20.1
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            const imgSrc = snapshots[card.id];
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigateCard(card.actionTab, card.screenMode)}
                className="group text-left focus:outline-none"
              >
                <div className="relative aspect-[520/380] rounded-xl bg-[#191826] border border-[#2A2A3E] overflow-hidden transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#22C55E] group-focus-visible:border-[#22C55E] group-hover:shadow-[0_0_0_1px_rgba(34,197,94,0.3)]">
                  <div
                    className="absolute top-3 left-3 z-20 w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-slate-200 group-hover:border-emerald-400/50 group-hover:text-emerald-300 transition-colors"
                    style={{ backgroundColor: 'rgba(18, 17, 29, 0.82)' }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={card.title}
                      className="w-full h-full object-cover pixelated"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                      Rendering 3D diorama...
                    </div>
                  )}

                  {/* In-Game Highlights Hover Overlay matching reference */}
                  <div
                    className="absolute inset-0 z-10 p-4 flex flex-col justify-between opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200"
                    style={{ backgroundColor: 'rgba(14, 14, 24, 0.88)' }}
                  >
                    <div className="pl-11 h-8 flex items-center">
                      <span className="text-[11px] font-medium tracking-wide text-slate-400">
                        In-Game Highlights
                      </span>
                    </div>
                    <div className="space-y-2.5 my-auto pt-2">
                      <div className="text-base font-bold text-white leading-snug">
                        {card.title}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {card.summary}
                      </p>
                      <ul className="space-y-1 pt-0.5">
                        {card.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-xs text-slate-200">
                            <span className="text-emerald-400 mt-0.5 leading-none" aria-hidden="true">•</span>
                            <span className="leading-snug">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
                <div className="pt-3 text-center">
                  <div className="text-base font-semibold text-white group-hover:text-emerald-400 transition-colors">
                    {card.title}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{card.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
