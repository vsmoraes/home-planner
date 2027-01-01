import { installRadialActions } from './ui/radial-actions.mjs';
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
type HandleDef =
  | { kind: 'resize'; a: number; b: number; label: string; glyph?: string }
  | { kind: 'move'; label: string; glyph?: string }
  | { kind: 'height'; label: string; glyph?: string }
  | { kind: 'rotate'; label: string; glyph?: string }
  | { kind: 'elevation'; label: string; glyph?: string };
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
import { walkWorld, walkSpawn, walkMove, walkDelta, EYE_HEIGHT } from './domain/walkthrough.mjs';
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
  createAssetLibrary,
  createDetailLibrary,
} from './rendering/realistic-assets.mjs';
import { REALISTIC_ASSETS } from './rendering/asset-manifest.mjs';
import { createContactShadows } from './rendering/contact-shadows.mjs';
import {
  resizeObject,
  rotateObject,
  verticalObject,
  objectFocusDistance,
} from './rendering/object-transform.mjs';
import { canElevate, furniturePatch } from './domain/furniture.mjs';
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
  const quality = qualityProfile({
    preference,
    coarse: matchMedia('(pointer:coarse)').matches,
    memory:
      'deviceMemory' in navigator && typeof navigator.deviceMemory === 'number'
        ? navigator.deviceMemory
        : 8,
    cores: navigator.hardwareConcurrency ?? 8,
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
  let contactShadowsEnabled = true;
  let referenceGrid = false;
  try {
    referenceGrid = localStorage.getItem('home-planner.reference-grid.v1') === 'true';
  } catch {}
  const selectMat = new THREE.LineBasicMaterial({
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
    lighting = 'day',
    lightFixtures: { position: Three.Vector3 }[] = [],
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
  function shadowBounds() {
    sun.position
      .set(0.3, 1, 0.22)
      .normalize()
      .multiplyScalar(extent * 1.5);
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
    dirtyShadows();
  }
  function updateRoomLights() {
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
    render();
  }

  const materials = {
    wall: new THREE.MeshStandardMaterial({ color: 0xe9e6db, roughness: 0.92 }),
    wallCap: new THREE.MeshStandardMaterial({ color: 0x37363a, roughness: 0.88 }),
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
        composer = new EffectComposer(renderer);
        composer.setPixelRatio(1);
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
      updateCutaway();
      updateRoomLights();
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
  controls.addEventListener('start', cancelFocus);
  function moveFocus(target: Three.Vector3, offset: Three.Vector3, animate: boolean) {
    cancelFocus();
    const destination = target.clone().add(offset);
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      controls.target.copy(target);
      camera.position.copy(destination);
      controls.update();
      render();
      return;
    }
    const startTarget = controls.target.clone(),
      startPosition = camera.position.clone();
    const start = performance.now();
    const tick = (now: number) => {
      focusFrame = 0;
      if (!active || walking) return;
      const progress = Math.min(1, (now - start) / 220);
      const eased = 1 - Math.pow(1 - progress, 3);
      controls.target.lerpVectors(startTarget, target, eased);
      camera.position.lerpVectors(startPosition, destination, eased);
      controls.update();
      render();
      if (progress < 1) focusFrame = requestAnimationFrame(tick);
    };
    focusFrame = requestAnimationFrame(tick);
  }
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
    render();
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
      // Broad, soft studio grounding, independent of GPU shadow resolution.
      // This is a generated gradient, not a baked image of the project.
      const shadowCanvas = document.createElement('canvas');
      shadowCanvas.width = shadowCanvas.height = 256;
      const ctx = shadowCanvas.getContext('2d');
      if (ctx) {
        ctx.filter = 'blur(15px)';
        ctx.fillStyle = 'rgba(24,22,20,0.28)';
        ctx.fillRect(36, 36, 184, 184);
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
            !['pendant', 'ceiling-light'].includes(o.product) ||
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
    furniture.setOutlineColor(p.selectionEdge);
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
    lightFixtures = level.furniture
      .filter((o) => ['pendant', 'ceiling-light', 'floor-lamp', 'table-lamp'].includes(o.product))
      .map((o) => ({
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
    furniture.highlight(sel?.kind === 'furniture' ? sel.ids || [sel.id] : null);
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
  overlay.setAttribute('aria-label', 'Object transform handles');
  host.append(overlay);
  const radial = installRadialActions(host, overlay);
  const defs: HandleDef[] = [
    { kind: 'move', label: 'Move selected object', glyph: '✥' },
    { kind: 'resize', a: 1, b: 1, label: 'Resize width and depth' },
    { kind: 'resize', a: -1, b: 1, label: 'Resize opposite corner' },
    { kind: 'resize', a: 1, b: 0, label: 'Resize width' },
    { kind: 'resize', a: 0, b: 1, label: 'Resize depth' },
    { kind: 'height', label: 'Resize height', glyph: '↕' },
    { kind: 'rotate', label: 'Rotate selected object', glyph: '↻' },
    { kind: 'elevation', label: 'Change object elevation', glyph: '↕' },
  ];
  const handles = defs.map((d) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'object-handle handle-' + d.kind;
    el.setAttribute('aria-label', d.label);
    el.title = d.label;
    el.textContent = d.glyph || '';
    el.hidden = true;
    overlay.append(el);
    return { ...d, el };
  });
  let newObjectId: string | null = null;
  const placementMarker = document.createElement('div');
  placementMarker.className = 'placement-marker';
  placementMarker.textContent = 'New object';
  placementMarker.hidden = true;
  placementMarker.setAttribute('aria-hidden', 'true');
  overlay.append(placementMarker);
  const clearanceOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  clearanceOverlay.classList.add('clearance-overlay');
  clearanceOverlay.setAttribute('aria-hidden', 'true');
  overlay.prepend(clearanceOverlay);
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
    radial.update(
      value ? JSON.parse(value) : null,
      selection ? selection.kind + ':' + selection.id : '',
    );
  }
  function drawGuides(o: Furniture | null | undefined) {
    if (
      !guidesEnabled ||
      !o ||
      !last ||
      !currentLevel ||
      selectedItems().length > 1 ||
      transformMode !== 'move' ||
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
        markup +=
          '<text x="' +
          p.x +
          '" y="' +
          p.y +
          '">' +
          formatDistance(g.distance ?? 0, getUnit?.() || 'metric') +
          '</text>';
      }
    }
    if (clearanceOverlay.innerHTML !== markup) clearanceOverlay.innerHTML = markup;
  }
  function updateHandles() {
    const compact = document.getElementById('app')?.classList.contains('three-adaptive') ?? false;
    const property = document.getElementById('design-inspector')?.dataset.deckProperty ?? '';
    const direct =
      compact && document.getElementById('design-inspector')?.hasAttribute('data-direct-mode');
    const finish = compact && !direct && /^(group:|wall-side|finish-room)/.test(property);
    if (
      walking ||
      presentation ||
      document.getElementById('app')?.classList.contains('three-focused')
    ) {
      clearanceOverlay.replaceChildren();
      placementMarker.hidden = true;
      readout.hidden = true;
      for (const h of handles) h.el.hidden = true;
      return;
    }
    const o =
      handleDrag?.preview ??
      (furnitureDrag?.moved
        ? { ...furnitureDrag.original, ...furnitureDrag.next }
        : selectedObject());
    drawGuides(o);
    placementMarker.hidden = true;
    if (!direct && o && last && active && o.id === newObjectId && transformMode === 'move') {
      camera.updateMatrixWorld();
      const q = screenPoint(worldPoint(o, 0, 0, o.elevation + o.height));
      if (q.visible && q.x > 0 && q.x < host.clientWidth && q.y > 0 && q.y < host.clientHeight) {
        placementMarker.hidden = false;
        placementMarker.style.left = Math.max(54, Math.min(host.clientWidth - 54, q.x)) + 'px';
        placementMarker.style.top = Math.max(34, q.y - 10) + 'px';
      }
    }
    if (
      !o ||
      !last ||
      !active ||
      (!compact && transformMode === 'move') ||
      finish ||
      o.locked ||
      selectedItems().length > 1
    ) {
      for (const h of handles) h.el.hidden = true;
      readout.hidden = true;
      return;
    }
    camera.updateMatrixWorld();
    const occupied: ScreenPoint[] = [];
    for (const h of handles) {
      const show =
        (direct &&
          (h.kind === 'move' ||
            h.kind === 'rotate' ||
            (h.kind === 'resize' && h.a === 1 && h.b === 0))) ||
        (compact && transformMode === 'move' && h.kind === 'move') ||
        (transformMode === 'resize' &&
          (compact
            ? property === 'furniture-height'
              ? h.kind === 'height'
              : h.kind === 'resize' &&
                (property === 'furniture-depth' ? h.a === 0 && h.b === 1 : h.a === 1 && h.b === 0)
            : ['resize', 'height', 'rotate'].includes(h.kind))) ||
        (transformMode === 'rotate' && h.kind === 'rotate') ||
        (transformMode === 'elevation' && h.kind === 'elevation' && canElevate(o));
      let p;
      if (h.kind === 'resize')
        p = worldPoint(o, (h.a * o.width) / 2, (h.b * o.depth) / 2, o.elevation);
      else if (h.kind === 'rotate')
        p = direct
          ? worldPoint(o, o.width / 2, -o.depth / 2, o.elevation + o.height)
          : worldPoint(o, o.width / 2 + Math.max(250, o.width * 0.25), 0, o.elevation);
      else if (h.kind === 'height') p = worldPoint(o, 0, 0, o.elevation + o.height);
      else if (h.kind === 'move')
        p = worldPoint(o, direct ? -o.width / 2 : 0, 0, o.elevation + o.height * 0.55);
      else p = worldPoint(o, o.width / 2, 0, o.elevation + o.height / 2);
      let q = screenPoint(p);
      const dragging = handleDrag?.handle === h;
      if (direct && h.kind === 'rotate' && !dragging) {
        const candidates = [
          q,
          screenPoint(worldPoint(o, -o.width / 2, -o.depth / 2, o.elevation + o.height)),
          screenPoint(worldPoint(o, o.width / 2, o.depth / 2, o.elevation + o.height)),
          screenPoint(worldPoint(o, 0, 0, o.elevation + o.height)),
        ];
        q =
          candidates.find(
            (candidate) =>
              candidate.visible &&
              candidate.x >= 22 &&
              candidate.y >= 22 &&
              candidate.x <= host.clientWidth - 22 &&
              candidate.y <= host.clientHeight - 22 &&
              !occupied.some((v) => Math.hypot(v.x - candidate.x, v.y - candidate.y) < 44),
          ) ?? q;
      }
      const visible =
        show &&
        (dragging ||
          (q.visible &&
            q.x > 20 &&
            q.y > 20 &&
            q.x < host.clientWidth - 20 &&
            q.y < host.clientHeight - 20 &&
            !occupied.some((v) => Math.hypot(v.x - q.x, v.y - q.y) < 40)));
      h.el.hidden = !visible;
      if (visible) {
        occupied.push(q);
        h.el.style.left = q.x + 'px';
        h.el.style.top = q.y + 'px';
      }
    }
    const q = screenPoint(worldPoint(o, 0, 0, o.elevation + o.height));
    readout.hidden = !q.visible || !!direct || (compact && (transformMode === 'move' || finish));
    readout.tabIndex = compact ? 0 : -1;
    readout.style.left = Math.max(70, Math.min(host.clientWidth - 70, q.x)) + 'px';
    readout.style.top = Math.max(compact ? 24 : 15, q.y - (compact ? 46 : 26)) + 'px';
    readout.dataset.field =
      transformMode === 'rotate'
        ? 'furniture-rotation'
        : transformMode === 'elevation'
          ? 'furniture-elevation'
          : /^furniture-(width|depth|height)$/.test(property)
            ? property
            : 'furniture-width';
    if (compact) {
      const key = readout.dataset.field.split('-')[1] as
        | 'width'
        | 'depth'
        | 'height'
        | 'rotation'
        | 'elevation';
      readout.textContent =
        key === 'rotation'
          ? Math.round(o.rotation) + '°'
          : formatDistance(o[key], getUnit?.() || 'metric');
      return;
    }
    readout.textContent =
      transformMode === 'rotate' || handleDrag?.handle.kind === 'rotate'
        ? Math.round(o.rotation) + '°'
        : transformMode === 'elevation'
          ? formatDistance(o.elevation, getUnit?.() || 'metric')
          : [o.width, o.depth, o.height]
              .map((v) => formatDistance(v, getUnit?.() || 'metric'))
              .join(' × ');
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
  function focusSelection({ frame = false, markNew = false } = {}) {
    if (!active || !last || !selection) return;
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
        {
          aspect: camera.aspect,
          fov: camera.fov,
          current: offset.length(),
          min: controls.minDistance,
          max: controls.maxDistance,
        },
      );
      offset.setLength(distance);
      moveFocus(target, offset, true);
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
      const distance = objectFocusDistance(framed, {
        aspect: camera.aspect,
        fov: camera.fov,
        current: offset.length(),
        min: controls.minDistance,
        max: controls.maxDistance,
      });
      // Preserve compass direction; prefer a slightly raised view of the item.
      const orbit = new THREE.Spherical().setFromVector3(offset);
      orbit.radius = distance;
      orbit.phi = Math.min(orbit.phi, Math.PI * 0.31);
      offset.setFromSpherical(orbit);
    }
    if (markNew) newObjectId = o.id;
    moveFocus(target, offset, true);
    return true;
  }
  let studioCamera: { target: Three.Vector3; position: Three.Vector3 } | null = null;
  function setInspectorFocus(focused: boolean) {
    if (focused && !studioCamera && active && !walking) {
      studioCamera = { target: controls.target.clone(), position: camera.position.clone() };
      resize();
      focusSelection({ frame: true });
    } else if (!focused && studioCamera) {
      const saved = studioCamera;
      studioCamera = null;
      if (active && !walking) moveFocus(saved.target, saved.position.sub(saved.target), true);
    }
  }
  function setTransformMode(mode: TransformMode, lock = false) {
    if (transformMode !== mode && handleDrag) stopHandle(true);
    transformMode = ['move', 'resize', 'rotate', 'elevation'].includes(mode) ? mode : 'move';
    if (transformMode !== 'move') newObjectId = null;
    proportional = !!lock;
    render();
  }
  function startHandle(e: PointerEvent, h: Handle) {
    cancelFocus();
    if (!active || e.button !== 0 || handleDrag || pointers.size) return;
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
    if (Math.hypot(x, y) > 3) d.moved = true;
    if (!d.moved) return;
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
    dirtyShadows();
    const hits = collisions(currentLevel, next);
    status?.(
      hits.length ? 'Possible overlap: ' + hits.join(', ') : 'Editing object · release to save',
    );
    render();
  }
  for (const h of handles) {
    h.el.addEventListener('pointerdown', (e) => startHandle(e, h));
    h.el.addEventListener('pointermove', moveHandle);
    h.el.addEventListener('pointerup', (e) => {
      if (handleDrag?.pid === e.pointerId) stopHandle();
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
          a = h.a,
          b = h.b;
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
        transformMode === 'move' &&
        (!document.getElementById('app')?.classList.contains('three-adaptive') ||
          selectedItems().length > 1) &&
        (!document.getElementById('app')?.classList.contains('three-adaptive') ||
          !/^(group:|wall-side|finish-room)/.test(
            document.getElementById('design-inspector')?.dataset.deckProperty ?? '',
          )) &&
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
        (!document.getElementById('app')?.classList.contains('three-adaptive') ||
          document.getElementById('design-inspector')?.dataset.deckProperty === 'opening-sill') &&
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
        if (Math.hypot(e.clientX - fd.startX, e.clientY - fd.startY) > 5) fd.moved = true;
        if (!fd.moved) return;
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
        walkPointer = null;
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
  function walkTick(now: number) {
    walkFrame = 0;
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
    pointWalkCamera();
    onWalkChange?.(true);
    return true;
  }
  function stopWalk() {
    if (!walking) return;
    const { saved } = walking;
    walking = null;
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
    delete host.dataset.walkPosition;
    onWalkChange?.(false);
    render();
  }
  function goWalkRoom(id: string) {
    if (!walking) return false;
    const room = walking.world.rooms.find((r) => r.id === id);
    if (!room) return false;
    const center = {
      x: room.points.reduce((n, p) => n + p.x, 0) / room.points.length,
      y: room.points.reduce((n, p) => n + p.y, 0) / room.points.length,
    };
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
    hostEvents.abort();
    radial.dispose();
    disposeEffects();
    hide();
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
    goWalkRoom,
    setPresentation,
  };
}
