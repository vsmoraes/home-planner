import { setScrub } from './ui/dimensions.mjs';
import { canvasControlBounds } from './ui/canvas-controls.mjs';
import { contour, pushOut, spreadHandles, svgPath, type Area } from './ui/selection-outline.mjs';
import type * as Three from 'three';
import type { Level, Room, Furniture, Point, Unit, WallFinish } from './domain/domain-types';
import type { Selection, TransformMode } from './design.mjs';
import type { Box } from './domain/geometry3d.mjs';
import type { Face } from './rendering/render-detail.mjs';
import type { ResolvedAppearance } from './ui/appearance.mjs';
import type { WalkWorld } from './domain/walkthrough.mjs';
import { isMesh, isStandardMaterial } from './rendering/renderer-types';
interface ViewerOptions {
  status?: (message: string) => void;
  onPick?: (hit: Selection | null) => void;
  onElevation?: (id: string, sill: number) => void;
  getMoveStep?: () => number;
  onFurnitureMove?: (id: string, pos: Point & Partial<Furniture>) => void;
  onFurnitureTransform?: (id: string, patch: Partial<Furniture>) => void;
  /** An uncommitted drag: show its values. Null restores the saved ones. */
  onFurniturePreview?: (id: string, next: Furniture | null) => void;
  /** The property a handle belongs to was grabbed or tapped. */
  onHandleProperty?: (property: string) => void;
  onUnlock?: () => void;
  getUnit?: () => Unit;
  getMagnets?: () => boolean;
  onWalkChange?: (walking: boolean) => void;
}
type PickMesh = Three.Mesh<
  Three.BufferGeometry,
  Three.MeshStandardMaterial | Three.MeshStandardMaterial[] | Three.MeshBasicMaterial
>;
type Guide = { a: Point; b: Point; distance?: number };
type ScreenPoint = Point & { visible: boolean };
type Direction = 'forward' | 'back' | 'left' | 'right';
type PointerRecord = { id: number; x: number; y: number };
type Tap = PointerRecord & { additive: boolean };
interface WalkState {
  world: WalkWorld;
  position: Point;
  yaw: number;
  pitch: number;
  saved: { position: Three.Vector3; target: Three.Vector3; fov: number };
}
interface OpeningDrag {
  pid: number;
  id: string;
  start: number;
  next: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  den: number;
  moved: boolean;
}
interface FurnitureDrag {
  pid: number;
  id: string;
  plane: Three.Plane;
  startX: number;
  startY: number;
  point: Three.Vector3;
  original: Furniture;
  originals: Furniture[];
  next: Point & Partial<Furniture>;
  moved: boolean;
  magnetKey?: string;
}
interface HandleDef {
  kind: 'resize' | 'move' | 'height' | 'rotate' | 'elevation' | 'unlock';
  /** The sides a resize handle pulls, from -1 to 1. */
  a?: number;
  b?: number;
  corner?: boolean;
  label: string;
  icon: string;
}
type Handle = HandleDef & { el: HTMLButtonElement };
interface HandleDrag {
  pid: number;
  handle: Handle;
  original: Furniture;
  preview: Furniture;
  plane: Three.Plane;
  point: Three.Vector3 | null;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  den: number;
  moved: boolean;
  patch: Partial<Furniture> | null;
}
function isGridHelper(o: Three.Object3D): o is Three.GridHelper {
  return 'isGridHelper' in o && o.isGridHelper === true;
}
import { skirtingFaces } from './rendering/render-detail.mjs';
import {
  walkClear,
  walkPath,
  walkWorld,
  walkSpawn,
  walkMove,
  walkDelta,
  EYE_HEIGHT,
} from './domain/walkthrough.mjs';
import { modularSnap } from './domain/modular.mjs';
import {
  clearanceGuides,
  precisionMove,
  surfaceMount,
  roomContains,
  planarBounds,
  selectedFurniture,
} from './domain/precision-design.mjs';
import {
  qualityProfile,
  normalizeQuality,
  softwareRendering,
  createAssetLibrary,
  createDetailLibrary,
} from './rendering/realistic-assets.mjs';
import { REALISTIC_ASSETS } from './rendering/asset-manifest.mjs';
import { createBouncedLight } from './rendering/bounced-light.mjs';
import { brightnessAt, type LightBox, type Vec3 } from './domain/light-volume.mjs';
import { DEFAULT_SUN, sunVector, type SunSettings } from './domain/sun.mjs';
import { createContactShadows } from './rendering/contact-shadows.mjs';
import {
  resizeObject,
  rotateObject,
  verticalObject,
  objectFocusDistance,
} from './rendering/object-transform.mjs';
import { canElevate, furniturePatch, getProduct, insideRoom } from './domain/furniture.mjs';
import { formatDistance } from './domain/model.mjs';
import { palettes } from './ui/appearance.mjs';
import { moveOpening } from './domain/precision.mjs';
import { cutawayWalls, hiddenWalls } from './rendering/cutaway.mjs';
import { canDragSelection } from './ui/interactions.mjs';
import { furnitureLayer } from './rendering/furniture-view.mjs';
import { collisions } from './domain/furniture.mjs';
import { at, angle, openingElevation } from './domain/model.mjs';
import { sceneGeometry } from './domain/geometry3d.mjs';
import { exposedBoxFaces, sceneKey, clipRange } from './rendering/surfaces.mjs';
import { detectRooms, wallFinish, floorFinish, columnFinish } from './domain/interior.mjs';
import { materialTexture } from './rendering/textures.mjs';

/** Blur a whole drawing by shrinking and enlarging it in steps. Canvas filters
 * do not exist in Safari, and cost seconds per shape without a graphics card. */
function soften(canvas: HTMLCanvasElement, factor: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas,
    resized = (source: HTMLCanvasElement, w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = Math.max(2, Math.round(w));
      c.height = Math.max(2, Math.round(h));
      const g = c.getContext('2d');
      if (g) {
        g.imageSmoothingQuality = 'high';
        g.drawImage(source, 0, 0, c.width, c.height);
      }
      return c;
    };
  let picture = canvas,
    step = 1;
  while (step < factor) {
    step = Math.min(factor, step * 2);
    picture = resized(picture, width / step, height / step);
  }
  while (step > 2) {
    step /= 2;
    picture = resized(picture, width / step, height / step);
  }
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, width, height);
}

