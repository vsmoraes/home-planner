import type {
  Point,
  Segment,
  Endpoint,
  Wall,
  WallGeometry,
  Column,
  RectObject,
  Furniture,
  Opening,
} from './domain-types';
interface PrecisionLevel {
  walls: Wall[];
  columns: Column[];
  furniture?: Furniture[];
  openings: Opening[];
}
interface MoveOptions {
  step?: number;
  magnet?: boolean;
  tolerance?: number;
}
type RectEntity = RectObject & { id: string; kind: string };
interface Solid {
  poly: Point[];
  elevation: number;
  height: number;
  wall?: boolean;
}
interface Candidate {
  v: Point;
  priority: number;
}
import { projection, wallPolygon, wallConflict, junctionIntervals } from './wall-junctions.mjs';
import { footprint } from './furniture.mjs';
const EPS = 0.001;
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y }),
  add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y }),
  mul = (a: Point, n: number) => ({ x: a.x * n, y: a.y * n });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y,
  norm = (a: Point) => Math.hypot(a.x, a.y);
const axis = (w: Segment) => mul(sub(w.b, w.a), 1 / norm(sub(w.b, w.a)));
export const moveStep = (unit: string) => (unit === 'imperial' ? 3.048 : 10);
export const quantize = (n: number, step: number) =>
  Number((Math.round(n / step) * step).toFixed(8));
export const precisionDelta = (d: Point, step: number) => ({
  x: quantize(d.x, step),
  y: quantize(d.y, step),
});
export const MAGNET_DISTANCE = 75;
const near = (a: Point, b: Point) => norm(sub(a, b)) <= EPS;
const otherWalls = (l: PrecisionLevel, w: WallGeometry) => l.walls.filter((v) => v.id !== w.id);
export function wallConnections(l: PrecisionLevel, w: WallGeometry) {
  const walls = otherWalls(l, w);
  const connected = (p: Point) =>
    walls.some((v) => projection(v, p).distance <= EPS) ||
    l.columns.some((c) => {
      const poly = footprint(c);
      return poly.some(
        (a, i) => projection({ a, b: poly[(i + 1) % poly.length] }, p).distance <= EPS,
      );
    });
  return {
    a: connected(w.a),
    b: connected(w.b),
    branches: walls
      .flatMap((v) => [v.a, v.b])
      .filter((p) => projection(w, p).distance <= EPS && !near(p, w.a) && !near(p, w.b)),
  };
}
export function resizeWallGeometry(l: PrecisionLevel, w: Wall, key: string, value: number) {
  const c = wallConnections(l, w),
    u = axis(w),
    L = norm(sub(w.b, w.a)),
    next = { ...w, a: { ...w.a }, b: { ...w.b } };
  if (key === 'length' || key === 'angle') {
    if (c.a && c.b)
      return Math.abs(value - (key === 'length' ? L : (Math.atan2(u.y, u.x) * 180) / Math.PI)) <=
        EPS
        ? next
        : null;
    const dir =
      key === 'angle'
        ? { x: Math.cos((value * Math.PI) / 180), y: Math.sin((value * Math.PI) / 180) }
        : u;
    const n = key === 'length' ? value : L;
    if (c.b) next.a = sub(next.b, mul(dir, n));
    else next.b = add(next.a, mul(dir, n));
  } else if (/^[ab][xy]$/.test(key)) {
    const endpoint: Endpoint = key[0] === 'a' ? 'a' : 'b',
      coordinate = key[1] === 'x' ? 'x' : 'y';
    if (c[endpoint] && Math.abs(w[endpoint][coordinate] - value) > EPS) return null;
    next[endpoint][coordinate] = value;
  } else if (key === 'height' || key === 'thickness') next[key] = value;
  else return null;
  if (c.branches.some((p) => projection(next, p).distance > EPS)) return null;
  return next;
}
export function moveWall(
  l: PrecisionLevel,
  w: Wall,
  delta: Point,
  {
    step = 10,
    magnet = true,
    tolerance = MAGNET_DISTANCE,
    handle = null,
  }: MoveOptions & { handle?: Endpoint | null } = {},
) {
  const d = precisionDelta(delta, step),
    base = { ...w, a: handle === 'b' ? w.a : add(w.a, d), b: handle === 'a' ? w.b : add(w.b, d) };
  if (!magnet) return base;
  const others = otherWalls(l, w),
    candidates: Candidate[] = [];
  const offer = (v: Point, priority = 1) => {
    if (norm(v) <= tolerance) candidates.push({ v, priority });
  };
  for (const v of others) {
    for (const k of handle ? [handle] : (['a', 'b'] as const)) {
      const p = base[k];
      for (const q of [v.a, v.b]) offer(sub(q, p), 0);
      offer(sub(projection(v, p).point, p));
    }
    if (!handle) for (const p of [v.a, v.b]) offer(sub(p, projection(base, p).point));
  }
  for (const c of l.columns) {
    const poly = footprint(c);
    for (const k of handle ? [handle] : (['a', 'b'] as const))
      for (let i = 0; i < poly.length; i++) {
        const p = base[k],
          h = projection({ a: poly[i], b: poly[(i + 1) % poly.length] }, p);
        offer(sub(h.point, p));
      }
  }
  candidates.sort((a, b) => a.priority - b.priority || norm(a.v) - norm(b.v));
  for (const { v } of candidates) {
    const next = {
      ...base,
      a: handle === 'b' ? base.a : add(base.a, v),
      b: handle === 'a' ? base.b : add(base.b, v),
    };
    if (!others.some((o) => wallConflict(next, o))) return next;
  }
  return base;
}
const range = (poly: Point[], u: Point) => {
  const a = poly.map((p) => dot(p, u));
  return [Math.min(...a), Math.max(...a)];
};
const axes = (poly: Point[]) =>
  poly
    .map((p, i) => {
      const d = sub(poly[(i + 1) % poly.length], p),
        n = norm(d);
      return n ? { x: -d.y / n, y: d.x / n } : null;
    })
    .filter((p): p is Point => p !== null);
