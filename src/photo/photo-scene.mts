import type * as Three from 'three';
import type { Level, WallFinish } from '../domain/domain-types';
import type { Box } from '../domain/geometry3d.mjs';
import type { Face } from '../rendering/render-detail.mjs';
import type { RenderQuality } from '../rendering/renderer-types';
import { isMesh, isStandardMaterial } from '../rendering/renderer-types';
export type PhotoMode = 'overview' | 'interior';
export type PhotoScene = Three.Scene & { environmentIntensity?: number };
import { sceneGeometry } from '../domain/geometry3d.mjs';
import { bounds } from '../domain/model.mjs';
import { exposedBoxFaces } from '../rendering/surfaces.mjs';
import {
  detectRooms,
  wallFinish,
  floorFinish,
  columnFinish,
  containsPoint,
} from '../domain/interior.mjs';
import { cutawayWalls, hiddenWalls } from '../rendering/cutaway.mjs';
import { skirtingFaces } from '../rendering/render-detail.mjs';
import { materialTexture } from '../rendering/textures.mjs';
import { createAssetLibrary, createDetailLibrary } from '../rendering/realistic-assets.mjs';
import { furnitureLayer } from '../rendering/furniture-view.mjs';
import { createContactShadows } from '../rendering/contact-shadows.mjs';
import { REALISTIC_ASSETS } from '../rendering/asset-manifest.mjs';
import { getProduct } from '../domain/furniture.mjs';
/** Independent photographic scene. Uses canonical exposed faces and exactly the same asset envelopes as the editor. */
export function createPhotoScene(
  T: typeof Three,
  renderer: Three.WebGLRenderer,
  level: Level,
  quality: RenderQuality & { shadow: number },
  onReady: () => void,
) {
  const scene = new T.Scene();
  scene.background = new T.Color(0xe4ded3);
  const data = sceneGeometry(level),
    { geometry, origin } = data,
    b = bounds(level),
    rooms = detectRooms(level),
    extent = Math.max(2, Math.hypot(b.width, b.height, data.height) / 1000);
  const group = new T.Group();
  scene.add(group);
  const mats = new Set<Three.MeshStandardMaterial>(),
    geos = new Set<Three.BufferGeometry>();
  let closed = false,
    env: Three.WebGLRenderTarget | null = null,
    hdrSource: Three.DataTexture | null = null;
  const assets = createAssetLibrary(T, { quality }),
    details = createDetailLibrary(T, { quality, onReady: () => !closed && onReady() });
  const furniture = furnitureLayer(T, scene, {
    assets,
    details,
    quality,
    onChange: () => !closed && onReady(),
  });
  const contact = createContactShadows(T, scene);
  const material = (opts: Three.MeshStandardMaterialParameters) => {
    const m = new T.MeshStandardMaterial(opts);
    mats.add(m);
    return m;
  };
  const plain = {
    wall: material({ color: 0xe9e6db, roughness: 0.88 }),
    column: material({ color: 0x7d9196 }),
    door: material({ color: 0xa7794c, roughness: 0.52 }),
    frame: material({ color: 0x514b43, roughness: 0.32, metalness: 0.4 }),
    glass: material({
      color: 0xd9e8e8,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      roughness: 0.1,
      metalness: 0.1,
    }),
    base: material({ color: 0xd6d0c0, roughness: 0.95 }),
    trim: material({ color: 0xf0ede5, roughness: 0.5 }),
  };
  function finish(f: WallFinish, wall = false, rx = 1, ry = 1) {
    const map = ['paint', 'satin'].includes(f.material) ? null : materialTexture(T, f, wall);
    if (map) map.repeat.set(rx, ry);
    const m = material({
      color: map ? '#ffffff' : f.color,
      map,
      roughness: f.material === 'satin' ? 0.32 : f.material === 'marble' ? 0.32 : 0.85,
      side: wall ? T.FrontSide : T.DoubleSide,
    });
    const key = (
      {
        plaster: 'plaster',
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
    if (key) details.apply(m, key, f.color, [rx, ry], true);
    return m;
  }
  function faceGeo(faces: Face[]) {
    const g = new T.BufferGeometry(),
      ps = [],
      ns = [],
      uv = [];
    for (const f of faces) {
      const start = ps.length / 3;
      for (let i = 1; i < f.vertices.length - 1; i++)
        for (const j of [0, i, i + 1]) {
          const v = f.vertices[j];
          ps.push(...v.position.map((x) => x / 1000));
          ns.push(...f.normal);
          uv.push(...v.uv);
        }
      g.addGroup(start, ps.length / 3 - start, f.materialIndex);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(ps, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(ns, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return g;
  }
  const ceilingMaterial = material({ color: 0xf5f2e9, roughness: 0.9, side: T.DoubleSide });
  const ceilings: Three.Mesh[] = [],
    wallMeshes: { mesh: Three.Mesh; host: string }[] = [],
    hosts = new Map(level.openings.map((o) => [o.id, o.wallId])),
    cutaway = cutawayWalls(level.walls, rooms, origin);
  function box(o: Omit<Box, 'id'> & { id?: string }, faces?: Face[]) {
    if (faces && !faces.length) return;
    const g = faces
      ? faceGeo(faces)
      : new T.BoxGeometry(o.width / 1000, o.height / 1000, o.depth / 1000);
    geos.add(g);
    let m: Three.Material | Three.Material[] =
      (plain as Record<string, Three.Material>)[o.kind] || plain.wall;
    if (o.kind === 'wall') {
      const w = level.walls.find((w) => w.id === o.id);
      // UVs in exposedBoxFaces are normalized per box; use clones with dimension-correct repeats.
      const pair = [
        finish(wallFinish(w ?? {}, 'left'), true, o.width / 1000, o.height / 1000),
        finish(wallFinish(w ?? {}, 'right'), true, o.width / 1000, o.height / 1000),
      ];
      m = [plain.wall, plain.wall, plain.wall, plain.wall, ...pair];
    } else if (o.kind === 'column')
      m = finish(
        columnFinish(level.columns.find((c) => c.id === o.id) ?? {}),
        true,
        o.width / 1000,
        o.height / 1000,
      );
    const mesh = new T.Mesh(g, m);
    mesh.userData.photoKind = o.kind;
    mesh.position.set((o.x - origin.x) / 1000, o.y / 1000, (o.z - origin.z) / 1000);
    mesh.rotation.y = o.rotation;
    mesh.castShadow = !['glass', 'base'].includes(o.kind);
    mesh.receiveShadow = true;
    group.add(mesh);
    const host = o.kind === 'wall' ? o.id : hosts.get(o.id ?? '');
    if (host) wallMeshes.push({ mesh, host });
    if (o.kind === 'wall' && faces) {
      const f = skirtingFaces(o, faces);
      if (f.length) {
        const g = faceGeo(f);
        geos.add(g);
        const trim = new T.Mesh(g, plain.trim);
        trim.castShadow = trim.receiveShadow = true;
        mesh.add(trim);
      }
    }
  }
  box({
    kind: 'base',
    x: b.x + b.width / 2,
    z: b.y + b.height / 2,
    y: -85,
    width: b.width + 350,
    height: 130,
    depth: b.height + 350,
    rotation: 0,
  });
  for (const r of rooms) {
    const f = floorFinish(level, r.id),
      shape = new T.Shape(
        (r.centrelinePoints || r.points).map(
          (p) => new T.Vector2((p.x - origin.x) / 1000, -(p.y - origin.z) / 1000),
        ),
      ),
      g = new T.ShapeGeometry(shape),
      p = g.attributes.position,
      uv = g.attributes.uv,
      rad = (f.rotation * Math.PI) / 180,
      scale = f.scale / 1000;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = -p.getY(i);
      uv.setXY(
        i,
        (x * Math.cos(rad) + y * Math.sin(rad)) / scale,
        (-x * Math.sin(rad) + y * Math.cos(rad)) / scale,
      );
    }
    geos.add(g);
    const m = new T.Mesh(g, finish(f));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.003;
    m.receiveShadow = true;
    group.add(m);
    const ceiling = new T.Mesh(g, ceilingMaterial);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.scale.y = -1;
    ceiling.position.y =
      Math.min(...r.walls.map((w) => level.walls.find((x) => x.id === w.wallId)?.height || 2700)) /
        1000 -
      0.002;
    ceiling.castShadow = ceiling.receiveShadow = true;
    ceiling.visible = false;
    group.add(ceiling);
    ceilings.push(ceiling);
  }
  const faces = exposedBoxFaces(geometry);
  geometry.forEach((o, i) => box(o, faces[i]));
  furniture.sync(level.furniture, origin);
  contact.sync(level, origin, b);
  const hemi = new T.HemisphereLight(0xfff8ee, 0x92816f, 1.05),
    sun = new T.DirectionalLight(0xfff2d5, 3),
    fill = new T.DirectionalLight(0xd7e6ff, 0.4);
  scene.add(hemi, sun, sun.target, fill);
  fill.position.set(-5, 5, -4);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.0002;
  const c = sun.shadow.camera,
    r = extent * 0.78;
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: extent * 4 });
  c.updateProjectionMatrix();
  const lamps = level.furniture.filter(
    (o) => getProduct(o.product)?.category === 'Lighting' && !['radiator'].includes(o.product),
  );
  const lights = Array.from(
    { length: quality.name === 'desktop' ? 6 : quality.name === 'mobile' ? 3 : 1 },
    () => new T.PointLight(0xffcf9a, 0, 7, 2),
  );
  lights.forEach((l) => scene.add(l));
  const baseDir = new T.Vector3(0.65, 1, 0.48);
  function lighting(value: string, camera: Three.PerspectiveCamera) {
    const evening = value === 'evening',
      night = value === 'night';
    baseDir.set(evening ? 1 : 0.65, night ? 0.6 : evening ? 0.45 : 1, 0.48);
    sun.color.set(night ? 0xa9c8ff : evening ? 0xffbc79 : 0xfff2d5);
    sun.intensity = night ? 0.08 : evening ? 1.7 : 3.0;
    hemi.color.set(night ? 0xa6b6d2 : evening ? 0xffe6ce : 0xfff8ee);
    hemi.intensity = night ? 0.12 : evening ? 0.25 : env?.texture?.isTexture ? 0.32 : 0.7;
    fill.intensity = night ? 0.04 : 0.15;
    if (scene.background instanceof T.Color)
      scene.background.set(night ? 0x303c4b : evening ? 0xe5ccae : 0xe0e7e8);
    scene.traverse((o) => {
      if (isMesh(o))
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          if (isStandardMaterial(m)) m.envMapIntensity = night ? 0.12 : evening ? 0.35 : 0.55;
    });
    const near = lamps
      .map((o) => {
        const p = new T.Vector3(
          (o.x - origin.x) / 1000,
          (o.elevation + o.height * 0.65) / 1000,
          (o.y - origin.z) / 1000,
        );
        return { p, d: p.distanceToSquared(camera.position) };
      })
      .sort((a, b) => a.d - b.d);
    lights.forEach((l, i) => {
      const entry = near[i];
      l.intensity = entry && (night || evening) ? (night ? 40 : 23) : 0;
      if (entry) l.position.copy(entry.p);
    });
  }
  function sample(dx = 0, dy = 0) {
    sun.position
      .copy(baseDir)
      .normalize()
      .add(new T.Vector3(dx * 0.035, 0, dy * 0.035))
      .normalize()
      .multiplyScalar(extent * 1.6);
    renderer.shadowMap.needsUpdate = true;
  }
  function visibility(camera: Three.PerspectiveCamera, mode: PhotoMode) {
    const direction = camera.position.clone();
    const hidden = hiddenWalls(cutaway, direction, { enabled: mode === 'overview' });
    for (const { mesh, host } of wallMeshes) mesh.visible = !hidden.has(host);
    for (const ceiling of ceilings) ceiling.visible = mode === 'interior';
  }
  // Local HDR only. Failure leaves a functional daylight setup.
  const hdrReady = (
    import('../vendor/loaders/RGBELoader.js') as Promise<
      Pick<typeof import('three/examples/jsm/loaders/RGBELoader.js'), 'RGBELoader'>
    >
  )
    .then(({ RGBELoader }) =>
      new RGBELoader().loadAsync(
        new URL('./assets/' + REALISTIC_ASSETS.environment, document.baseURI).href,
      ),
    )
    .then((hdr) => {
      if (closed) {
        hdr.dispose();
        return;
      }
      hdrSource = hdr;
      const pm = new T.PMREMGenerator(renderer);
      try {
        env = pm.fromEquirectangular(hdr);
        scene.environment = env.texture;
        onReady();
      } finally {
        pm.dispose();
      }
    })
    .catch(() => {});
  const modelsReady = Promise.all(level.furniture.map((o) => assets.request({ id: o.product })));
  // The ray scene is built from the same world transforms. It never uses the
  // preview's contact decals, shadow maps or ambient-only illumination.
  function traceScene(
    camera: Three.PerspectiveCamera,
    mode: PhotoMode,
    preset: string,
    roomId?: string,
  ) {
    const trace: PhotoScene = new T.Scene(),
      owned: Three.Material[] = [],
      room = rooms.find((r) => r.id === roomId);
    trace.background = new T.Color(
      preset === 'night' ? 0x394659 : preset === 'evening' ? 0xe6c6a5 : 0xb9cfe0,
    );
    trace.environment = hdrSource;
    trace.environmentIntensity = preset === 'night' ? 0.06 : preset === 'evening' ? 0.35 : 0.65;
    const glass = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.045,
      metalness: 0,
      transmission: 0.96,
      ior: 1.45,
      thickness: 0.012,
      side: T.DoubleSide,
    });
    owned.push(glass);
    visibility(camera, mode);
    contact.setVisible(false);
    scene.updateMatrixWorld(true);
    const roomBounds = room
      ? {
          left: Math.min(...room.points.map((p) => p.x)),
          right: Math.max(...room.points.map((p) => p.x)),
          top: Math.min(...room.points.map((p) => p.y)),
          bottom: Math.max(...room.points.map((p) => p.y)),
        }
      : null;
    const roomIds = room
      ? new Set(level.furniture.filter((o) => containsPoint(room.points, o)).map((o) => o.id))
      : null;
    // Low-end GPUs get a strictly scoped room render rather than silently
    // degrading all scene materials or risking their graphics context.
    const scoped = !!room && quality.name !== 'desktop';
    try {
      scene.traverseVisible((o) => {
        if (!isMesh(o)) return;
        if (scoped && o.userData.kind === 'furniture' && !roomIds?.has(o.userData.id)) return;
        if (scoped && roomBounds && o.userData.kind !== 'furniture') {
          const b = new T.Box3().setFromObject(o);
          if (
            b.max.x * 1000 + origin.x < roomBounds.left - 250 ||
            b.min.x * 1000 + origin.x > roomBounds.right + 250 ||
            b.max.z * 1000 + origin.z < roomBounds.top - 250 ||
            b.min.z * 1000 + origin.z > roomBounds.bottom + 250
          )
            return;
        }
        const material = o.userData.photoKind === 'glass' ? glass : o.material;
        const mesh = new T.Mesh(o.geometry, material);
        mesh.matrix.copy(o.matrixWorld);
        mesh.matrixAutoUpdate = false;
        trace.add(mesh);
      });
    } finally {
      contact.setVisible(true);
    }
    const day = preset === 'day',
      night = preset === 'night';
    if (mode === 'overview') {
      const area = new T.RectAreaLight(0xfff1df, 2.1, extent * 0.85, extent * 0.85);
      area.position.set(extent * 0.48, extent * 0.9, extent * 0.3);
      area.lookAt(0, 0, 0);
      trace.add(area);
    } else {
      for (const o of level.openings.filter((o) => o.kind === 'window')) {
        const w = level.walls.find((w) => w.id === o.wallId);
        if (!w) continue;
        if (room && !room.walls.some((r) => r.wallId === w.id) && quality.name !== 'desktop')
          continue;
        const dx = w.b.x - w.a.x,
          dz = w.b.y - w.a.y,
          len = Math.hypot(dx, dz);
        if (!len) continue;
        const x = w.a.x + (dx * o.offset) / len,
          z = w.a.y + (dz * o.offset) / len;
        if (
          roomBounds &&
          (x < roomBounds.left - 300 ||
            x > roomBounds.right + 300 ||
            z < roomBounds.top - 300 ||
            z > roomBounds.bottom + 300)
        )
          continue;
        const normal = new T.Vector3(-dz / len, 0, dx / len);
        if (room) {
          const side = room.walls.find((r) => r.wallId === w.id)?.side;
          if (side === 'right') normal.negate();
        } else if (
          normal.dot(
            new T.Vector3(
              camera.position.x - (x - origin.x) / 1000,
              0,
              camera.position.z - (z - origin.z) / 1000,
            ),
          ) < 0
        )
          normal.negate();
        const area = new T.RectAreaLight(
          night ? 0x9ebdff : day ? 0xfff0d7 : 0xffbd83,
          night ? 0.08 : day ? 6 : 3,
          Math.max(0.05, (o.width - 90) / 1000),
          Math.max(0.05, (o.height - 90) / 1000),
        );
        area.position
          .set((x - origin.x) / 1000, (o.sill + o.height / 2) / 1000, (z - origin.z) / 1000)
          .addScaledVector(normal, w.thickness / 2000 + 0.015);
        area.lookAt(area.position.clone().add(normal));
        trace.add(area);
      }
    }
    for (const o of lamps) {
      if (roomIds && !roomIds.has(o.id)) continue;
      if (!night && day) continue;
      const l = new T.PointLight(0xffd2a2, night ? 30 : 14, 0, 2);
      l.position.set(
        (o.x - origin.x) / 1000,
        (o.elevation + o.height * 0.7) / 1000,
        (o.y - origin.z) / 1000,
      );
      trace.add(l);
    }
    return {
      scene: trace,
      scoped,
      dispose() {
        owned.forEach((m) => m.dispose());
        trace.clear();
      },
    };
  }
  return {
    scene,
    rooms,
    origin,
    extent,
    data,
    lighting,
    sample,
    visibility,
    traceScene,
    assetCount: furniture.assetCount,
    ready: Promise.all([hdrReady, modelsReady, details.ready()]),
    dispose() {
      if (closed) return;
      closed = true;
      furniture.dispose();
      assets.dispose();
      details.dispose();
      contact.dispose();
      env?.dispose();
      hdrSource?.dispose();
      sun.shadow.map?.dispose();
      for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
      for (const g of geos) g.dispose();
      scene.clear();
    },
  };
}
