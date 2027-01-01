import type * as Three from 'three';
import type { Level, Point } from '../domain/domain-types';
import { getProduct } from '../domain/furniture.mjs';
type Origin = { x: number; z: number };
type Bounds = Point & { width: number; height: number };
// A single CPU-baked contact-shadow texture, not a render pass or shadow map.
// It follows committed furniture geometry and never runs merely on camera movement.
export function contactShadowPlan(level: Level, origin: Origin, bounds: Bounds) {
  const margin = 250;
  const x = Math.min(
    bounds.x - margin,
    ...level.furniture.map((f) => f.x - Math.hypot(f.width, f.depth) / 2 - margin),
  );
  const y = Math.min(
    bounds.y - margin,
    ...level.furniture.map((f) => f.y - Math.hypot(f.width, f.depth) / 2 - margin),
  );
  const right = Math.max(
    bounds.x + bounds.width + margin,
    ...level.furniture.map((f) => f.x + Math.hypot(f.width, f.depth) / 2 + margin),
  );
  const bottom = Math.max(
    bounds.y + bounds.height + margin,
    ...level.furniture.map((f) => f.y + Math.hypot(f.width, f.depth) / 2 + margin),
  );
  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
    cx: (x + right) / 2 - origin.x,
    cy: (y + bottom) / 2 - origin.z,
    objects: level.furniture.filter(
      (f) =>
        f.elevation < 180 &&
        f.height > 80 &&
        f.product !== 'rug' &&
        !['curtain', 'art'].includes(getProduct(f.product)?.shape ?? '') &&
        getProduct(f.product)?.mount !== 'ceiling',
    ),
    walls: level.walls,
  };
}
export function createContactShadows(T: typeof Three, scene: Three.Scene) {
  let mesh: Three.Mesh<Three.PlaneGeometry, Three.MeshBasicMaterial> | null = null,
    texture: Three.CanvasTexture | null = null,
    signature = '';
  function clear() {
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture?.dispose();
    }
    mesh = null;
    texture = null;
    signature = '';
  }
  function sync(level: Level, origin: Origin, bounds: Bounds) {
    const key = JSON.stringify([
      bounds,
      origin,
      level.walls.map((w) => [w.a, w.b, w.thickness]),
      level.furniture.map((f) => [
        f.id,
        f.x,
        f.y,
        f.rotation,
        f.width,
        f.depth,
        f.height,
        f.elevation,
      ]),
    ]);
    if (key === signature) return;
    clear();
    signature = key;
    if (!level.walls.length && !level.furniture.length) return;
    const p = contactShadowPlan(level, origin, bounds),
      ratio = Math.min(1024 / p.width, 1024 / p.height, 0.18);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(p.width * ratio));
    c.height = Math.max(1, Math.ceil(p.height * ratio));
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(c.width / p.width, c.height / p.height);
    ctx.translate(-p.x, -p.y);
    // soft, low-opacity ambient contact at wall bases, not opaque painted stripes
    for (const w of p.walls) {
      ctx.lineCap = 'round';
      for (const [extra, a] of [
        [250, 0.035],
        [150, 0.055],
        [80, 0.075],
      ]) {
        ctx.strokeStyle = 'rgba(55,40,26,' + a + ')';
        ctx.lineWidth = w.thickness + extra;
        ctx.beginPath();
        ctx.moveTo(w.a.x, w.a.y);
        ctx.lineTo(w.b.x, w.b.y);
        ctx.stroke();
      }
    }
    for (const o of p.objects) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate((o.rotation * Math.PI) / 180);
      const blur = 100;
      ctx.scale(o.width / 2 + blur, o.depth / 2 + blur);
      const g = ctx.createRadialGradient(0, 0, 0.26, 0, 0, 1);
      g.addColorStop(0, 'rgba(48,34,22,.42)');
      g.addColorStop(0.58, 'rgba(48,34,22,.25)');
      g.addColorStop(1, 'rgba(48,34,22,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    mesh = new T.Mesh(new T.PlaneGeometry(p.width / 1000, p.height / 1000), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(p.cx / 1000, 0.007, p.cy / 1000);
    scene.add(mesh);
  }
  return {
    sync,
    clear,
    setVisible: (value: boolean) => {
      if (mesh) mesh.visible = !!value;
    },
    dispose: clear,
  };
}
