import type { Furniture, Level, Point } from './domain-types';
interface ModuleSnap {
  patch: Pick<Furniture, 'x' | 'y' | 'rotation' | 'elevation'>;
  host: string;
  distance: number;
}
import { CATALOG, getProduct, createFurniture, collisions } from './furniture.mjs';
const types: Record<string, string> = {
  'cabinet-base': 'base',
  'cabinet-base-400': 'base',
  'cabinet-base-800': 'base',
  sink: 'base',
  dishwasher: 'base',
  range: 'base',
  'cabinet-wall': 'upper',
  'cabinet-wall-400': 'upper',
  'cabinet-wall-800': 'upper',
  wardrobe: 'wardrobe',
  'wardrobe-narrow': 'wardrobe',
  'wardrobe-wide': 'wardrobe',
  counter: 'counter',
  bookcase: 'shelving',
  'cube-shelf': 'shelving',
  'laundry-cabinet': 'laundry',
  'utility-sink': 'laundry',
};
export const moduleFamily = (id: string) => types[id] || getProduct(id)?.layout?.family || null;
const isCorner = (o: Furniture) => !!getProduct(o.product)?.layout?.corner;
export const moduleProducts = (id: string) =>
  CATALOG.filter((p) => moduleFamily(id) && moduleFamily(p.id) === moduleFamily(id));
const axes = (o: Furniture) => {
  const r = (o.rotation * Math.PI) / 180;
  return { u: { x: Math.cos(r), y: Math.sin(r) }, v: { x: -Math.sin(r), y: Math.cos(r) } };
};
const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/** Match the exact side face and align backs, even for dissimilar module depths.
 * The left side of a corner module is its second arm, where the run turns; a
 * corner module added on the right turns the run the other way. */
export function adjacentModule(host: Furniture, o: Furniture, side: string) {
  if (side === 'left' && isCorner(host)) {
    const { u, v } = axes(host),
      x = (o.depth - host.width) / 2,
      y = (host.depth + o.width) / 2;
    return {
      ...o,
      x: host.x + u.x * x + v.x * y,
      y: host.y + u.y * x + v.y * y,
      rotation: (host.rotation + 270) % 360,
      elevation: host.elevation,
    };
  }
  if (side === 'right' && isCorner(o) && !isCorner(host)) {
    const rotation = (host.rotation + 90) % 360,
      { u, v } = axes({ ...o, rotation }),
      x = (host.depth - o.width) / 2,
      y = (o.depth + host.width) / 2;
    return {
      ...o,
      x: host.x - u.x * x - v.x * y,
      y: host.y - u.y * x - v.y * y,
      rotation,
      elevation: host.elevation,
    };
  }
  const { u, v } = axes(host),
    x = ((host.width + o.width) / 2) * (side === 'left' ? -1 : 1),
    y = (o.depth - host.depth) / 2;
  return {
    ...o,
    x: host.x + u.x * x + v.x * y,
    y: host.y + u.y * x + v.y * y,
    rotation: host.rotation,
    elevation: host.elevation,
  };
}
export function modularSnap(
  level: Level,
  o: Furniture,
  position: Point,
  {
    magnet = true,
    tolerance = 115,
    exclude = [],
  }: { magnet?: boolean; tolerance?: number; exclude?: string[] } = {},
) {
  if (!magnet || !moduleFamily(o.product)) return null;
  const skip = new Set([o.id, ...exclude]);
  let best: ModuleSnap | null = null;
  for (const host of level.furniture) {
    if (
      skip.has(host.id) ||
      moduleFamily(host.product) !== moduleFamily(o.product) ||
      Math.abs(host.elevation - o.elevation) > 100
    )
      continue;
    for (const side of ['left', 'right']) {
      const next = adjacentModule(host, o, side),
        distance = Math.hypot(next.x - position.x, next.y - position.y);
      if (
        distance > tolerance ||
        angleDiff(next.rotation, o.rotation) > 25 ||
        collisions(level, next).length
      )
        continue;
      if (!best || distance < best.distance)
        best = {
          patch: { x: next.x, y: next.y, rotation: next.rotation, elevation: next.elevation },
          host: host.id,
          distance,
        };
    }
  }
  return best;
}
export function extendModule(
  level: Level,
  host: Furniture,
  productId: string,
  side: string,
  id: string,
) {
  const p = getProduct(productId);
  if (
    !p ||
    host.locked ||
    moduleFamily(host.product) !== moduleFamily(productId) ||
    !moduleFamily(productId)
  )
    return null;
  const o = adjacentModule(host, createFurniture(p, 0, 0, id), side);
  if (host.material === p.material) {
    o.material = host.material;
    o.color = host.color;
  }
  return collisions(level, o).length ? null : o;
}
/** A single continuous worktop above a straight run of compatible base units.
 * Reject gaps, different heights, or a run that would obstruct other objects. */
export function countertopForRun(level: Level, items: Furniture[], id: string) {
  if (items.length < 2 || items.some((o) => o.locked || moduleFamily(o.product) !== 'base'))
    return null;
  // A corner module joins two runs. The run it is turned with gets its full
  // width; the other run only covers the arm that is left.
  const host = items.find((o) => !isCorner(o)) ?? items[0],
    { u, v } = axes(host),
    top = host.elevation + host.height;
  const projected = items
    .map((o) => {
      const x = (o.x - host.x) * u.x + (o.y - host.y) * u.y,
        y = (o.x - host.x) * v.x + (o.y - host.y) * v.y;
      const arm = getProduct(o.product)?.layout?.corner ?? 0,
        turned = arm > 0 && angleDiff(o.rotation, host.rotation + 90) < 0.1;
      const [w, d] = turned ? [o.depth, o.width] : [o.width, o.depth];
      return {
        o,
        turned,
        left: x - w / 2,
        right: x + w / 2 - (turned ? arm : 0),
        back: y - d / 2,
        front: y - d / 2 + (arm || d),
      };
    })
    .sort((a, b) => a.left - b.left);
  if (
    projected.some(
      (p, i) =>
        (!p.turned && angleDiff(p.o.rotation, host.rotation) > 0.1) ||
        Math.abs(p.o.elevation + p.o.height - top) > 1 ||
        Math.abs(p.back - projected[0].back) > 1 ||
        (i > 0 && Math.abs(projected[i - 1].right - p.left) > 1),
    )
  )
    return null;
  const left = projected[0].left,
    right = projected[projected.length - 1].right,
    back = projected[0].back,
    front = Math.max(...projected.map((f) => f.front)),
    x = (left + right) / 2,
    y = (back + front) / 2;
  const product = getProduct('counter');
  if (!product) return null;
  const o = {
    ...createFurniture(product, host.x + u.x * x + v.x * y, host.y + u.y * x + v.y * y, id),
    width: right - left,
    depth: front - back,
    rotation: host.rotation,
    elevation: top,
  };
  return o.width > 50000 || collisions(level, o).length ? null : o;
}