const overlap = (a: number[], b: number[]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const solids = (l: PrecisionLevel, o: RectEntity): Solid[] =>
  [
    ...l.walls
      .filter((w) => w.id !== o.id)
      .map((w) => ({ poly: wallPolygon(w), elevation: 0, height: w.height, wall: true })),
    ...[...l.columns, ...(l.furniture || [])]
      .filter((v) => v.id !== o.id)
      .map((v) => ({ poly: footprint(v), elevation: v.elevation || 0, height: v.height })),
  ].filter(
    (v) =>
      Math.min((o.elevation || 0) + o.height, v.elevation + v.height) -
        Math.max(o.elevation || 0, v.elevation) >
      EPS,
  );
function faceGaps(poly: Point[], target: Point[], u: Point) {
  const a = range(poly, u),
    b = range(target, u),
    t = { x: -u.y, y: u.x };
  if (overlap(range(poly, t), range(target, t)) <= EPS) return [];
  return [b[0] - a[1], b[1] - a[0]];
}
export function moveRect(
  l: PrecisionLevel,
  o: RectEntity,
  x: number,
  y: number,
  { step = 10, magnet = true, tolerance = MAGNET_DISTANCE }: MoveOptions = {},
) {
  const d = precisionDelta({ x: x - o.x, y: y - o.y }, step),
    base = { x: o.x + d.x, y: o.y + d.y };
  if (!magnet) return base;
  const poly = footprint({ ...o, ...base }),
    targets = solids(l, o),
    candidates: Candidate[] = [];
  for (const { poly: target, wall } of targets)
    for (const u of [...axes(poly), ...axes(target)]) {
      for (const gap of faceGaps(poly, target, u))
        if (Math.abs(gap) <= tolerance) {
          const v = mul(u, gap),
            moved = poly.map((p) => add(p, v));
          // Contact must be real and not an overlap on every separating axis.
          if (
            [...axes(moved), ...axes(target)].some(
              (a) => overlap(range(moved, a), range(target, a)) <= EPS,
            )
          )
            candidates.push({ v, priority: o.kind === 'furniture' && wall ? 0 : 1 });
        }
    }
  candidates.sort((a, b) => a.priority - b.priority || norm(a.v) - norm(b.v));
  if (candidates.length) {
    const first = candidates[0].v,
      moved = poly.map((p) => add(p, first));
    // A second perpendicular contact enables corner placement without breaking the first.
    const second: Point[] = [];
    for (const { poly: target } of targets)
      for (const u of axes(target)) {
        if (norm(first) > EPS && Math.abs(dot(first, u)) / norm(first) > 0.001) continue;
        for (const g of faceGaps(moved, target, u))
          if (Math.abs(g) > EPS && Math.abs(g) <= tolerance) second.push(mul(u, g));
      }
    second.sort((a, b) => norm(a) - norm(b));
    return add(base, second.length ? add(first, second[0]) : first);
  }
  return base;
}
export function columnContacts(l: PrecisionLevel, c: Column, key: string) {
  const direction = key === 'depth' ? 1 : 0,
    a = ((c.rotation || 0) * Math.PI) / 180 + (direction * Math.PI) / 2,
    u = { x: Math.cos(a), y: Math.sin(a) },
    poly = footprint(c);
  let negative = false,
    positive = false;
  for (const { poly: t } of solids(l, c)) {
    const gaps = faceGaps(poly, t, u);
    if (gaps.length) {
      positive ||= Math.abs(gaps[0]) <= EPS;
      negative ||= Math.abs(gaps[1]) <= EPS;
    }
  }
  return { negative, positive, u };
}
export function columnResize(
  l: PrecisionLevel | null | undefined,
  c: Column,
  patch: Partial<Column>,
) {
  const next = { ...c, ...patch };
  if (!l) return next;
  for (const key of ['width', 'depth'] as const) {
    if (!(key in patch) || Math.abs(next[key] - c[key]) <= EPS) continue;
    const { negative, positive, u } = columnContacts(l, c, key);
    if (negative && positive) return null;
    const delta = next[key] - c[key],
      sign = negative ? 1 : positive ? -1 : 0;
    next.x += ((u.x * delta) / 2) * sign;
    next.y += ((u.y * delta) / 2) * sign;
  }
  // Reject newly introduced physical intersection; tolerate pre-existing legacy overlaps.
  const old = footprint(c),
    poly = footprint(next);
  const intersects = (a: Point[], b: Point[]) =>
    [...axes(a), ...axes(b)].every((u) => overlap(range(a, u), range(b, u)) > EPS);
  if (solids(l, next).some(({ poly: b }) => intersects(poly, b) && !intersects(old, b)))
    return null;
  return next;
}
export function openingBounds(l: PrecisionLevel, o: Opening) {
  const w = l.walls.find((v) => v.id === o.wallId);
  if (!w) return null;
  let left = 0,
    right = norm(sub(w.b, w.a));
  const blocks = [
    ...junctionIntervals(w, l.walls),
    ...l.openings
      .filter((v) => v.wallId === o.wallId && v.id !== o.id)
      .map((v) => [v.offset - v.width / 2, v.offset + v.width / 2]),
  ];
  for (const [a, b] of blocks) {
    if (b <= o.offset + EPS) left = Math.max(left, b);
    if (a >= o.offset - EPS) right = Math.min(right, a);
  }
  return { left, right, wall: w };
}
export function openingResize(l: PrecisionLevel, o: Opening, patch: Partial<Opening>) {
  const b = openingBounds(l, o);
  if (!b) return null;
  const n = { ...o, ...patch };
  if ('width' in patch && !('offset' in patch) && Math.abs(n.width - o.width) > EPS) {
    const left = o.offset - o.width / 2,
      right = o.offset + o.width / 2,
      freeL = left - b.left,
      freeR = b.right - right;
    if (freeL <= EPS && freeR <= EPS) return null;
    const delta = n.width - o.width;
    // Preserve the contacted side. Otherwise prefer the side with more clearance.
    if (freeL <= EPS) n.offset = o.offset + delta / 2;
    else if (freeR <= EPS) n.offset = o.offset - delta / 2;
    else n.offset = Math.min(b.right - n.width / 2, Math.max(b.left + n.width / 2, o.offset));
    if (n.offset - n.width / 2 < b.left - EPS || n.offset + n.width / 2 > b.right + EPS)
      return null;
  }
  if ('height' in patch && !('sill' in patch) && Math.abs(n.height - o.height) > EPS) {
    const bottom = o.sill <= EPS,
      top = b.wall.height - o.sill - o.height <= EPS;
    if (bottom && top) return null;
    if (top && o.kind !== 'door') n.sill = o.sill + o.height - n.height;
  }
  return n;
}
export function moveOpening(
  l: PrecisionLevel,
  o: Opening,
  requested: number,
  {
    step = 10,
    magnet = true,
    tolerance = MAGNET_DISTANCE,
    vertical = false,
  }: MoveOptions & { vertical?: boolean } = {},
) {
  const b = openingBounds(l, o);
  if (!b) return vertical ? o.sill : o.offset;
  const start = vertical ? o.sill : o.offset;
  const lo = vertical ? 0 : b.left + o.width / 2,
    hi = vertical ? b.wall.height - o.height : b.right - o.width / 2;
  if (hi < lo) return start;
  let value = Math.min(hi, Math.max(lo, start + quantize(requested - start, step)));
  if (magnet) {
    const targets = vertical
      ? [
          lo,
          hi,
          ...l.openings
            .filter((v) => v.id !== o.id && v.wallId === o.wallId)
            .flatMap((v) => [v.sill, v.sill + v.height - o.height]),
        ]
      : [lo, hi];
    const nearest = targets
      .filter((t) => t >= lo && t <= hi && Math.abs(t - value) <= tolerance)
      .sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    if (nearest !== undefined) value = nearest;
  }
  return value;
}
export function movePoint(
  l: PrecisionLevel,
  p: Point,
  delta: Point,
  { step = 10, magnet = true, tolerance = MAGNET_DISTANCE }: MoveOptions = {},
) {
  const q = add(p, precisionDelta(delta, step));
  if (!magnet) return q;
  const points = [
    ...l.walls.flatMap((w) => [w.a, w.b, projection(w, q).point]),
    ...l.columns.flatMap((c) => [c, ...footprint(c)]),
    ...(l.furniture || []).flatMap((c) => [c, ...footprint(c)]),
  ];
  const target = points
    .filter((v) => norm(sub(v, q)) <= tolerance)
    .sort((a, b) => norm(sub(a, q)) - norm(sub(b, q)))[0];
  return target ? { x: target.x, y: target.y } : q;
}