/** Browser-only, lazy-loaded renderer. Coordinates are expressed in metres in Three.js. */
export async function makeViewer(
  host: HTMLElement,
  {
    status,
    onPick,
    onElevation,
    getMoveStep,
    onFurnitureMove,
    onFurnitureTransform,
    onFurniturePreview,
    onHandleProperty,
    onUnlock,
    getUnit,
    getMagnets,
    onWalkChange,
  }: ViewerOptions = {},
) {
  const [THREE, { OrbitControls }] = await Promise.all([
    import('three'),
    import('./vendor/OrbitControls.js') as unknown as Promise<
      Pick<typeof import('three/examples/jsm/controls/OrbitControls.js'), 'OrbitControls'>
    >,
  ]);
  const scene = new THREE.Scene();
  let preference = normalizeQuality(null);
  try {
    preference = normalizeQuality(localStorage.getItem('home-planner.graphics.v1'));
  } catch {}
  const software = softwareRendering();
  const quality = qualityProfile({
    software,
    preference,
    coarse: matchMedia('(pointer:coarse)').matches,
    memory:
      'deviceMemory' in navigator && typeof navigator.deviceMemory === 'number'
        ? navigator.deviceMemory
        : 8,
    dpr: window.devicePixelRatio || 1,
  });
  host.dataset.quality = quality.name;
  const assets = createAssetLibrary(THREE, { quality });
  const details = createDetailLibrary(THREE, { quality, onReady: () => render() });
  const furniture = furnitureLayer(THREE, scene, {
    assets,
    details,
    quality,
    onChange: () => {
      host.dataset.realisticAssets = String(furniture.assetCount());
      dirtyShadows();
      render();
    },
  });
  const contactShadows = createContactShadows(THREE, scene);
  const bounced = quality.physical
    ? createBouncedLight(THREE, {
        rays: quality.name === 'ultra' ? 192 : 96,
        spacing: quality.name === 'ultra' ? 0.25 : 0.32,
        onReady: (ms, draft) => {
          host.dataset.light = draft ? 'draft' : 'ready';
          host.dataset.lightBakeMs = String(Math.round(ms));
          applyLighting();
          render();
        },
      })
    : null;
  const ceilings = new THREE.Group();
  ceilings.visible = false;
  let outside: Three.Mesh<Three.SphereGeometry, Three.MeshBasicMaterial> | null = null;
  let contactShadowsEnabled = true;
  let referenceGrid = false;
  try {
    referenceGrid = localStorage.getItem('home-planner.reference-grid.v1') === 'true';
  } catch {}
  // Kept as invisible geometry for measuring; the contour itself is drawn in
  // screen space so it stays crisp at every zoom level.
  const selectMat = new THREE.LineBasicMaterial({
    visible: false,
    color: palettes.light.selectionEdge,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  });
  const selectionBox = new THREE.BoxGeometry(1, 1, 1),
    selectionEdges = new THREE.EdgesGeometry(selectionBox);
  selectionBox.dispose();
  const outline = new THREE.LineSegments(selectionEdges, selectMat);
  outline.visible = false;
  outline.renderOrder = 101;
  scene.add(outline);
  let specialOutline: Three.LineSegments | Three.LineLoop | null = null,
    outlineKey = '';
  let appearance: ResolvedAppearance = 'light';
  scene.background = new THREE.Color(palettes.light.scene);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(palettes.light.scene);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute(
    'aria-label',
    'Interactive 3D interior editor. Tap to select, then drag selected movable objects. Drag elsewhere to orbit; pinch or scroll to zoom.',
  );
  host.replaceChildren(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.025;
  controls.minPolarAngle = 0.03;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.screenSpacePanning = true;
  controls.rotateSpeed = 0.75;
  let cutaway = true,
    cutawayData: ReturnType<typeof cutawayWalls> = [],
    hidden = new Set<string>(),
    roomFocusId: string | null = null,
    roomFocus: Room | null = null,
    roomWallIds = new Set<string>(),
    modelRooms: Room[] = [],
    guidesEnabled = true,
    guideKey = '',
    cachedGuides: Guide[] = [],
    alignmentGuides: Guide[] = [];
  const walkKeys = new Set<Direction>();
  const proxies = new Map<string, Three.Mesh<Three.ShapeGeometry, Three.MeshBasicMaterial>>();
  let presentation = false,
    walking: WalkState | null = null,
    walkFrame = 0,
    walkPointer: PointerRecord | null = null,
    walkTap: Point | null = null,
    lighting = 'day',
    lightFixtures: { position: Three.Vector3; power: Vec3 }[] = [],
    walkClock = 0;
  const cutawayBases = new Map<string, Three.Mesh[]>();
  let active = true,
    modelGroup = new THREE.Group(),
    last: ReturnType<typeof sceneGeometry> | null = null,
    extent = 10,
    aspect = 1,
    pickables: PickMesh[] = [],
    dynamic: (Three.MeshStandardMaterial | Three.MeshBasicMaterial)[] = [],
    selection: Selection | null = null,
    currentLevel: Level | null = null,
    openingDrag: OpeningDrag | null = null,
    furnitureDrag: FurnitureDrag | null = null,
    lastKey: string | null = null,
    frame = 0,
    lastWidth = 0,
    lastHeight = 0,
    resizePending = false;
  const hemi = new THREE.HemisphereLight(0xfff8ee, 0x92816f, 1.35);
  scene.add(modelGroup, hemi);
  const sun = new THREE.DirectionalLight(0xfff1db, 2.25);
  sun.position.set(5, 9, 7);
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = quality.shadows;
  sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  sun.shadow.normalBias = 0.016;
  sun.shadow.bias = -0.0001;
  function dirtyShadows() {
    renderer.shadowMap.needsUpdate = true;
  }
  let hour = 15,
    facing: SunSettings = DEFAULT_SUN;
  /** Indoors the sun follows the time and the plan's north; the dollhouse keeps
   * its overhead studio sun, which shows every room equally. */
  function sunDirection() {
    if (!walking) return new THREE.Vector3(0.3, 1, 0.22).normalize();
    const { x, y, z } = sunVector(hour, facing);
    return new THREE.Vector3(x, Math.max(0.04, y), z).normalize();
  }
  /** 0 on the horizon, 1 once the sun is well up. */
  function sunHeight() {
    return THREE.MathUtils.smoothstep(sunVector(hour, facing).y, 0, 0.5);
  }
  function setSun(time: number, settings: SunSettings) {
    if (time === hour && JSON.stringify(settings) === JSON.stringify(facing)) return;
    hour = time;
    facing = settings;
    host.dataset.sunHour = String(time);
    if (!walking) return;
    shadowBounds();
    applyLighting();
    bakeLight();
    render();
  }
  function shadowBounds() {
    sun.position.copy(sunDirection()).multiplyScalar(extent * 1.5);
    const c = sun.shadow.camera,
      r = extent * 0.73;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: extent * 3 });
    c.updateProjectionMatrix();
    dirtyShadows();
  }
  let disposed = false,
    environmentTarget: Three.WebGLRenderTarget | null = null;
  if (quality.physical && REALISTIC_ASSETS.environment)
    (
      import('./vendor/loaders/RGBELoader.js') as Promise<
        Pick<typeof import('three/examples/jsm/loaders/RGBELoader.js'), 'RGBELoader'>
      >
    )
      .then(({ RGBELoader }) =>
        new RGBELoader().loadAsync(
          new URL('./assets/' + REALISTIC_ASSETS.environment, document.baseURI).href,
        ),
      )
      .then((hdr) => {
        if (disposed) {
          hdr.dispose();
          return;
        }
        const pmrem = new THREE.PMREMGenerator(renderer);
        try {
          environmentTarget = pmrem.fromEquirectangular(hdr);
          scene.environment = environmentTarget.texture;
          applyLighting();
          render();
        } finally {
          hdr.dispose();
          pmrem.dispose();
        }
      })
      .catch(() => {});
  const fill = new THREE.DirectionalLight(0xf0f2ff, 0.57);
  fill.position.set(-7, 5, -4);
  scene.add(fill);
  // Bounded real-time local lights: no shadow maps per lamp, no extra render pass.
  const roomLights = Array.from(
    { length: ['desktop', 'ultra'].includes(quality.name) ? 3 : 1 },
    () => {
      const l = new THREE.PointLight(0xffd5a5, 0, 5, 2);
      return l;
    },
  );
  function applyLighting() {
    const evening = lighting === 'evening';
    hemi.color.set(evening ? 0xffe2c4 : 0xfff8ee);
    hemi.groundColor.set(evening ? 0x756173 : 0x92816f);
    hemi.intensity = evening ? 1.05 : scene.environment?.isTexture ? 0.83 : 1.12;
    for (const l of roomLights) {
      if (evening && quality.physical) {
        if (!l.parent) scene.add(l);
      } else if (l.parent) scene.remove(l);
    }
    sun.color.set(evening ? 0xffc28c : 0xfff1db);
    sun.intensity = evening ? 0.48 : 1.45;
    fill.color.set(evening ? 0xc0c8ff : 0xe4eeff);
    fill.intensity = evening ? 0.42 : 0.78;
    renderer.toneMappingExposure = evening ? 1.15 : 1.0;
    if (bounced?.active()) {
      // Every ambient trick above is now measured light.
      fill.intensity = 0;
      roomLights.forEach((l) => (l.intensity = 0));
      const sunlight = sunColour();
      sun.color.setRGB(...sunlight);
      sun.intensity = 1;
      adaptExposure();
    }
    dirtyShadows();
  }
  function sunColour(): Vec3 {
    if (lighting === 'evening') return walking ? [0, 0, 0] : [0.5, 0.36, 0.26];
    if (!walking) return [2.6, 2.4, 2.1];
    const k = sunHeight(),
      strength = THREE.MathUtils.smoothstep(sunVector(hour, facing).y, 0.005, 0.2);
    return [9 * strength, (5.4 + 2.5 * k) * strength, (2.6 + 3.7 * k) * strength];
  }
  /** Eyes adapt when stepping from a bright living room into a dim hall. */
  function adaptExposure() {
    const volume = bounced?.volume();
    if (!volume) return;
    if (!walking) {
      renderer.toneMappingExposure = lighting === 'evening' ? 1.5 : 1.0;
      return;
    }
    const { x, y, z } = camera.position,
      level = brightnessAt(volume, x, y, z) / Math.PI;
    renderer.toneMappingExposure = Math.min(
      4,
      Math.max(0.45, (lighting === 'evening' ? 0.66 : 0.98) / Math.pow(level + 0.03, 0.62)),
    );
  }
  const linear = (hex: string): Vec3 => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  function bakeLight() {
    if (!bounced || !last || !currentLevel) return;
    const level = currentLevel,
      { origin, geometry } = last,
      place = (o: Box): Omit<LightBox, 'color'> => ({
        x: (o.x - origin.x) / 1000,
        y: o.y / 1000,
        z: (o.z - origin.z) / 1000,
        width: o.width / 1000,
        height: o.height / 1000,
        depth: o.depth / 1000,
        rotation: o.rotation,
      });
    const boxes: LightBox[] = geometry
      .filter((o) => o.kind !== 'glass' && (!walking ? o.kind !== 'frame' : true))
      .map((o) => {
        const wall = o.kind === 'wall' && level.walls.find((w) => w.id === o.id);
        return {
          ...place(o),
          color: linear(
            wall ? wallFinish(wall, 'left').color : o.kind === 'door' ? '#e7d9c4' : '#8c857a',
          ),
        };
      });
    for (const o of level.furniture) {
      const product = getProduct(o.product);
      if (!product || o.height < 90 || product.mount === 'ceiling') continue;
      if (
        [
          'curtain',
          'art',
          'lamp',
          'mirror',
          'plant',
          'vase',
          'shower-screen',
          'shower-walkin',
        ].includes(product.shape)
      )
        continue;
      // Legs barely block light: only the top of a table or seat does.
      const open = [
          'table',
          'roundtable',
          'desk',
          'chair',
          'stool',
          'officechair',
          'bench',
        ].includes(product.shape),
        height = open ? Math.min(120, o.height) : o.height * 0.94,
        seat = product.shape.includes('chair') || product.shape === 'stool' ? 480 : o.height;
      boxes.push({
        ...place({
          kind: 'furniture',
          id: o.id,
          x: o.x,
          z: o.y,
          y: o.elevation + (open ? Math.min(seat, o.height) - height / 2 : height / 2),
          width: o.width * 0.94,
          height,
          depth: o.depth * 0.94,
          rotation: (-o.rotation * Math.PI) / 180,
        }),
        color: linear(o.color),
      });
    }
    const evening = lighting === 'evening',
      s = sunDirection();
    bounced.request({
      boxes,
      rooms: modelRooms.map((r) => ({
        points: r.centrelinePoints.map((p) => ({
          x: (p.x - origin.x) / 1000,
          y: (p.y - origin.z) / 1000,
        })),
        height: last!.height / 1000,
        color: linear(floorFinish(level, r.id).color),
      })),
      lamps: evening
        ? lightFixtures.map((f) => ({
            x: f.position.x,
            y: f.position.y,
            z: f.position.z,
            power: f.power,
          }))
        : [],
      portals: level.openings.flatMap((o) => {
        const w = level.walls.find((w) => w.id === o.wallId);
        if (!w || o.width < 200 || o.height < 200) return [];
        const p = at(w, o.offset),
          rim = o.kind === 'window' ? 96 : 0;
        return [
          {
            x: (p.x - origin.x) / 1000,
            y: (o.sill + o.height / 2) / 1000,
            z: (p.y - origin.z) / 1000,
            width: (o.width - rim) / 1000,
            height: (o.height - rim) / 1000,
            rotation: -angle(w),
          },
        ];
      }),
      sun: [s.x, s.y, s.z],
      sunColor: sunColour(),
      sky: evening
        ? walking
          ? [0.03, 0.045, 0.09]
          : [0.26, 0.27, 0.34]
        : walking
          ? ([2.5, 2.9, 3.4].map((v) => v * (0.4 + 0.6 * sunHeight())) as Vec3)
          : [0.98, 1.0, 1.04],
      roof: !!walking,
    });
  }
  /** What the windows look out on. A drawn gradient: no location is implied. */
  function showOutside() {
    if (!outside) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(24, 48, 24),
        new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false }),
      );
      mesh.material.map = new THREE.CanvasTexture(c);
      mesh.material.map.colorSpace = THREE.SRGBColorSpace;
      mesh.renderOrder = -10;
      mesh.frustumCulled = false;
      outside = mesh;
      scene.add(mesh);
    }
    const map = outside.material.map as Three.CanvasTexture,
      c = map.image as HTMLCanvasElement,
      ctx = c.getContext('2d');
    if (!ctx) return;
    const evening = lighting === 'evening',
      sky = ctx.createLinearGradient(0, 0, 0, 262);
    for (const [stop, color] of evening
      ? ([
          [0, '#0d1630'],
          [0.7, '#2c3a63'],
          [0.93, '#8a6a78'],
          [1, '#d09a78'],
        ] as const)
      : ([
          [0, '#8fbbe6'],
          [0.6, '#cfe2f3'],
          [1, '#f6f8f6'],
        ] as const))
      sky.addColorStop(stop, color);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 262);
    ctx.fillStyle = evening ? '#171c20' : '#cdd5b8';
    ctx.fillRect(0, 262, 1024, 250);
    // Out-of-focus greenery along the horizon, as through a real window.
    let seed = 7;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let layer = 0; layer < 3; layer++)
      for (let i = 0; i < 150; i++) {
        const radius = 3 + rand() * (9 - layer * 2);
        ctx.fillStyle = evening
          ? ['#39405a', '#232b3b', '#151b22'][layer]
          : ['#dfe8e2', '#cbd9c6', '#b4c8a8'][layer];
        ctx.beginPath();
        ctx.arc(rand() * 1024, 259 + layer * 4 - rand() * (8 - layer * 2), radius, 0, 7);
        ctx.fill();
      }
    soften(c, 6);
    map.needsUpdate = true;
    outside.visible = true;
  }
  /** Walking adds a ceiling and a view; the dollhouse stays open. */
  function setIndoors(on: boolean) {
    ceilings.visible = on && !!bounced;
    if (on && bounced) showOutside();
    else if (outside) outside.visible = false;
    materials.glass.opacity = on && bounced ? 0.07 : 0.25;
    shadowBounds();
    applyLighting();
    bakeLight();
  }
  function updateRoomLights() {
    if (bounced?.active()) {
      adaptExposure();
      return;
    }
    if (lighting !== 'evening' || !quality.physical) return;
    const target = walking ? camera.position : controls.target,
      near = [...lightFixtures].sort(
        (a, b) => a.position.distanceToSquared(target) - b.position.distanceToSquared(target),
      );
    roomLights.forEach((l, i) => {
      const f = near[i];
      l.intensity = lighting === 'evening' && f ? (quality.physical ? 24 : 12) : 0;
      if (f) l.position.copy(f.position);
    });
  }
  function setLighting(value: string) {
    lighting = value === 'evening' ? 'evening' : 'day';
    host.dataset.lighting = lighting;
    applyLighting();
    if (walking && bounced) showOutside();
    bakeLight();
    render();
  }

  const materials = {
    wall: new THREE.MeshStandardMaterial({
      color: 0xe9e6db,
      roughness: 0.92,
      shadowSide: THREE.DoubleSide,
    }),
    wallCap: new THREE.MeshStandardMaterial({
      color: 0x37363a,
      roughness: 0.88,
      shadowSide: THREE.DoubleSide,
    }),
    column: new THREE.MeshStandardMaterial({ color: 0x7d9196, roughness: 0.83 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x514b43, roughness: 0.58, metalness: 0.18 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xd9e8e8,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      roughness: 0.17,
      metalness: 0.08,
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0xf0ede5, roughness: 0.56 }),
    door: new THREE.MeshStandardMaterial({ color: 0xe7d9c4, roughness: 0.72 }),
    base: new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 1 }),
    ceiling: new THREE.MeshStandardMaterial({
      color: 0xf1efea,
      roughness: 1,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
    }),
  };
  // Ultra uses screen-space ambient occlusion, without a separate renderer.
  // Limit the postprocessing pixel ratio and fall back to direct rendering if
  // a device cannot allocate the extra render targets.
  let composer:
    | import('three/examples/jsm/postprocessing/EffectComposer.js').EffectComposer
    | null = null;
  let aoPass: import('three/examples/jsm/postprocessing/GTAOPass.js').GTAOPass | null = null;
  let outputPass: import('three/examples/jsm/postprocessing/OutputPass.js').OutputPass | null =
    null;
  function disposeEffects() {
    aoPass?.dispose();
    outputPass?.dispose();
    composer?.dispose();
    aoPass = null;
    outputPass = null;
    composer = null;
    host.dataset.ambientOcclusion = 'off';
  }
  if (quality.name === 'ultra') {
    void Promise.all([
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/GTAOPass.js'),
      import('three/examples/jsm/postprocessing/OutputPass.js'),
    ])
      .then(([{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }]) => {
        if (disposed || renderer.capabilities.isWebGL2 !== true) return;
        // The composer draws off screen, where the canvas antialiasing does not
        // apply: give it samples of its own and the same pixel density.
        composer = new EffectComposer(
          renderer,
          new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
        );
        composer.setPixelRatio(quality.pixelRatio);
        aoPass = new GTAOPass(scene, camera);
        aoPass.blendIntensity = 0.6;
        aoPass.updateGtaoMaterial({ radius: 0.25, samples: 8 });
        outputPass = new OutputPass();
        composer.addPass(new RenderPass(scene, camera));
        composer.addPass(aoPass);
        composer.addPass(outputPass);
        composer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
        host.dataset.ambientOcclusion = 'on';
        render();
      })
      .catch(() => {
        disposeEffects();
        render();
      });
  }
  // Moving must stay fluid on any phone: when frames run late the resolution
  // drops a step, and the picture sharpens again as soon as movement stops.
  let density = 1,
    pace = 20,
    lastFrame = 0,
    settle: ReturnType<typeof setTimeout> | undefined;
  function setDensity(value: number) {
    density = value;
    renderer.setPixelRatio(quality.pixelRatio * density);
    composer?.setPixelRatio(quality.pixelRatio * density);
    host.dataset.density = String(density);
  }
  function keepPace() {
    // Without a graphics card, resizing costs more than it saves.
    if (software) return;
    const now = performance.now(),
      gap = now - lastFrame;
    lastFrame = now;
    // A long pause is not a slow frame.
    pace = gap < 400 ? pace * 0.85 + gap * 0.15 : 20;
    if (pace > 42 && density > 0.6) {
      setDensity(Math.max(0.55, density - 0.15));
      pace = 25;
    }
    clearTimeout(settle);
    if (density < 1)
      settle = setTimeout(() => {
        if (disposed || !active) return;
        setDensity(1);
        lastFrame = 0;
        render();
      }, 600);
  }
  // One render per animation frame regardless of how many pointer/resize events arrive.
  function render() {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!active) return;
      const depth = camera
        .getWorldDirection(new THREE.Vector3())
        .dot(camera.position.clone().negate());
      const { near, far } = walking
        ? { near: 0.045, far: Math.max(30, extent * 3) }
        : clipRange(extent, depth);
      if (camera.near !== near || camera.far !== far) {
        camera.near = near;
        camera.far = far;
        camera.updateProjectionMatrix();
      }
      // Resizing the drawing buffer clears it. Apply the size immediately
      // before rendering, never in the observer (which could present a blank
      // frame between the resize and the next requestAnimationFrame).
      if (resizePending) {
        resizePending = false;
        renderer.setSize(lastWidth, lastHeight, false);
        composer?.setSize(lastWidth, lastHeight);
      }
      keepPace();
      updateCutaway();
      updateRoomLights();
      bounced?.patch(scene);
      outside?.position.copy(camera.position);
      try {
        if (composer) composer.render();
        else renderer.render(scene, camera);
      } catch (error) {
        if (composer) {
          disposeEffects();
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
          updateHandles();
          return;
        }
        if (!renderer.shadowMap.enabled && !scene.environment) throw error;
        renderer.shadowMap.enabled = false;
        sun.castShadow = false;
        scene.environment = null;
        renderer.render(scene, camera);
      }
      host.dataset.triangles = String(renderer.info.render.triangles);
      camera.updateMatrixWorld();
      host.dataset.cameraMatrix = JSON.stringify(
        new THREE.Matrix4()
          .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
          .toArray(),
      );
      updateHandles();
      publishSelectionBounds();
    });
  }
  controls.addEventListener('change', render);
  let focusFrame = 0;
  function cancelFocus() {
    if (focusFrame) cancelAnimationFrame(focusFrame);
    focusFrame = 0;
  }
  // The framing a selection replaced. It is only restored while the person has
  // not moved the camera themselves.
  let resting: { target: Three.Vector3; position: Three.Vector3 } | null = null;
  const grabbed = { target: new THREE.Vector3(), position: new THREE.Vector3() };
  controls.addEventListener('start', () => {
    cancelFocus();
    grabbed.target.copy(controls.target);
    grabbed.position.copy(camera.position);
  });
  // Framing can land while a finger is down. That move is not the person's.
  function placeCamera(target: Three.Vector3, position: Three.Vector3) {
    controls.target.copy(target);
    camera.position.copy(position);
    controls.update();
    grabbed.target.copy(controls.target);
    grabbed.position.copy(camera.position);
    render();
  }
  // A tap, or dragging an object, also starts and ends a gesture here.
  controls.addEventListener('end', () => {
    if (
      grabbed.target.distanceTo(controls.target) > 1e-4 ||
      grabbed.position.distanceTo(camera.position) > 1e-4
    )
      resting = null;
  });
  function moveFocus(
    target: Three.Vector3,
    offset: Three.Vector3,
    animate: boolean,
    duration = 220,
  ) {
    cancelFocus();
    const destination = target.clone().add(offset);
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      placeCamera(target, destination);
      return;
    }
    const startTarget = controls.target.clone(),
      startPosition = camera.position.clone();
    const start = performance.now();
    const tick = (now: number) => {
      focusFrame = 0;
      if (!active || walking) return;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      placeCamera(
        startTarget.clone().lerp(target, eased),
        startPosition.clone().lerp(destination, eased),
      );
      if (progress < 1) focusFrame = requestAnimationFrame(tick);
    };
    focusFrame = requestAnimationFrame(tick);
  }
  /** The pose of the last automatic fit, kept until someone moves the camera. */
  let fitted: {
    top: boolean;
    position: typeof camera.position;
    target: typeof camera.position;
  } | null = null;
  function resize() {
    if (!active) return;
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    if (w === lastWidth && h === lastHeight) return;
    lastWidth = w;
    lastHeight = h;
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    resizePending = true;
    // A panel opened or the phone turned: keep the whole home in view, unless
    // the person has chosen their own angle.
    if (
      fitted &&
      !walking &&
      !focusFrame &&
      camera.position.distanceTo(fitted.position) < 0.001 &&
      controls.target.distanceTo(fitted.target) < 0.001
    )
      reset(fitted.top);
    else render();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  function clear() {
    cutawayData = [];
    cutawayBases.clear();
    hidden = new Set();
    outlineKey = '';
    clearSpecial();
    outline.visible = false;
    pickables = [];
    proxies.clear();
    for (const m of dynamic) {
      m.map?.dispose();
      m.dispose();
    }
    dynamic = [];
    modelGroup.traverse((o) => {
      if (isMesh(o) || isGridHelper(o)) o.geometry.dispose();
      if (isGridHelper(o)) {
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        materials.forEach((m) => m.dispose());
      }
    });
    scene.remove(modelGroup);
    modelGroup = new THREE.Group();
    scene.add(modelGroup);
  }
  function reset(top = false) {
    if (!last || walking) return;
    cancelFocus();
    resting = null;
    fitted = null;
    // A disclosure can change the canvas size within the same event. Fit to
    // its current rectangle rather than waiting for the ResizeObserver.
    resize();
    const v = top
      ? new THREE.Vector3(0, 1, 0.015).normalize()
      : new THREE.Vector3(0.025, 2.15, 1.0).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(v).normalize();
    const up = v.clone().cross(right);
    controls.target.set(0, last.height / 2000, 0);
    const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const horizontal = vertical * Math.max(0.1, aspect);
    // Fit the projected bounding box instead of a large enclosing sphere.
    // Include furniture outside the wall bounds without modifying the project.
    const corners = [];
    const { bounds, origin } = last;
    const minX = Math.min(
      bounds.x - 150,
      ...(currentLevel?.furniture ?? []).map((f) => f.x - Math.hypot(f.width, f.depth) / 2),
    );
    const maxX = Math.max(
      bounds.x + bounds.width + 150,
      ...(currentLevel?.furniture ?? []).map((f) => f.x + Math.hypot(f.width, f.depth) / 2),
    );
    const minZ = Math.min(
      bounds.y - 150,
      ...(currentLevel?.furniture ?? []).map((f) => f.y - Math.hypot(f.width, f.depth) / 2),
    );
    const maxZ = Math.max(
      bounds.y + bounds.height + 150,
      ...(currentLevel?.furniture ?? []).map((f) => f.y + Math.hypot(f.width, f.depth) / 2),
    );
    const maxY = Math.max(
      last.height,
      ...(currentLevel?.furniture ?? []).map((f) => f.elevation + f.height),
    );
    for (const x of [minX, maxX])
      for (const z of [minZ, maxZ])
        for (const y of [-150, maxY])
          corners.push(
            new THREE.Vector3((x - origin.x) / 1000, y / 1000, (z - origin.z) / 1000).sub(
              controls.target,
            ),
          );
    const distance =
      Math.max(
        1,
        ...corners.map(
          (p) =>
            p.dot(v) +
            Math.max(Math.abs(p.dot(right)) / horizontal, Math.abs(p.dot(up)) / vertical),
        ),
      ) * 1.055;
    camera.position.copy(controls.target).addScaledVector(v, distance);
    controls.minDistance = Math.max(0.08, extent / 100);
    controls.maxDistance = extent * 20;
    camera.updateProjectionMatrix();
    controls.update();
    fitted = { top, position: camera.position.clone(), target: controls.target.clone() };
    render();
  }
  function finishMaterial(f: WallFinish, wall = false, repeatX = 1, repeatY = 1) {
    const painted = f.material === 'paint' || f.material === 'satin';
    const map = painted ? null : materialTexture(THREE, f, wall);
    if (map) map.repeat.set(repeatX, repeatY);
    const m = new THREE.MeshStandardMaterial({
      color: map ? '#ffffff' : f.color,
      map,
      roughness: f.material === 'satin' ? 0.35 : f.material === 'marble' ? 0.42 : 0.88,
      side: wall ? THREE.FrontSide : THREE.DoubleSide,
      // Hidden joints are removed from the mesh, so both sides must cast shadow
      // or the sun slips through the corners.
      shadowSide: THREE.DoubleSide,
    });
    const key = (
      {
        paint: 'plaster',
        satin: 'plaster',
        laminate: 'oak',
        wood: 'oak',
        woodgrain: 'woodgrain',
        oak: 'oak',
        tile: 'tile',
        marble: 'marble',
        concrete: 'concrete',
        carpet: 'carpet',
      } as Record<string, string>
    )[f.material];
    if (key && !painted) details.apply(m, key, f.color, [repeatX, repeatY], true);
    if (key && painted && wall && quality.physical) details.relief(m, key, [repeatX, repeatY]);
    dynamic.push(m);
    return m;
  }
  function model(level: Level, { preserveCamera = false } = {}) {
    if (walking) stopWalk();
    currentLevel = level;
    const key = sceneKey(level);
    if (key === lastKey) {
      syncFurniture(level);
      if (!preserveCamera) reset();
      highlight(selection);
      return;
    }
    clear();
    lastKey = key;
    last = sceneGeometry(level);
    const { geometry, bounds: b, origin, height } = last;
    extent = Math.max(2, Math.hypot(b.width, b.height, height) / 1000);
    const rooms = detectRooms(level);
    modelRooms = rooms;
    const surfaces = exposedBoxFaces(geometry);
    cutawayData = cutawayWalls(level.walls, rooms, origin);
    const hosts = new Map(level.openings.map((o) => [o.id, o.wallId]));
    function surfaceGeometry(faces: Face[]) {
      const geo = new THREE.BufferGeometry(),
        positions = [],
        normals = [],
        uvs = [];
      for (const f of faces) {
        const start = positions.length / 3;
        for (let i = 1; i < f.vertices.length - 1; i++) {
          for (const j of [0, i, i + 1]) {
            const v = f.vertices[j];
            positions.push(...v.position.map((x) => x / 1000));
            normals.push(...f.normal);
            uvs.push(...v.uv);
          }
        }
        geo.addGroup(start, positions.length / 3 - start, f.materialIndex);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      return geo;
    }
    const addBox = (o: Omit<Box, 'id'> & { id?: string }, faces?: Face[]) => {
      if (faces && !faces.length) return;
      const geo = faces
        ? surfaceGeometry(faces)
        : new THREE.BoxGeometry(o.width / 1000, o.height / 1000, o.depth / 1000);
      let mat: Three.MeshStandardMaterial | Three.MeshStandardMaterial[] =
        (materials as Record<string, Three.MeshStandardMaterial>)[o.kind] || materials.wall;
      if (o.kind === 'wall') {
        const w = level.walls.find((w) => w.id === o.id);
        const left = finishMaterial(
            wallFinish(w ?? {}, 'left'),
            true,
            o.width / 1000,
            o.height / 1000,
          ),
          right = finishMaterial(
            wallFinish(w ?? {}, 'right'),
            true,
            o.width / 1000,
            o.height / 1000,
          );
        mat = [materials.wall, materials.wall, materials.wallCap, materials.wall, left, right];
      }
      if (o.kind === 'column') {
        const c = level.columns.find((c) => c.id === o.id),
          f = columnFinish(c ?? {});
        mat = finishMaterial(f, true, Math.max(o.width, o.depth) / 1000, o.height / 1000);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = o.kind !== 'glass';
      mesh.receiveShadow = true;
      if (o.kind === 'wall') mesh.userData = { kind: 'wall', id: o.id };
      else if (['column', 'door'].includes(o.kind)) mesh.userData = { kind: o.kind, id: o.id };
      else if (['glass', 'frame'].includes(o.kind)) mesh.userData = { kind: 'window', id: o.id };
      else mesh.userData = { kind: 'occluder' };
      mesh.userData.wallId = o.kind === 'wall' ? o.id : hosts.get(o.id ?? '');
      pickables.push(mesh);
      mesh.position.set((o.x - origin.x) / 1000, o.y / 1000, (o.z - origin.z) / 1000);
      mesh.rotation.y = o.rotation;
      modelGroup.add(mesh);
      // A low wall section preserves the floor-plan outline when a wall is cut
      // away, rather than making its entire footprint disappear. It is visual
      // only; the true wall and all openings retain their original geometry.
      if (o.kind === 'wall' && o.id) {
        const bottom = o.y - o.height / 2;
        const top = Math.min(o.y + o.height / 2, 420);
        if (top > bottom) {
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(o.width / 1000, (top - bottom) / 1000, o.depth / 1000),
            mat,
          );
          base.position.copy(mesh.position);
          base.position.y = (bottom + top) / 2000;
          base.rotation.copy(mesh.rotation);
          base.receiveShadow = true;
          base.castShadow = true;
          base.visible = false;
          modelGroup.add(base);
          const parts = cutawayBases.get(o.id) ?? [];
          parts.push(base);
          cutawayBases.set(o.id, parts);
        }
      }
      if (quality.physical && faces && o.kind === 'wall') {
        const trim = skirtingFaces(o, faces);
        if (trim.length) {
          const detail = new THREE.Mesh(surfaceGeometry(trim), materials.trim);
          detail.receiveShadow = true;
          mesh.add(detail);
        }
      }
    };
    if (geometry.length) {
      addBox({
        kind: 'base',
        x: origin.x,
        z: origin.z,
        y: -85,
        width: b.width + 300,
        height: 130,
        depth: b.height + 300,
        rotation: 0,
      });
      for (const room of rooms) {
        const finish = floorFinish(level, room.id);
        // Keep flooring continuous through door thresholds; picking/measurements use the clear boundary.
        const shape = new THREE.Shape(
          (room.centrelinePoints || room.points).map(
            (p) => new THREE.Vector2((p.x - origin.x) / 1000, -(p.y - origin.z) / 1000),
          ),
        );
        const geo = new THREE.ShapeGeometry(shape),
          pos = geo.attributes.position,
          uv = geo.attributes.uv,
          rad = (finish.rotation * Math.PI) / 180,
          scale = finish.scale / 1000;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = -pos.getY(i);
          uv.setXY(
            i,
            (x * Math.cos(rad) + y * Math.sin(rad)) / scale,
            (-x * Math.sin(rad) + y * Math.cos(rad)) / scale,
          );
        }
        const mesh = new THREE.Mesh(geo, finishMaterial(finish));
        mesh.receiveShadow = true;
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.003;
        mesh.userData = { kind: 'floor', id: room.id };
        pickables.push(mesh);
        modelGroup.add(mesh);
      }
      geometry.forEach((box, i) => addBox(box, surfaces[i]));
      ceilings.clear();
      for (const room of rooms) {
        const mesh = new THREE.Mesh(
          new THREE.ShapeGeometry(
            new THREE.Shape(
              room.centrelinePoints.map(
                (p) => new THREE.Vector2((p.x - origin.x) / 1000, (p.y - origin.z) / 1000),
              ),
            ),
          ),
          materials.ceiling,
        );
        mesh.rotation.x = Math.PI / 2;
        mesh.position.y = height / 1000;
        mesh.castShadow = mesh.receiveShadow = true;
        ceilings.add(mesh);
      }
      // The slab above, wider than the walls, so no sun slips in along the edge.
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry((b.width + 300) / 1000, 0.2, (b.height + 300) / 1000),
        materials.ceiling,
      );
      slab.position.y = height / 1000 + 0.11;
      slab.castShadow = true;
      ceilings.add(slab);
      modelGroup.add(ceilings);
      // Broad, soft studio grounding, independent of GPU shadow resolution.
      // This is a generated gradient, not a baked image of the project.
      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = shadowCanvas.height = 256;
      const ctx = shadowCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(24,22,20,0.28)';
        ctx.fillRect(36, 36, 184, 184);
        soften(shadowCanvas, 32);
        const map = new THREE.CanvasTexture(shadowCanvas);
        const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
        dynamic.push(material);
        const softShadow = new THREE.Mesh(
          new THREE.PlaneGeometry(
            ((b.width + 300) / 1000) * 1.39,
            ((b.height + 300) / 1000) * 1.39,
          ),
          material,
        );
        softShadow.rotation.x = -Math.PI / 2;
        softShadow.position.y = -0.172;
        modelGroup.add(softShadow);
      }
      for (const o of level.openings.filter((o) => ['window', 'cutout', 'door'].includes(o.kind))) {
        const w = level.walls.find((w) => w.id === o.wallId);
        if (!w) continue;
        const p = at(w, o.offset),
          half = o.width / 2000,
          h = o.height / 1000,
          shape = new THREE.Shape();
        shape.moveTo(-half, 0);
        shape.lineTo(half, 0);
        if (o.kind === 'cutout' && o.shape === 'arch') {
          shape.lineTo(half, h - half);
          for (let i = 1; i <= 32; i++) {
            const a = (i * Math.PI) / 32;
            shape.lineTo(Math.cos(a) * half, h - half + Math.sin(a) * half);
          }
        } else {
          shape.lineTo(half, h);
          shape.lineTo(-half, h);
        }
        shape.closePath();
        const geo = new THREE.ShapeGeometry(shape),
          mat = new THREE.MeshBasicMaterial({
            color: palettes[appearance].selectionEdge,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
        dynamic.push(mat);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.position.set((p.x - origin.x) / 1000, o.sill / 1000, (p.y - origin.z) / 1000);
        mesh.rotation.y = -angle(w);
        mesh.userData = { kind: o.kind, id: o.id, proxy: true, wallId: o.wallId };
        modelGroup.add(mesh);
        pickables.push(mesh);
        proxies.set(o.id, mesh);
      }
    }
    // Reference grid, not a calculated floor polygon.
    const grid = new THREE.GridHelper(
      Math.max(4, Math.ceil(extent * 1.6)),
      Math.min(40, Math.max(4, Math.ceil(extent * 1.6))),
      palettes[appearance].sceneAxis,
      palettes[appearance].sceneGrid,
    );
    grid.position.y = -0.14;
    grid.visible = referenceGrid;
    modelGroup.add(grid);
    syncFurniture(level);
    if (roomFocusId) setRoomFocus(roomFocusId);
    resize();
    if (!preserveCamera) reset();
    highlight(selection);
    status?.(
      geometry.length
        ? 'Tap to select · drag elsewhere to orbit'
        : 'Add furniture or return to 2D to draw walls',
    );
  }
  function updateCutaway() {
    if (!currentLevel || !last) return;
    const keep =
      selection?.kind === 'wall'
        ? selection.id
        : currentLevel?.openings.find((o) => o.id === selection?.id)?.wallId;
    const roomCutaway = roomFocus
      ? cutawayWalls(currentLevel.walls, [roomFocus], last.origin)
      : cutawayData;
    const next = hiddenWalls(roomCutaway, camera.position.clone().sub(controls.target), {
      enabled: cutaway && !walking,
      keep,
    });
    if (next.size !== hidden.size || [...next].some((id) => !hidden.has(id))) dirtyShadows();
    hidden = next;
    updateFurnitureVisibility();
    for (const [id, bases] of cutawayBases)
      for (const base of bases)
        base.visible = hidden.has(id) && (!roomFocus || roomWallIds.has(id));
    for (const mesh of pickables) {
      const data = mesh.userData;
      let show =
        !data.wallId ||
        ((!hidden.has(data.wallId) || data.kind === 'door') &&
          (!data.proxy ||
            (!hidden.has(data.wallId) &&
              selection?.id === data.id &&
              selection?.kind === data.kind)));
      if (roomFocus) {
        if (data.wallId) show = show && roomWallIds.has(data.wallId);
        else if (data.kind === 'floor') show = data.id === roomFocus.id;
        else if (data.kind === 'column')
          show = roomContains(
            roomFocus,
            currentLevel.columns.find((c) => c.id === data.id),
          );
        else if (data.kind === 'occluder') show = false;
      }
      mesh.visible = show;
    }
  }
  let visibilityKey = '';
  function updateFurnitureVisibility() {
    if (!currentLevel) return;
    const roofless = cutaway && !walking;
    const visible = currentLevel.furniture
      .filter(
        (o) =>
          (!roomFocus || roomContains(roomFocus, o)) &&
          (!roofless ||
            getProduct(o.product)?.mount !== 'ceiling' ||
            o.elevation < 1800 ||
            selection?.id === o.id),
      )
      .map((o) => o.id);
    const key = visible.join('|');
    if (key !== visibilityKey) {
      visibilityKey = key;
      furniture.setVisibleIds(visible);
      dirtyShadows();
    }
    host.dataset.visibleFurniture = String(visible.length);
  }
  function applyRoomVisibility() {
    if (!currentLevel) return;
    updateFurnitureVisibility();
    host.dataset.roomFocus = roomFocusId || '';
    modelGroup.traverse((o) => {
      if (isGridHelper(o)) o.visible = referenceGrid && !roomFocus && !walking;
    });
    contactShadows.setVisible(!roomFocus);
    dirtyShadows();
    guideKey = '';
  }
  function setRoomFocus(id: string | null, { frame = false } = {}) {
    roomFocusId = id;
    roomFocus = modelRooms.find((r) => r.id === id) || null;
    roomWallIds = new Set(roomFocus?.walls.map((w) => w.wallId) || []);
    if (!last || !currentLevel) return;
    applyRoomVisibility();
    if (frame && roomFocus) {
      const p = roomFocus.points,
        b = {
          left: Math.min(...p.map((v) => v.x)),
          right: Math.max(...p.map((v) => v.x)),
          top: Math.min(...p.map((v) => v.y)),
          bottom: Math.max(...p.map((v) => v.y)),
        };
      resize();
      const target = new THREE.Vector3(
        ((b.left + b.right) / 2 - last.origin.x) / 1000,
        last.height / 3000,
        ((b.top + b.bottom) / 2 - last.origin.z) / 1000,
      );
      const distance = objectFocusDistance(
        { width: b.right - b.left, depth: b.bottom - b.top, height: last.height },
        {
          aspect: camera.aspect,
          fov: camera.fov,
          current: Infinity,
          min: controls.minDistance,
          max: controls.maxDistance,
        },
      );
      const offset = camera.position.clone().sub(controls.target),
        orbit = new THREE.Spherical().setFromVector3(offset);
      orbit.radius = distance;
      orbit.phi = Math.min(orbit.phi, Math.PI * 0.31);
      offset.setFromSpherical(orbit);
      moveFocus(target, offset, true);
    } else if (frame && !roomFocus) reset();
    render();
  }
  function setGuides(enabled: boolean) {
    if (guidesEnabled !== !!enabled) {
      guidesEnabled = !!enabled;
      guideKey = '';
      render();
    }
  }
  function setAppearance(value: ResolvedAppearance) {
    appearance = palettes[value] ? value : 'light';
    const p = palettes[appearance];
    if (scene.background instanceof THREE.Color) scene.background.set(p.scene);
    renderer.setClearColor(p.scene);
    selectMat.color.set(p.selectionEdge);
    modelGroup.traverse((o) => {
      if (isGridHelper(o)) {
        const colors = o.geometry.getAttribute('color'),
          points = o.geometry.getAttribute('position'),
          axis = new THREE.Color(p.sceneAxis),
          minor = new THREE.Color(p.sceneGrid);
        for (let i = 0; i < colors.count; i += 2) {
          const center =
            (Math.abs(points.getX(i)) < 1e-6 && Math.abs(points.getX(i + 1)) < 1e-6) ||
            (Math.abs(points.getZ(i)) < 1e-6 && Math.abs(points.getZ(i + 1)) < 1e-6);
          const c = center ? axis : minor;
          colors.setXYZ(i, c.r, c.g, c.b);
          colors.setXYZ(i + 1, c.r, c.g, c.b);
        }
        colors.needsUpdate = true;
      }
    });
    render();
  }
  function setReferenceGrid(enabled: boolean) {
    referenceGrid = enabled;
    modelGroup.traverse((o) => {
      if (isGridHelper(o)) o.visible = referenceGrid && !roomFocus && !walking;
    });
    render();
  }
  function setCutaway(enabled: boolean) {
    cutaway = !!enabled;
    render();
  }
  function syncFurniture(level: Level) {
    if (!last) return;
    const origin = last.origin;
    // By category, so every lamp in the catalogue lights up, contributed ones too.
    lightFixtures = level.furniture
      .filter((o) => getProduct(o.product)?.category === 'Lighting')
      .map((o) => ({
        power: (getProduct(o.product)?.mount === 'ceiling'
          ? [5.2, 4.25, 3.15]
          : [2.7, 2.0, 1.25]) as Vec3,
        position: new THREE.Vector3(
          (o.x - origin.x) / 1000,
          (o.elevation + o.height * 0.65) / 1000,
          (o.y - origin.z) / 1000,
        ),
      }));
    furniture.sync(level.furniture || [], last.origin);
    guideKey = '';
    host.dataset.realisticAssets = String(furniture.assetCount());
    if (contactShadowsEnabled) {
      try {
        contactShadows.sync(level, last.origin, last.bounds);
      } catch (error) {
        contactShadowsEnabled = false;
        contactShadows.clear();
        console.warn('Contact shadows disabled:', error);
      }
    }
    extent = Math.max(
      2,
      Math.hypot(last.bounds.width, last.bounds.height, last.height) / 1000,
      ...(level.furniture || []).map(
        (o) =>
          (2 *
            Math.hypot(
              o.x - origin.x,
              o.y - origin.z,
              o.elevation + o.height,
              o.width / 2,
              o.depth / 2,
            )) /
          1000,
      ),
    );
    applyRoomVisibility();
    shadowBounds();
    bakeLight();
    render();
  }
  function clearSpecial() {
    if (specialOutline) {
      specialOutline.geometry.dispose();
      scene.remove(specialOutline);
      specialOutline = null;
    }
  }
  function selectionOutline(sel: Selection | null) {
    const key = lastKey + '|' + (sel?.kind ?? '') + '|' + (sel?.id ?? '');
    if (key === outlineKey) return;
    outlineKey = key;
    clearSpecial();
    outline.visible = false;
    if (!sel || !last || !currentLevel || sel.kind === 'furniture') return;
    const { origin } = last,
      l = currentLevel,
      obj =
        sel.kind === 'floor'
          ? detectRooms(l).find((r) => r.id === sel.id)
          : [...l.walls, ...l.columns, ...l.openings].find((o) => o.id === sel.id);
    if (!obj) return;
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, r: number) => {
      outline.position.set((x - origin.x) / 1000, y / 1000, (z - origin.z) / 1000);
      outline.scale.set((w + 8) / 1000, (h + 8) / 1000, (d + 8) / 1000);
      outline.rotation.set(0, r, 0);
      outline.visible = true;
    };
    if (sel.kind === 'wall' && 'kind' in obj && obj.kind === 'wall') {
      const p = at(obj, Math.hypot(obj.b.x - obj.a.x, obj.b.y - obj.a.y) / 2);
      box(
        p.x,
        obj.height / 2,
        p.y,
        Math.hypot(obj.b.x - obj.a.x, obj.b.y - obj.a.y),
        obj.height,
        obj.thickness,
        -angle(obj),
      );
    } else if (sel.kind === 'column' && 'kind' in obj && obj.kind === 'column')
      box(
        obj.x,
        obj.height / 2,
        obj.y,
        obj.width,
        obj.height,
        obj.depth,
        (-obj.rotation * Math.PI) / 180,
      );
    else if (sel.kind === 'floor' && 'points' in obj) {
      const points = obj.points.map(
        (p) => new THREE.Vector3((p.x - origin.x) / 1000, 0.014, (p.y - origin.z) / 1000),
      );
      specialOutline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(points),
        selectMat,
      );
    } else {
      const proxy = proxies.get(obj.id);
      if (!proxy) return;
      specialOutline = new THREE.LineSegments(new THREE.EdgesGeometry(proxy.geometry), selectMat);
      specialOutline.position.copy(proxy.position);
      specialOutline.rotation.copy(proxy.rotation);
    }
    if (specialOutline) {
      specialOutline.renderOrder = 101;
      scene.add(specialOutline);
    }
  }
  function highlight(sel: Selection | null) {
    if (sel?.id !== selection?.id) cancelFocus();
    if (handleDrag && sel?.id !== handleDrag.original.id) stopHandle(true);
    if (sel?.id !== newObjectId) newObjectId = null;
    selection = sel;
    guideKey = '';
    selectionOutline(sel);
    for (const mesh of pickables) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mesh.userData.kind === 'wall') {
        for (let i = 4; i < 6; i++) {
          const m = mats[i];
          if (isStandardMaterial(m))
            m.emissive.set(
              sel?.kind === 'wall' &&
                sel.id === mesh.userData.id &&
                sel.side === (i === 4 ? 'left' : 'right')
                ? 0x123b35
                : 0x000000,
            );
        }
      } else if (mesh.userData.kind === 'column' && isStandardMaterial(mats[0]))
        mats[0].emissive.set(
          sel?.kind === 'column' && sel.id === mesh.userData.id ? 0x173c30 : 0x000000,
        );
      else if (mesh.userData.kind === 'floor' && isStandardMaterial(mats[0]))
        mats[0].emissive.set(
          sel?.kind === 'floor' && sel.id === mesh.userData.id ? 0x173c30 : 0x000000,
        );
      else if (mesh.userData.proxy) {
        mesh.visible = sel?.id === mesh.userData.id && sel?.kind === mesh.userData.kind;
        if (!Array.isArray(mesh.material)) mesh.material.opacity = mesh.visible ? 0.23 : 0;
      }
    }
    render();
  }
  const ray = new THREE.Raycaster(),
    pointers = new Set<number>();
  let tap: Tap | null = null;
  let transformMode: TransformMode = 'move',
    proportional = false,
    handleDrag: HandleDrag | null = null;
  const overlay = document.createElement('div');
  overlay.className = 'object-handles';
  overlay.setAttribute('role', 'group');
  overlay.setAttribute('aria-label', 'Object transform handles');
  host.append(overlay);
  const ARROWS = '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
    VERTICAL = '<path d="M7 3h10M7 21h10M12 7v10M9 10l3-3 3 3M9 14l3 3 3-3"/>';
  const defs: HandleDef[] = [
    {
      kind: 'move',
      label: 'Move selected object',
      icon: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    },
    { kind: 'resize', a: 1, b: 0, label: 'Resize width', icon: ARROWS },
    { kind: 'resize', a: 0, b: 1, label: 'Resize depth', icon: ARROWS },
    { kind: 'height', label: 'Resize height', icon: VERTICAL },
    {
      kind: 'rotate',
      label: 'Rotate selected object',
      icon: '<path d="M20 5v5h-5M20 10a8 8 0 1 0-1 8"/>',
    },
    { kind: 'resize', a: 1, b: 1, corner: true, label: 'Resize width and depth', icon: ARROWS },
    { kind: 'resize', a: -1, b: 1, corner: true, label: 'Resize opposite corner', icon: ARROWS },
    { kind: 'elevation', label: 'Change object elevation', icon: VERTICAL },
    {
      kind: 'unlock',
      label: 'Unlock object',
      icon: '<path d="M7 10h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM8 10V7a4 4 0 0 1 8 0v3"/>',
    },
  ];
  const handles = defs.map((d) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'object-handle handle-' + d.kind + (d.corner ? ' handle-corner' : '');
    el.setAttribute('aria-label', d.label);
    el.title = d.label;
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      d.icon +
      '</svg>';
    el.hidden = true;
    overlay.append(el);
    return { ...d, el };
  });
  const contourOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  contourOverlay.classList.add('selection-contour');
  contourOverlay.setAttribute('aria-hidden', 'true');
  contourOverlay.innerHTML =
    '<path class="contour-ring"/><path class="contour-ticks"/><path class="contour-wedge"/><path class="contour-hull"/><path class="contour-foot"/>';
  const contourPart = (name: string, d: string) => {
    const path = contourOverlay.querySelector('.contour-' + name)!;
    if (path.getAttribute('d') !== d) path.setAttribute('d', d);
  };
  const clearContour = () => {
    for (const name of ['ring', 'ticks', 'wedge', 'hull', 'foot']) contourPart(name, '');
  };
  let newObjectId: string | null = null;
  let side = { a: 1, b: 1 };
  // A tap on the rotate handle turns the object by a quarter, visibly.
  let spin: { id: string; rotation: number } | null = null,
    spinFrame = 0;
  const placementMarker = document.createElement('div');
  placementMarker.className = 'placement-marker';
  placementMarker.textContent = 'New object';
  placementMarker.hidden = true;
  placementMarker.setAttribute('aria-hidden', 'true');
  overlay.append(placementMarker);
  const clearanceOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  clearanceOverlay.classList.add('clearance-overlay');
  clearanceOverlay.setAttribute('aria-hidden', 'true');
  overlay.prepend(contourOverlay, clearanceOverlay);
  const readout = document.createElement('button');
  readout.type = 'button';
  readout.setAttribute('aria-label', 'Edit exact measurement');
  readout.addEventListener('click', () => {
    document
      .getElementById('design-inspector')
      ?.dispatchEvent(new CustomEvent('planner:exact-property', { detail: readout.dataset.field }));
  });
  readout.className = 'transform-readout';
  readout.hidden = true;
  overlay.append(readout);
  const selectionIds = () =>
    selection?.kind === 'furniture' ? selection.ids || [selection.id] : [];
  const selectedItems = () => (currentLevel ? selectedFurniture(currentLevel, selectionIds()) : []);
  function selectedObject() {
    const ref = selection;
    return ref?.kind === 'furniture' ? currentLevel?.furniture.find((o) => o.id === ref.id) : null;
  }
  function worldPoint(o: Furniture, x = 0, z = 0, y = o.elevation) {
    if (!last) throw Error('No scene');
    const r = (o.rotation * Math.PI) / 180;
    return new THREE.Vector3(
      (o.x - last.origin.x + x * Math.cos(r) - z * Math.sin(r)) / 1000,
      y / 1000,
      (o.y - last.origin.z + x * Math.sin(r) + z * Math.cos(r)) / 1000,
    );
  }
  function screenPoint(p: Three.Vector3): ScreenPoint {
    const v = p.clone().project(camera);
    return {
      x: ((v.x + 1) * host.clientWidth) / 2,
      y: ((1 - v.y) * host.clientHeight) / 2,
      visible: v.z >= -1 && v.z <= 1,
    };
  }
  // Actual selected geometry projected into the current camera, not a tapped
  // screen point. The mobile inspector follows when orbiting/zooming/moving.
  function publishSelectionBounds() {
    const points: Three.Vector3[] = [];
    if (!walking && !presentation && selection && last && currentLevel) {
      if (selection.kind === 'furniture') {
        const objects = selectedItems();
        for (const o of objects) {
          const preview =
            handleDrag?.preview?.id === o.id
              ? handleDrag.preview
              : furnitureDrag?.moved && furnitureDrag.original.id === o.id
                ? { ...furnitureDrag.original, ...furnitureDrag.next }
                : o;
          for (const x of [-preview.width / 2, preview.width / 2])
            for (const z of [-preview.depth / 2, preview.depth / 2])
              for (const y of [preview.elevation, preview.elevation + preview.height])
                points.push(worldPoint(preview, x, z, y));
        }
      } else {
        const object = outline.visible ? outline : specialOutline;
        if (object) {
          object.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(object);
          if (!box.isEmpty())
            for (const x of [box.min.x, box.max.x])
              for (const y of [box.min.y, box.max.y])
                for (const z of [box.min.z, box.max.z]) points.push(new THREE.Vector3(x, y, z));
        }
      }
    }
    const projected = points
      .map(screenPoint)
      .filter((p) => p.visible && Number.isFinite(p.x) && Number.isFinite(p.y));
    const value = projected.length
      ? JSON.stringify({
          left: Math.round(Math.min(...projected.map((p) => p.x))),
          top: Math.round(Math.min(...projected.map((p) => p.y))),
          right: Math.round(Math.max(...projected.map((p) => p.x))),
          bottom: Math.round(Math.max(...projected.map((p) => p.y))),
        })
      : '';
    if (host.dataset.selectionBounds !== value) host.dataset.selectionBounds = value;
  }
  function drawGuides(o: Furniture | null | undefined) {
    if (
      !guidesEnabled ||
      !o ||
      !last ||
      !currentLevel ||
      selectedItems().length > 1 ||
      !moving() ||
      o.id === newObjectId
    ) {
      if (clearanceOverlay.childNodes.length) clearanceOverlay.replaceChildren();
      return;
    }
    camera.updateMatrixWorld();
    const key = [
      o.id,
      o.x,
      o.y,
      o.elevation,
      o.width,
      o.depth,
      o.height,
      o.rotation,
      roomFocusId,
    ].join('|');
    if (key !== guideKey) {
      cachedGuides = clearanceGuides(currentLevel, o, { exclude: selectionIds() });
      guideKey = key;
    }
    const origin = last.origin,
      h = (o.elevation + 30) / 1000,
      project = (p: Point) =>
        screenPoint(new THREE.Vector3((p.x - origin.x) / 1000, h, (p.y - origin.z) / 1000));
    const visible = (p: ScreenPoint) =>
      p.visible && p.x >= 0 && p.x <= host.clientWidth && p.y >= 0 && p.y <= host.clientHeight;
    let markup = '';
    const labels: ScreenPoint[] = [];
    for (const g of [...cachedGuides, ...alignmentGuides]) {
      const a = project(g.a),
        b = project(g.b);
      if (!a.visible || !b.visible) continue;
      const alignment = g.distance === undefined;
      markup +=
        '<line ' +
        (alignment ? 'class="alignment-line" ' : '') +
        'x1="' +
        a.x +
        '" y1="' +
        a.y +
        '" x2="' +
        b.x +
        '" y2="' +
        b.y +
        '"/>';
      const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 9, visible: true };
      if (!alignment && visible(p) && !labels.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 42)) {
        labels.push(p);
        const label = formatDistance(g.distance ?? 0, getUnit?.() || 'metric'),
          width = label.length * 7.6 + 22;
        // Centred on the dashed line, like the value next to a handle.
        markup +=
          '<rect x="' +
          (p.x - width / 2) +
          '" y="' +
          (p.y - 6) +
          '" width="' +
          width +
          '" height="30" rx="15"/><text x="' +
          p.x +
          '" y="' +
          (p.y + 9.5) +
          '">' +
          label +
          '</text>';
      }
    }
    if (clearanceOverlay.innerHTML !== markup) clearanceOverlay.innerHTML = markup;
  }
  const compactLayout = () => document.getElementById('app')?.dataset.layout !== 'desktop';
  /** The property being dragged right now, on the object or on its slider. */
  const liveProperty = () =>
    handleDrag?.moved
      ? handleProperty(handleDrag.handle)
      : furnitureDrag?.moved
        ? 'furniture-move'
        : (document.getElementById('app')?.dataset.scrub ?? '');
  const moving = () => /^furniture-(x|y|move)$/.test(liveProperty());
  function handleProperty(h: HandleDef) {
    return h.kind === 'resize'
      ? h.corner
        ? 'furniture-size'
        : h.a
          ? 'furniture-width'
          : 'furniture-depth'
      : 'furniture-' + (h.kind === 'rotate' ? 'rotation' : h.kind);
  }
  function usableArea(): Area {
    const box = host.getBoundingClientRect(),
      safe = canvasControlBounds(host);
    return {
      left: safe.left - box.left,
      top: safe.top - box.top,
      right: safe.right - box.left,
      bottom: safe.bottom - box.top,
    };
  }
  const objectPoints = (o: Furniture) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].flatMap(([a, b]) => [
      screenPoint(worldPoint(o, (a * o.width) / 2, (b * o.depth) / 2)),
      screenPoint(worldPoint(o, (a * o.width) / 2, (b * o.depth) / 2, o.elevation + o.height)),
    ]);
  const hullPath = (points: ScreenPoint[]) => {
    const seen = points.filter((p) => p.visible);
    return seen.length > 2 ? svgPath(contour(seen), true) : '';
  };
  /** One continuous outline around whatever is selected, in screen space. */
  function drawContour(o: Furniture | null | undefined, live: string) {
    let hull = '',
      foot = '',
      ring = '',
      ticks = '',
      wedge = '';
    if (o && last) {
      const dx = furnitureDrag ? o.x - furnitureDrag.original.x : 0,
        dy = furnitureDrag ? o.y - furnitureDrag.original.y : 0;
      for (const item of selectedItems())
        hull += hullPath(
          objectPoints(item.id === o.id ? o : { ...item, x: item.x + dx, y: item.y + dy }),
        );
      if (live && live !== 'furniture-height') {
        const base = objectPoints(o).filter((_, n) => n % 2 === 0);
        if (base.every((p) => p.visible)) foot = svgPath(base, true);
      }
      if (live === 'furniture-rotation') {
        const radius = Math.hypot(o.width, o.depth) / 2 + 160,
          flat = { ...o, rotation: 0 },
          at = (degrees: number, k = 1) => {
            const r = (degrees * Math.PI) / 180;
            return screenPoint(
              worldPoint(flat, Math.cos(r) * radius * k, Math.sin(r) * radius * k),
            );
          },
          steps = (n: number, fn: (i: number) => ScreenPoint) =>
            Array.from({ length: n }, (_, i) => fn(i));
        const circle = steps(73, (i) => at(i * 5));
        if (circle.every((p) => p.visible)) {
          const from = handleDrag?.original.rotation ?? o.rotation,
            sweep = ((o.rotation - from + 540) % 360) - 180;
          ring = svgPath(circle);
          for (let i = 0; i < 24; i++)
            ticks += svgPath([at(i * 15, i % 6 ? 0.95 : 0.88), at(i * 15)]);
          wedge = svgPath(
            [screenPoint(worldPoint(flat)), ...steps(25, (i) => at(from + (sweep * i) / 24))],
            true,
          );
        }
      }
    } else if (selection && selection.kind !== 'furniture') {
      const object = outline.visible ? outline : specialOutline;
      if (object) {
        object.updateWorldMatrix(true, false);
        const positions = object.geometry.getAttribute('position'),
          points = Array.from({ length: positions.count }, (_, i) =>
            screenPoint(
              new THREE.Vector3()
                .fromBufferAttribute(positions, i)
                .applyMatrix4(object.matrixWorld),
            ),
          );
        hull =
          selection.kind === 'floor'
            ? points.every((p) => p.visible)
              ? svgPath(points, true)
              : ''
            : hullPath(points);
      }
    }
    contourPart('hull', hull);
    contourPart('foot', foot);
    contourPart('ring', ring);
    contourPart('ticks', ticks);
    contourPart('wedge', wedge);
  }
  function updateHandles() {
    const compact = compactLayout();
    const property = document.getElementById('design-inspector')?.dataset.deckProperty ?? '';
    if (walking || presentation || !last || !active) {
      clearanceOverlay.replaceChildren();
      clearContour();
      placementMarker.hidden = true;
      readout.hidden = true;
      for (const h of handles) h.el.hidden = true;
      return;
    }
    camera.updateMatrixWorld();
    const saved = selectedObject(),
      o =
        handleDrag?.preview ??
        (furnitureDrag?.moved ? { ...furnitureDrag.original, ...furnitureDrag.next } : saved) ??
        null,
      shown = o && spin?.id === o.id ? { ...o, rotation: spin.rotation } : o;
    const live = liveProperty();
    drawGuides(shown);
    drawContour(shown, live);
    placementMarker.hidden = true;
    const points = shown ? objectPoints(shown) : [],
      inFront = points.length > 0 && points.every((p) => p.visible);
    const hull = inFront ? contour(points) : [];
    const box = hull.length
      ? {
          left: Math.min(...hull.map((p) => p.x)),
          right: Math.max(...hull.map((p) => p.x)),
          top: Math.min(...hull.map((p) => p.y)),
          bottom: Math.max(...hull.map((p) => p.y)),
        }
      : null;
    const area = usableArea();
    const reachable =
      box &&
      box.right > area.left &&
      box.left < area.right &&
      box.bottom > area.top &&
      box.top < area.bottom;
    if (!shown || !box || !reachable || selectedItems().length > 1) {
      for (const h of handles) if (handleDrag?.handle !== h) h.el.hidden = true;
      readout.hidden = true;
      return;
    }
    const centre = screenPoint(worldPoint(shown, 0, 0)),
      top = screenPoint(worldPoint(shown, 0, 0, shown.elevation + shown.height)),
      sideX = (a: number) => screenPoint(worldPoint(shown, (a * shown.width) / 2, 0)),
      sideY = (b: number) => screenPoint(worldPoint(shown, 0, (b * shown.depth) / 2));
    // Handles live on the sides nearest the viewer. A drag keeps its side.
    if (!handleDrag && !spin) {
      const near = (p: ScreenPoint) => p.x + 1.6 * p.y;
      side = {
        a: near(sideX(1)) >= near(sideX(-1)) ? 1 : -1,
        b: near(sideY(1)) >= near(sideY(-1)) ? 1 : -1,
      };
    }
    const turned = (p: ScreenPoint) => (Math.atan2(p.y - centre.y, p.x - centre.x) * 180) / Math.PI;
    const placed: { h: Handle; x: number; y: number }[] = [];
    for (const h of handles) {
      const corner = h.kind === 'resize' && h.corner;
      const show = shown.locked
        ? h.kind === 'unlock'
        : h.kind === 'elevation'
          ? canElevate(shown) &&
            (transformMode === 'elevation' || property === 'furniture-elevation')
          : corner
            ? !compact && transformMode === 'resize'
            : h.kind !== 'unlock';
      h.el.hidden = !show;
      if (!show) continue;
      if (h.kind === 'resize' && !h.corner) {
        if (h.a) h.a = side.a;
        else h.b = side.b;
      }
      let p: { x: number; y: number };
      if (h.kind === 'move') {
        // Dragging the object itself moves it. This one serves the keyboard.
        h.el.style.left = centre.x + 'px';
        h.el.style.top = centre.y + 'px';
        continue;
      }
      if (h.kind === 'resize') {
        const q = screenPoint(
          worldPoint(shown, ((h.a ?? 0) * shown.width) / 2, ((h.b ?? 0) * shown.depth) / 2),
        );
        p = pushOut(q, centre, 25);
        h.el.style.setProperty('--handle-turn', turned(q) + 'deg');
      } else if (h.kind === 'rotate')
        p = pushOut(
          screenPoint(worldPoint(shown, (-side.a * shown.width) / 2, (side.b * shown.depth) / 2)),
          centre,
          27,
        );
      else if (h.kind === 'elevation') p = { x: top.x + 50, y: box.top - 20 };
      else p = { x: top.x, y: box.top - 20 };
      placed.push({ h, ...p });
    }
    const inset = { left: 26, top: 24, right: 26, bottom: 26 };
    const spread = spreadHandles(
      placed,
      {
        left: area.left + inset.left,
        top: area.top + inset.top,
        right: area.right - inset.right,
        bottom: area.bottom - inset.bottom,
      },
      46,
    );
    placed.forEach(({ h }, n) => {
      const q = spread[n],
        on = live === handleProperty(h) || (live === 'furniture-size' && handleDrag?.handle === h);
      h.el.style.left = q.x + 'px';
      h.el.style.top = q.y + 'px';
      h.el.classList.toggle('is-live', on);
      h.el.classList.toggle('is-quiet', !!live && !on);
      if (on) {
        const below = h.kind === 'rotate' || (h.kind === 'resize' && !!h.b);
        readout.style.left = Math.min(area.right - 44, Math.max(area.left + 44, q.x)) + 'px';
        readout.style.top = q.y + (below ? 42 : -42) + 'px';
      }
    });
    if (shown.id === newObjectId && !live) {
      placementMarker.hidden = false;
      placementMarker.style.left =
        Math.max(area.left + 54, Math.min(area.right - 54, centre.x)) + 'px';
      placementMarker.style.top = Math.min(area.bottom - 18, box.bottom + 24) + 'px';
    }
    const measure = (key: 'width' | 'depth' | 'height' | 'elevation') =>
      formatDistance(shown[key], getUnit?.() || 'metric');
    const active2 = placed.some(({ h }) => h.el.classList.contains('is-live'));
    // While idle the desktop editor keeps its clickable exact measurement.
    const idle = !compact && !live && transformMode !== 'move' && !shown.locked;
    readout.hidden = !active2 && !idle;
    readout.classList.toggle('is-live', active2);
    readout.tabIndex = active2 ? -1 : 0;
    if (readout.hidden) return;
    const mode = active2
      ? live
      : transformMode === 'rotate'
        ? 'furniture-rotation'
        : transformMode === 'elevation'
          ? 'furniture-elevation'
          : 'furniture-size';
    readout.dataset.field = mode === 'furniture-size' ? 'furniture-width' : mode;
    readout.textContent =
      mode === 'furniture-rotation'
        ? Math.round(shown.rotation) + '°'
        : mode === 'furniture-size'
          ? [measure('width'), measure('depth'), measure('height')].join(' × ')
          : measure(mode.split('-')[1] as 'width' | 'depth' | 'height' | 'elevation');
    if (!active2) {
      readout.style.left = Math.max(area.left + 80, Math.min(area.right - 80, centre.x)) + 'px';
      readout.style.top = Math.min(area.bottom - 20, box.bottom + 46) + 'px';
    }
  }
  function pointerPlane(e: PointerEvent, plane: Three.Plane) {
    const r = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      ),
      camera,
    );
    return ray.ray.intersectPlane(plane, new THREE.Vector3());
  }
  function modelPoint(p: Three.Vector3) {
    if (!last) throw Error('No scene');
    return { x: p.x * 1000 + last.origin.x, y: p.z * 1000 + last.origin.z };
  }
  function stopHandle(cancel = false) {
    const d = handleDrag;
    if (!d) return;
    handleDrag = null;
    alignmentGuides = [];
    controls.enabled = active;
    if (d.moved) {
      onFurniturePreview?.(d.original.id, null);
      setScrub(null);
    }
    const o = selectedObject();
    if (o && last) {
      furniture.preview(o, last.origin);
      dirtyShadows();
    }
    if (!cancel && d.moved && d.patch && o?.id === d.original.id)
      onFurnitureTransform?.(d.original.id, d.patch);
    status?.('Tap to select · drag elsewhere to orbit');
    render();
  }
  function placementAnchor() {
    if (!active || !last) return null;
    return modelPoint(controls.target);
  }
  /** Put a point in the middle of the area no control covers. */
  function centred(target: Three.Vector3, offset: Three.Vector3) {
    if (!compactLayout()) return target;
    const area = usableArea(),
      unit =
        (2 * offset.length() * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
        Math.max(1, host.clientHeight),
      right = new THREE.Vector3(0, 1, 0).cross(offset).normalize(),
      up = offset.clone().normalize().cross(right);
    return target
      .clone()
      .addScaledVector(right, -((area.left + area.right) / 2 - host.clientWidth / 2) * unit)
      .addScaledVector(up, ((area.top + area.bottom) / 2 - host.clientHeight / 2) * unit);
  }
  /** The tighter of the two free dimensions decides how close to go. */
  function focusOptions(current: number) {
    const area = usableArea(),
      width = Math.max(1, host.clientWidth),
      height = Math.max(1, host.clientHeight),
      free = compactLayout()
        ? Math.min(area.right - area.left, area.bottom - area.top) / height
        : Math.min(1, width / height);
    return {
      aspect: free,
      fov: camera.fov,
      current,
      min: controls.minDistance,
      max: controls.maxDistance,
    };
  }
  function focusSelection({ frame = false, markNew = false, duration = 220 } = {}) {
    if (!active || !last || !selection) return;
    // However the element was reached, remember the view it was reached from.
    if (frame && compactLayout())
      resting ??= { target: controls.target.clone(), position: camera.position.clone() };
    const o = selectedObject();
    if (!o) {
      const object = outline.visible ? outline : specialOutline;
      if (!object || !frame) return;
      resize();
      object.updateWorldMatrix(true, false);
      const box = new THREE.Box3().setFromObject(object);
      if (box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3()),
        target = box.getCenter(new THREE.Vector3());
      const offset = camera.position.clone().sub(controls.target);
      const distance = objectFocusDistance(
        {
          width: Math.max(100, size.x * 1000),
          depth: Math.max(100, size.z * 1000),
          height: Math.max(100, size.y * 1000),
        },
        focusOptions(offset.length()),
      );
      offset.setLength(distance);
      moveFocus(centred(target, offset), offset, true, duration);
      return true;
    }
    // The catalog has just closed. Measure the reclaimed canvas before fitting.
    if (frame) resize();
    const selected = selectedItems(),
      bound = selected.length > 1 ? planarBounds(selected) : null;
    const framed = bound
      ? {
          ...o,
          width: bound.right - bound.left,
          depth: bound.bottom - bound.top,
          height: Math.max(...selected.map((v) => v.elevation + v.height)),
        }
      : o;
    const target = bound
        ? new THREE.Vector3(
            ((bound.left + bound.right) / 2 - last.origin.x) / 1000,
            framed.height / 2000,
            ((bound.top + bound.bottom) / 2 - last.origin.z) / 1000,
          )
        : worldPoint(o, 0, 0, o.elevation + o.height / 2),
      offset = camera.position.clone().sub(controls.target);
    if (frame) {
      const distance = objectFocusDistance(framed, focusOptions(offset.length()));
      // Preserve compass direction; prefer a slightly raised view of the item.
      const orbit = new THREE.Spherical().setFromVector3(offset);
      orbit.radius = distance;
      orbit.phi = Math.min(orbit.phi, Math.PI * 0.31);
      offset.setFromSpherical(orbit);
    }
    if (markNew) newObjectId = o.id;
    moveFocus(centred(target, offset), offset, true, duration);
    return true;
  }
  /** Selecting brings an element into the free area above the panel, closing
   * the panel returns to where the person was. Their own camera moves win. */
  function setInspectorFocus(focused: boolean) {
    if (!active || walking) return;
    if (focused) {
      focusSelection({ frame: true, duration: 650 });
    } else if (resting) {
      const saved = resting;
      resting = null;
      moveFocus(saved.target, saved.position.clone().sub(saved.target), true, 650);
    }
  }
  const handleMode = (h: HandleDef): TransformMode =>
    h.kind === 'resize' || h.kind === 'height'
      ? 'resize'
      : h.kind === 'rotate' || h.kind === 'elevation'
        ? h.kind
        : 'move';
  function setTransformMode(mode: TransformMode, lock = false) {
    if (transformMode !== mode && handleDrag && mode !== handleMode(handleDrag.handle))
      stopHandle(true);
    transformMode = ['move', 'resize', 'rotate', 'elevation'].includes(mode) ? mode : 'move';
    if (transformMode !== 'move') newObjectId = null;
    proportional = !!lock;
    render();
  }
  function turnQuarter() {
    const o = selectedObject();
    if (!o || o.locked || spin || selectedItems().length > 1) return;
    const from = o.rotation,
      to = (Math.floor(from / 90 + 0.001) + 1) * 90,
      id = o.id;
    onHandleProperty?.('furniture-rotation');
    onFurnitureTransform?.(id, { rotation: to % 360 });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    spin = { id, rotation: from };
    const tick = (now: number) => {
      const saved = selectedObject(),
        progress = Math.min(1, Math.max(0, (now - start) / 420));
      if (!saved || saved.id !== id || !last || handleDrag || furnitureDrag || progress === 1) {
        spin = null;
        const actual = currentLevel?.furniture.find((f) => f.id === id);
        if (actual && last && !handleDrag && !furnitureDrag) furniture.preview(actual, last.origin);
      } else {
        spin = { id, rotation: from + (to - from) * (1 - Math.pow(1 - progress, 4)) };
        furniture.preview({ ...saved, rotation: spin.rotation }, last.origin);
        spinFrame = requestAnimationFrame(tick);
      }
      dirtyShadows();
      render();
    };
    tick(start);
  }
  function startHandle(e: PointerEvent, h: Handle) {
    cancelFocus();
    if (!active || e.button !== 0 || handleDrag || spin || pointers.size) return;
    const o = selectedObject();
    if (
      !o ||
      o.locked ||
      selectedItems().length > 1 ||
      !last ||
      (h.kind === 'elevation' && !canElevate(o))
    )
      return;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -o.elevation / 1000),
      point = pointerPlane(e, plane);
    if (['resize', 'rotate', 'move'].includes(h.kind) && !point) return;
    const p = worldPoint(o, 0, 0, o.elevation),
      a = screenPoint(p),
      b = screenPoint(p.clone().add(new THREE.Vector3(0, 1, 0))),
      dx = b.x - a.x,
      dy = b.y - a.y,
      den = dx * dx + dy * dy;
    if (['height', 'elevation'].includes(h.kind) && den < 16) return;
    e.preventDefault();
    e.stopPropagation();
    controls.enabled = false;
    tap = null;
    handleDrag = {
      pid: e.pointerId,
      handle: h,
      original: { ...o },
      preview: { ...o },
      plane,
      point,
      startX: e.clientX,
      startY: e.clientY,
      dx,
      dy,
      den,
      moved: false,
      patch: null,
    };
    h.el.setPointerCapture(e.pointerId);
  }
  function moveHandle(e: PointerEvent) {
    const d = handleDrag;
    if (!d || d.pid !== e.pointerId || !last || !currentLevel) return;
    e.preventDefault();
    e.stopPropagation();
    const x = e.clientX - d.startX,
      y = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.hypot(x, y) < 5) return;
      d.moved = true;
      newObjectId = null;
      onHandleProperty?.(handleProperty(d.handle));
      setScrub(handleProperty(d.handle));
    }
    const h = d.handle,
      o = d.original,
      step = getMoveStep?.() ?? 10;
    let patch;
    if (h.kind === 'height' || h.kind === 'elevation')
      patch = verticalObject(o, (1000 * (x * d.dx + y * d.dy)) / d.den, {
        kind: h.kind,
        step,
        proportional,
      });
    else {
      const p = pointerPlane(e, d.plane);
      if (!p || !d.point) return;
      if (h.kind === 'move') {
        const x = o.x + (p.x - d.point.x) * 1000,
          y = o.y + (p.z - d.point.z) * 1000;
        const magnet = !!getMagnets?.() && !e.shiftKey;
        const result = precisionMove(currentLevel, o, x, y, { step, magnet, exclude: [o.id] });
        alignmentGuides = result.guides;
        patch =
          modularSnap(currentLevel, o, { x, y }, { magnet })?.patch ??
          surfaceMount(currentLevel, o, result.patch, { magnet });
      } else
        patch =
          h.kind === 'rotate'
            ? rotateObject(o, modelPoint(d.point), modelPoint(p), !!getMagnets?.() && !e.shiftKey)
            : resizeObject(o, (p.x - d.point.x) * 1000, (p.z - d.point.z) * 1000, {
                a: h.a,
                b: h.b,
                step,
                proportional,
              });
    }
    const next = furniturePatch(o, patch);
    if (!next) return;
    d.patch = patch;
    d.preview = next;
    furniture.preview(next, last.origin);
    onFurniturePreview?.(o.id, next);
    dirtyShadows();
    const hits = collisions(currentLevel, next);
    status?.(
      hits.length ? 'Possible overlap: ' + hits.join(', ') : 'Editing object · release to save',
    );
    render();
  }
  for (const h of handles) {
    const press = () => {
      if (h.kind === 'rotate') turnQuarter();
      else onHandleProperty?.(handleProperty(h));
    };
    h.el.addEventListener('pointerdown', (e) => startHandle(e, h));
    h.el.addEventListener('pointermove', moveHandle);
    h.el.addEventListener('pointerup', (e) => {
      if (handleDrag?.pid !== e.pointerId) return;
      const tapped = !handleDrag.moved;
      stopHandle();
      if (tapped) press();
    });
    // Assistive technology and the keyboard activate a handle without a drag.
    h.el.addEventListener('click', (e) => {
      if (h.kind === 'unlock') onUnlock?.();
      else if (e.detail === 0) press();
    });
    h.el.addEventListener('pointercancel', (e) => {
      if (handleDrag?.pid === e.pointerId) stopHandle(true);
    });
    h.el.addEventListener('lostpointercapture', (e) => {
      if (handleDrag?.pid === e.pointerId) stopHandle(true);
    });
    h.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        stopHandle(true);
        return;
      }
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const o = selectedObject();
      if (!o || o.locked || selectedItems().length > 1) return;
      e.preventDefault();
      const step = getMoveStep?.() ?? 10,
        n = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1;
      let patch;
      if (h.kind === 'rotate') patch = { rotation: (Math.round(o.rotation) + n + 360) % 360 };
      else if (h.kind === 'move')
        patch = {
          x: o.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
          y: o.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
        };
      else if (h.kind === 'height' || h.kind === 'elevation')
        patch = verticalObject(o, n * step, { kind: h.kind, step, proportional });
      else {
        const r = (o.rotation * Math.PI) / 180,
          a = h.a ?? 0,
          b = h.b ?? 0;
        patch = resizeObject(
          o,
          n * step * (a * Math.cos(r) - b * Math.sin(r)),
          n * step * (a * Math.sin(r) + b * Math.cos(r)),
          { a, b, step, proportional },
        );
      }
      onFurnitureTransform?.(o.id, patch);
    });
  }
  const hostEvents = new AbortController();
  const deckObserver = new MutationObserver(() => render());
  const deck = document.getElementById('design-inspector');
  if (deck)
    deckObserver.observe(deck, { attributes: true, attributeFilter: ['data-deck-property'] });
  const appRoot = document.getElementById('app');
  if (appRoot)
    deckObserver.observe(appRoot, {
      attributes: true,
      attributeFilter: ['data-scrub', 'data-layout'],
    });
  hostEvents.signal.addEventListener('abort', () => deckObserver.disconnect(), { once: true });
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (handleDrag && e.pointerId !== handleDrag.pid) stopHandle(true);
    },
    { capture: true, signal: hostEvents.signal },
  );

  const canvas = renderer.domElement;
  function hitAt(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        (-(e.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      camera,
    );
    updateCutaway();
    return ray.intersectObjects(
      [
        ...pickables.filter(
          (m) =>
            (m.visible ||
              (m.userData.proxy && (!roomFocus || roomWallIds.has(m.userData.wallId)))) &&
            !hidden.has(m.userData.wallId),
        ),
        ...furniture.pickables(),
      ],
      false,
    )[0];
  }
  function stopFurniture(cancel = false) {
    if (!furnitureDrag) return;
    const d = furnitureDrag;
    furnitureDrag = null;
    if (currentLevel && last)
      for (const o of d.originals) {
        const actual = currentLevel.furniture.find((f) => f.id === o.id);
        if (actual) furniture.preview(actual, last.origin);
      }
    alignmentGuides = [];
    guideKey = '';
    dirtyShadows();
    if (d.moved) {
      onFurniturePreview?.(d.id, null);
      setScrub(null);
    }
    if (!cancel) {
      if (d.moved) onFurnitureMove?.(d.id, d.next);
      else onPick?.({ kind: 'furniture', id: d.id });
    }
    status?.('Tap to select · drag elsewhere to orbit');
    render();
  }
  function stopDrag(cancel = false) {
    if (!openingDrag) return;
    const d = openingDrag;
    openingDrag = null;

    const mesh = proxies.get(d.id);
    if (mesh) {
      mesh.position.y = d.start / 1000;
      mesh.material.opacity = 0.23;
      mesh.material.depthTest = true;
      if (specialOutline) specialOutline.position.y = d.start / 1000;
    }
    if (!cancel && d.moved && d.next !== d.start) onElevation?.(d.id, d.next);
    else render();
  }
  // Capture before OrbitControls only when the user drags an already selected opening.
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!active || !currentLevel || !last) return;
      if (walking) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.button === 0) {
          walkPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
          walkTap = { x: e.clientX, y: e.clientY };
          canvas.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (presentation) return;
      if (openingDrag) stopDrag(true);
      if (furnitureDrag) stopFurniture(true);
      const hit = e.button === 0 ? hitAt(e) : null,
        kind = hit?.object.userData.kind,
        id = hit?.object.userData.id;
      if (
        hit &&
        !pointers.size &&
        kind === 'furniture' &&
        selectionIds().includes(id) &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const o = currentLevel.furniture.find((o) => o.id === id);
        if (o && !selectedItems().some((f) => f.locked)) {
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y),
            point = ray.ray.intersectPlane(plane, new THREE.Vector3());
          if (point) {
            pointers.add(e.pointerId);
            tap = null;
            furnitureDrag = {
              pid: e.pointerId,
              id,
              plane,
              startX: e.clientX,
              startY: e.clientY,
              point,
              original: { ...o },
              originals: selectedItems().map((f) => ({ ...f })),
              next: { x: o.x, y: o.y },
              moved: false,
            };
            return;
          }
        }
      }
      if (
        !pointers.size &&
        canDragSelection(selection, { kind, id }) &&
        ['window', 'cutout'].includes(kind) &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const mesh = proxies.get(id),
          o = currentLevel.openings.find((o) => o.id === id);
        if (mesh && o) {
          const center = mesh.position.clone().add(new THREE.Vector3(0, o.height / 2000, 0)),
            a = center.clone().project(camera),
            b = center
              .clone()
              .add(new THREE.Vector3(0, 1, 0))
              .project(camera),
            rect = canvas.getBoundingClientRect();
          const dx = ((b.x - a.x) * rect.width) / 2,
            dy = (-(b.y - a.y) * rect.height) / 2,
            den = dx * dx + dy * dy;
          if (den > 16) {
            pointers.add(e.pointerId);
            tap = null;
            openingDrag = {
              pid: e.pointerId,
              id,
              start: o.sill,
              next: o.sill,
              x: e.clientX,
              y: e.clientY,
              dx,
              dy,
              den,
              moved: false,
            };
            return;
          }
        }
      }
      pointers.add(e.pointerId);
      if (pointers.size === 1 && e.button === 0 && !e.shiftKey)
        tap = { id: e.pointerId, x: e.clientX, y: e.clientY, additive: e.ctrlKey || e.metaKey };
      else tap = null;
    },
    true,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (walking) {
        if (walkPointer?.id === e.pointerId) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (walkTap && Math.hypot(e.clientX - walkTap.x, e.clientY - walkTap.y) > 8)
            walkTap = null;
          walking.yaw += (e.clientX - walkPointer.x) * 0.004;
          walking.pitch = THREE.MathUtils.clamp(
            walking.pitch + (e.clientY - walkPointer.y) * 0.003,
            -1.15,
            1.15,
          );
          walkPointer.x = e.clientX;
          walkPointer.y = e.clientY;
          pointWalkCamera();
        }
        return;
      }
      const fd = furnitureDrag,
        level = currentLevel;
      if (fd && fd.pid === e.pointerId && level && last) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!fd.moved) {
          if (Math.hypot(e.clientX - fd.startX, e.clientY - fd.startY) <= 5) return;
          fd.moved = true;
          if (!/^furniture-[xy]$/.test(deck?.dataset.deckProperty ?? ''))
            onHandleProperty?.('furniture-x');
          setScrub('furniture-move');
        }
        newObjectId = null;
        const rect = canvas.getBoundingClientRect();
        camera.updateMatrixWorld();
        ray.setFromCamera(
          new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            (-(e.clientY - rect.top) / rect.height) * 2 + 1,
          ),
          camera,
        );
        const point = ray.ray.intersectPlane(fd.plane, new THREE.Vector3());
        if (point) {
          const x = fd.original.x + (point.x - fd.point.x) * 1000,
            y = fd.original.y + (point.z - fd.point.z) * 1000;
          const magnet = !!getMagnets?.() && !e.shiftKey,
            result = precisionMove(level, fd.original, x, y, {
              step: getMoveStep?.() ?? 10,
              magnet,
              exclude: fd.originals.map((o) => o.id),
            });
          const modular =
            fd.originals.length === 1
              ? modularSnap(level, fd.original, { x, y }, { magnet })
              : null;
          fd.next =
            modular?.patch ??
            (fd.originals.length === 1
              ? surfaceMount(level, fd.original, result.patch, { magnet })
              : result.patch);
          alignmentGuides = result.guides;
          const magnetKey =
            modular?.host ??
            (magnet && Math.hypot(result.patch.x - x, result.patch.y - y) > 12 ? 'snap' : '');
          if (magnetKey !== fd.magnetKey) {
            if (magnetKey && e.pointerType === 'touch')
              try {
                navigator.vibrate?.(9);
              } catch {}
            fd.magnetKey = magnetKey;
          }
          const dx = fd.next.x - fd.original.x,
            dy = fd.next.y - fd.original.y,
            previews = fd.originals.map((o) => ({
              ...o,
              x: o.x + dx,
              y: o.y + dy,
              ...(fd.originals.length === 1 ? fd.next : {}),
            }));
          for (const preview of previews) furniture.preview(preview, last.origin);
          if (previews.length === 1) onFurniturePreview?.(fd.id, previews[0]);
          dirtyShadows();
          const hits = [
            ...new Set(
              previews.flatMap((o) =>
                collisions(
                  {
                    ...level,
                    furniture: level.furniture.filter(
                      (f) => !fd.originals.some((p) => p.id === f.id),
                    ),
                  },
                  o,
                ),
              ),
            ),
          ];
          status?.(
            hits.length
              ? 'Possible overlap: ' + hits.join(', ')
              : 'Moving furniture · release to save',
          );
          render();
        }
        return;
      }
      const d = openingDrag;
      if (d && d.pid === e.pointerId && currentLevel) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const x = e.clientX - d.x,
          y = e.clientY - d.y;
        if (Math.hypot(x, y) > 5) d.moved = true;
        if (!d.moved) return;
        const opening = currentLevel.openings.find((o) => o.id === d.id);
        if (!opening) return;
        const next = openingElevation(
          currentLevel,
          d.id,
          moveOpening(currentLevel, opening, d.start + (1000 * (x * d.dx + y * d.dy)) / d.den, {
            step: getMoveStep?.() ?? 10,
            magnet: !!getMagnets?.() && !e.shiftKey,
            vertical: true,
          }),
        );
        if (next) {
          d.next = next.sill;
          const mesh = proxies.get(d.id);
          if (!mesh) return;
          mesh.position.y = d.next / 1000;
          if (specialOutline) specialOutline.position.y = d.next / 1000;
          mesh.material.opacity = 0.45;
          mesh.material.depthTest = false;
          render();
        }
        return;
      }
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap = null;
    },
    true,
  );
  canvas.addEventListener(
    'pointercancel',
    (e) => {
      if (walkPointer?.id === e.pointerId) walkPointer = null;
      pointers.delete(e.pointerId);
      tap = null;
      if (openingDrag?.pid === e.pointerId) stopDrag(true);
      if (furnitureDrag?.pid === e.pointerId) stopFurniture(true);
    },
    true,
  );
  canvas.addEventListener('lostpointercapture', (e) => {
    if (walkPointer?.id === e.pointerId) walkPointer = null;
    if (openingDrag?.pid === e.pointerId) stopDrag(true);
    if (furnitureDrag?.pid === e.pointerId) stopFurniture(true);
  });
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (walking) {
        if (walkPointer?.id === e.pointerId && walkTap) walkTo(e);
        walkPointer = null;
        walkTap = null;
        return;
      }
      if (furnitureDrag?.pid === e.pointerId) {
        pointers.delete(e.pointerId);
        stopFurniture();
        return;
      }
      if (openingDrag?.pid === e.pointerId) {
        pointers.delete(e.pointerId);
        stopDrag();
        return;
      }
      pointers.delete(e.pointerId);
      if (!active || !tap || tap.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8;
      const additive = tap.additive;
      tap = null;
      if (moved) return;
      const hit = hitAt(e),
        data = hit?.object.userData;
      if (!data || data.kind === 'occluder') {
        onPick?.(null);
        return;
      }
      const kind: unknown = data.kind,
        id: unknown = data.id;
      if (
        typeof id !== 'string' ||
        (kind !== 'wall' &&
          kind !== 'column' &&
          kind !== 'floor' &&
          kind !== 'furniture' &&
          kind !== 'door' &&
          kind !== 'window' &&
          kind !== 'cutout')
      ) {
        onPick?.(null);
        return;
      }
      onPick?.({
        kind,
        id,
        additive,
        side: kind === 'wall' ? ((hit?.face?.normal.z ?? 0) < 0 ? 'right' : 'left') : undefined,
      });
    },
    true,
  );
  function zoom(factor: number) {
    if (walking) return;
    cancelFocus();
    resting = null;
    const offset = camera.position.clone().sub(controls.target);
    const d = THREE.MathUtils.clamp(
      offset.length() * factor,
      controls.minDistance,
      controls.maxDistance,
    );
    camera.position.copy(controls.target).add(offset.setLength(d));
    controls.update();
    render();
  }
  function key(e: KeyboardEvent) {
    if (!active || walking) return;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoom(0.82);
    } else if (e.key === '-') {
      e.preventDefault();
      zoom(1.22);
    } else if (e.key === 'Home') {
      e.preventDefault();
      reset();
    }
  }
  renderer.domElement.addEventListener('keydown', key);
  function pointWalkCamera() {
    if (!walking || !last) return;
    const { position: p, yaw, pitch } = walking;
    camera.position.set(
      (p.x - last.origin.x) / 1000,
      EYE_HEIGHT / 1000,
      (p.y - last.origin.z) / 1000,
    );
    camera.lookAt(
      camera.position
        .clone()
        .add(
          new THREE.Vector3(
            Math.sin(yaw) * Math.cos(pitch),
            -Math.sin(pitch),
            -Math.cos(yaw) * Math.cos(pitch),
          ),
        ),
    );
    host.dataset.walkPosition = JSON.stringify(p);
    render();
  }
  const spot = new THREE.Mesh(
    new THREE.RingGeometry(0.13, 0.17, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  spot.rotation.x = -Math.PI / 2;
  spot.visible = false;
  scene.add(spot);
  let route: Point[] = [];
  function endRoute() {
    route = [];
    host.dataset.route = 'false';
    spot.visible = false;
  }
  /** Tap a place to walk there. Walls and furniture count as "over there". */
  function walkTo(e: PointerEvent) {
    if (!walking || !last) return;
    const rect = canvas.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      camera,
    );
    const hit = ray.intersectObjects(
      [...pickables.filter((m) => m.visible && !m.userData.proxy), ...furniture.pickables()],
      false,
    )[0];
    if (!hit) return;
    const target = {
      x: hit.point.x * 1000 + last.origin.x,
      y: hit.point.z * 1000 + last.origin.z,
    };
    const path = walkPath(walking.world, walking.position, target);
    if (!path.length) return;
    const end = path[path.length - 1];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      walking.position = end;
      pointWalkCamera();
      return;
    }
    route = path;
    host.dataset.route = 'true';
    spot.position.set((end.x - last.origin.x) / 1000, 0.02, (end.y - last.origin.z) / 1000);
    spot.visible = true;
    if (!walkFrame) {
      walkClock = 0;
      walkFrame = requestAnimationFrame(walkTick);
    }
    render();
  }
  function followRoute(now: number) {
    if (!walking) return;
    let left = 2.1 * Math.min(100, walkClock ? now - walkClock : 16);
    walkClock = now;
    while (route.length && left > 0) {
      const next = route[0],
        dx = next.x - walking.position.x,
        dy = next.y - walking.position.y,
        d = Math.hypot(dx, dy);
      if (d <= left) {
        walking.position = { ...next };
        route.shift();
        left -= d;
      } else {
        walking.position = {
          x: walking.position.x + (dx / d) * left,
          y: walking.position.y + (dy / d) * left,
        };
        left = 0;
      }
    }
    if (!route.length) endRoute();
    pointWalkCamera();
    if (route.length) walkFrame = requestAnimationFrame(walkTick);
  }
  function walkTick(now: number) {
    walkFrame = 0;
    if (walking && !walkKeys.size && route.length) {
      followRoute(now);
      return;
    }
    if (!walking || !walkKeys.size) return;
    const forward = Number(walkKeys.has('forward')) - Number(walkKeys.has('back')),
      strafe = Number(walkKeys.has('right')) - Number(walkKeys.has('left'));
    const delta = walkDelta(
      walking.yaw,
      forward,
      strafe,
      walkClock ? (now - walkClock) / 1000 : 0.016,
    );
    walkClock = now;
    walking.position = walkMove(walking.world, walking.position, delta.x, delta.y);
    pointWalkCamera();
    walkFrame = requestAnimationFrame(walkTick);
  }
  function walkInput(direction: Direction, down: boolean) {
    if (!walking) return;
    // The keys always win over a tapped route.
    endRoute();
    if (down) walkKeys.add(direction);
    else walkKeys.delete(direction);
    if (walkKeys.size && !walkFrame) {
      walkClock = 0;
      walkFrame = requestAnimationFrame(walkTick);
    } else if (!walkKeys.size && walkFrame) {
      cancelAnimationFrame(walkFrame);
      walkFrame = 0;
    }
  }
  const keyDirection: Record<string, Direction> = {
    w: 'forward',
    arrowup: 'forward',
    s: 'back',
    arrowdown: 'back',
    a: 'left',
    arrowleft: 'left',
    d: 'right',
    arrowright: 'right',
  };
  function walkKeyboard(e: KeyboardEvent, down: boolean) {
    if (!walking) return false;
    const k = e.key.toLowerCase();
    if (k === 'escape' && down) {
      stopWalk();
      return true;
    }
    if (!keyDirection[k]) return false;
    walkInput(keyDirection[k], down);
    return true;
  }
  function startWalk() {
    if (walking) return true;
    cancelFocus();
    if (!last || !currentLevel?.walls.length) return false;
    const world = walkWorld(currentLevel),
      position = walkSpawn(world, placementAnchor());
    if (!position) return false;
    const target = controls.target.clone(),
      saved = { position: camera.position.clone(), target, fov: camera.fov };
    stopHandle(true);
    stopFurniture(true);
    stopDrag(true);
    pointers.clear();
    tap = null;
    walking = { world, position, yaw: 0, pitch: 0, saved };
    controls.enabled = false;
    camera.fov = 65;
    camera.updateProjectionMatrix();
    highlight(null);
    modelGroup.traverse((o) => {
      if (isGridHelper(o)) o.visible = false;
    });
    host.dataset.walking = 'true';
    setIndoors(true);
    const room = world.rooms.find((r) => insideRoom(position, r.points)),
      view = room && bestView(world, room);
    if (view) Object.assign(walking, { position: view.p, yaw: view.yaw, pitch: 0.1 });
    pointWalkCamera();
    onWalkChange?.(true);
    return true;
  }
  function stopWalk() {
    if (!walking) return;
    const { saved } = walking;
    walking = null;
    endRoute();
    walkKeys.clear();
    walkPointer = null;
    if (walkFrame) cancelAnimationFrame(walkFrame);
    walkFrame = 0;
    camera.position.copy(saved.position);
    controls.target.copy(saved.target);
    camera.fov = saved.fov;
    camera.updateProjectionMatrix();
    controls.enabled = active;
    controls.update();
    modelGroup.traverse((o) => {
      if (isGridHelper(o)) o.visible = referenceGrid && !roomFocus;
    });
    host.dataset.walking = 'false';
    setIndoors(false);
    delete host.dataset.walkPosition;
    onWalkChange?.(false);
    render();
  }
  /** Stand where the room opens up, looking across it, not nose to a wall. */
  function bestView(world: WalkWorld, room: WalkWorld['rooms'][number]) {
    const xs = room.points.map((p) => p.x),
      ys = room.points.map((p) => p.y),
      box = { x: Math.min(...xs), y: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) },
      centre = { x: (box.x + box.r) / 2, y: (box.y + box.b) / 2 };
    const windows = (currentLevel?.openings ?? []).flatMap((o) => {
      const w = o.kind === 'window' && currentLevel?.walls.find((w) => w.id === o.wallId);
      if (!w) return [];
      const p = at(w, o.offset);
      return p.x > box.x - 300 && p.x < box.r + 300 && p.y > box.y - 300 && p.y < box.b + 300
        ? [p]
        : [];
    });
    let best: { p: Point; yaw: number; score: number } | null = null;
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        const p = {
          x: box.x + 300 + ((box.r - box.x - 600) * i) / 12,
          y: box.y + 300 + ((box.b - box.y - 600) * j) / 12,
        };
        if (!insideRoom(p, room.points) || !walkClear(world, p, 260)) continue;
        const dx = centre.x - p.x,
          dy = centre.y - p.y,
          reach = Math.hypot(dx, dy);
        if (reach < 200) continue;
        // Prefer a long view with the windows ahead and a clear line to the middle.
        let score = reach / 1000;
        for (const w of windows)
          score +=
            (0.5 * ((w.x - p.x) * dx + (w.y - p.y) * dy)) /
            (reach * Math.hypot(w.x - p.x, w.y - p.y) || 1);
        for (let k = 1; k <= 4; k++)
          if (!walkClear(world, { x: p.x + (dx * k) / 8, y: p.y + (dy * k) / 8 }, 60))
            score -= 0.35;
        if (!best || score > best.score) best = { p, yaw: Math.atan2(dx, -dy), score };
      }
    return best;
  }
  function goWalkRoom(id: string) {
    if (!walking) return false;
    const room = walking.world.rooms.find((r) => r.id === id);
    if (!room) return false;
    endRoute();
    const center = {
      x: room.points.reduce((n, p) => n + p.x, 0) / room.points.length,
      y: room.points.reduce((n, p) => n + p.y, 0) / room.points.length,
    };
    const view = bestView(walking.world, room);
    if (view) {
      Object.assign(walking, { position: view.p, yaw: view.yaw, pitch: 0.1 });
      pointWalkCamera();
      return true;
    }
    const p = walkSpawn({ ...walking.world, rooms: [room] }, center);
    if (!p) return false;
    walking.position = p;
    walking.yaw =
      Math.hypot(center.x - p.x, center.y - p.y) > 60
        ? Math.atan2(center.x - p.x, -(center.y - p.y))
        : 0;
    walking.pitch = 0;
    pointWalkCamera();
    return true;
  }
  /** The current view as a sharp PNG, without any of the app's controls. */
  async function capture(longest = 2560) {
    if (!active || !lastWidth || !lastHeight) return null;
    clearTimeout(settle);
    const previous = quality.pixelRatio,
      limit = Math.min(longest, renderer.capabilities.maxTextureSize),
      ratio = Math.max(previous, limit / Math.max(lastWidth, lastHeight)),
      marker = spot.visible;
    spot.visible = false;
    renderer.setPixelRatio(ratio);
    composer?.setPixelRatio(ratio);
    try {
      bounced?.patch(scene);
      if (composer) composer.render();
      else renderer.render(scene, camera);
      // Copy in the same task: the drawing buffer is not kept afterwards.
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d')?.drawImage(canvas, 0, 0);
      return await new Promise<Blob | null>((done) => copy.toBlob(done, 'image/png'));
    } finally {
      spot.visible = marker;
      setDensity(1);
      render();
    }
  }
  function setPresentation(value: boolean) {
    presentation = !!value;
    tap = null;
    pointers.clear();
    if (presentation) highlight(null);
    render();
  }
  function stopWalkingInput() {
    walkKeys.clear();
    if (walkFrame) cancelAnimationFrame(walkFrame);
    walkFrame = 0;
  }
  function show() {
    active = true;
    controls.enabled = true;
    resize();
    render();
  }
  function hide() {
    cancelFocus();
    stopWalk();
    setPresentation(false);
    stopHandle(true);
    stopFurniture(true);
    stopDrag(true);
    active = false;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    controls.enabled = false;
    pointers.clear();
    tap = null;
  }
  function dispose() {
    disposed = true;
    clearTimeout(settle);
    hostEvents.abort();
    cancelAnimationFrame(spinFrame);
    disposeEffects();
    hide();
    bounced?.dispose();
    spot.geometry.dispose();
    spot.material.dispose();
    outside?.material.map?.dispose();
    outside?.material.dispose();
    outside?.geometry.dispose();
    ro.disconnect();
    controls.dispose();
    furniture.dispose();
    assets.dispose();
    details.dispose();
    environmentTarget?.dispose();
    contactShadows.dispose();
    renderer.domElement.removeEventListener('keydown', key);
    clear();
    scene.remove(outline);
    selectionEdges.dispose();
    selectMat.dispose();
    Object.values(materials).forEach((m) => m.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    host.replaceChildren();
  }
  return {
    model,
    reset,
    zoom,
    show,
    hide,
    dispose,
    highlight,
    setCutaway,
    setReferenceGrid,
    setAppearance,
    setTransformMode,
    focusSelection,
    setInspectorFocus,
    placementAnchor,
    setRoomFocus,
    setGuides,
    startWalk,
    stopWalk,
    walkInput,
    walkKeyboard,
    stopWalkingInput,
    setLighting,
    setSun,
    capture,
    goWalkRoom,
    setPresentation,
  };
}
