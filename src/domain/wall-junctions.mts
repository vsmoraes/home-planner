import type { Point, Segment } from './domain-types';
export interface JunctionWall extends Segment {
  id: string;
  thickness: number;
}
interface JunctionOpening {
  offset: number;
  width: number;
  wallId: string;
}
interface JunctionLevel {
  walls: JunctionWall[];
  openings: JunctionOpening[];
}
/** Plan-space wall junctions. Millimetres; centreline endpoints are the source
 * of truth. Free ends are flush, shared corners have one continuous footprint. */
const EPS = 1e-5;
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y }),
  add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y }),
  mul = (p: Point, n: number) => ({ x: p.x * n, y: p.y * n });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y,
  cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x,
  len = (p: Point) => Math.hypot(p.x, p.y);
export const polygonArea = (p: Point[]) =>
  Math.abs(p.reduce((s, v, i) => s + cross(v, p[(i + 1) % p.length]), 0)) / 2;
function basis(w: Segment) {
  const d = sub(w.b, w.a),
    L = len(d),
    u = L ? mul(d, 1 / L) : { x: 1, y: 0 };
  return { L, u, n: { x: -u.y, y: u.x } };
}
export function projection(w: Segment, p: Point) {
  const { u, L } = basis(w),
    t = Math.max(0, Math.min(L, dot(sub(p, w.a), u))),
    point = add(w.a, mul(u, t));
  return { point, t, distance: len(sub(p, point)) };
}
export function snapWallPoint(
  walls: JunctionWall[],
  p: Point,
  tolerance: number,
  skip?: string,
  gridPoint = p,
) {
  let best: { point: Point; distance: number } | null = null;
  for (const w of walls) {
    if (w.id === skip) continue;
    for (const q of [w.a, w.b]) {
      const d = len(sub(p, q));
      if (d <= tolerance && (!best || d < best.distance)) best = { point: q, distance: d };
    }
  }
  if (best) return { ...best.point }; // prefer exact shared vertices to projections
  for (const w of walls) {
    if (w.id === skip) continue;
    const hit = projection(w, p);
    if (hit.distance <= tolerance && (!best || hit.distance < best.distance))
      best = { ...hit, point: projection(w, gridPoint).point };
  }
  return best ? { ...best.point } : null;
}
/** Only shared non-collinear end-to-end joints get a corner cap. Free and T
 * endpoints stop at their coordinates; the through wall owns the T junction. */
export function endCaps(w: JunctionWall, walls: JunctionWall[]) {
  const { u } = basis(w);
  return [w.a, w.b].map((p) => {
    let cap = 0;
    for (const v of walls) {
      if (v.id === w.id || ![v.a, v.b].some((q) => len(sub(q, p)) < EPS)) continue;
      const s = Math.abs(cross(u, basis(v).u));
      if (s > EPS)
        cap = Math.max(
          cap,
          Math.min(v.thickness / (2 * s), Math.max(w.thickness, v.thickness) * 2),
        );
    }
    return cap;
  });
}
export function wallPolygon(w: JunctionWall, start = 0, end = basis(w).L) {
  const { u, n } = basis(w),
    a = add(w.a, mul(u, start)),
    b = add(w.a, mul(u, end)),
    r = mul(n, w.thickness / 2);
  return [sub(a, r), sub(b, r), add(b, r), add(a, r)];
}
function split(poly: Point[], a: Point, b: Point): [Point[], Point[]] {
  const inside: Point[] = [],
    outside: Point[] = [],
    d = (p: Point) => {
      const x = cross(sub(b, a), sub(p, a));
      return Math.abs(x) < EPS ? 0 : x;
    };
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      x = d(p),
      y = d(q);
    if (x >= 0) inside.push(p);
    if (x <= 0) outside.push(p);
    if (x * y < 0) {
      const v = add(p, mul(sub(q, p), x / (x - y)));
      inside.push(v);
      outside.push(v);
    }
  }
  return [inside, outside];
}
function intersection(poly: Point[], clip: Point[]) {
  for (let i = 0; i < clip.length && poly.length; i++)
    poly = split(poly, clip[i], clip[(i + 1) % clip.length])[0];
  return poly;
}
function subtract(poly: Point[], clip: Point[]) {
  const out = [];
  for (let i = 0; i < clip.length && polygonArea(poly) > EPS; i++) {
    const [inside, outside] = split(poly, clip[i], clip[(i + 1) % clip.length]);
    if (polygonArea(outside) > EPS) out.push(outside);
    poly = inside;
  }
  return out;
}
const overlap = (a: Point[], b: Point[]) => polygonArea(intersection(a, b)) > EPS;
/** Junctions are one physical region: partition the union into non-overlapping
 * selectable polygons. Give through walls priority over terminating branches. */
export function wallFootprints(walls: JunctionWall[]) {
  const priority = (w: JunctionWall) =>
    [w.a, w.b].filter((p) =>
      walls.some(
        (v) =>
          v.id !== w.id &&
          (() => {
            const h = projection(v, p);
            return h.distance < EPS && h.t > EPS && h.t < basis(v).L - EPS;
          })(),
      ),
    ).length;
  const ranks = new Map(walls.map((w) => [w.id, priority(w)]));
  const ordered = [...walls].sort((a, b) => (ranks.get(a.id) ?? 0) - (ranks.get(b.id) ?? 0));
  const used: Point[][] = [],
    out = new Map<string, Point[][]>();
  for (const w of ordered) {
    const [a, b] = endCaps(w, walls),
      poly = wallPolygon(w, -a, basis(w).L + b);
    let pieces = [poly];
    for (const clip of used)
      pieces = pieces.flatMap((p) => (overlap(p, clip) ? subtract(p, clip) : [p]));
    out.set(w.id, pieces);
    used.push(poly);
  }
  return out;
}
/** A connection must share a centreline endpoint. Exact collinear butt joints
 * are allowed, but duplicate/overlapping spans and near parallel bodies aren't.
 * Crossing two wall interiors must be explicitly drawn as two connected runs. */
export function wallConflict(w: JunctionWall, other: JunctionWall) {
  if (w.id === other.id) return false;
  const a = basis(w),
    b = basis(other);
  if (a.L < EPS || b.L < EPS) return true;
  const dir = cross(a.u, b.u);
  const bodyOverlap = overlap(wallPolygon(w), wallPolygon(other));
  if (Math.abs(dir) < EPS) return bodyOverlap;
  const delta = sub(other.a, w.a),
    t = cross(delta, b.u) / dir,
    s = cross(delta, a.u) / dir;
  const meets = t >= -EPS && t <= a.L + EPS && s >= -EPS && s <= b.L + EPS;
  const endpoint = t <= EPS || t >= a.L - EPS || s <= EPS || s >= b.L - EPS;
  return meets ? !endpoint : bodyOverlap;
}
export function junctionIntervals(w: JunctionWall, walls: JunctionWall[]) {
  const { u } = basis(w),
    body = wallPolygon(w);
  return walls
    .filter((v) => v.id !== w.id)
    .flatMap((v) => {
      const p = intersection(body, wallPolygon(v));
      if (polygonArea(p) <= EPS) return [];
      const ts = p.map((q) => dot(sub(q, w.a), u));
      return [[Math.min(...ts), Math.max(...ts)]];
    });
}
export function openingAtJunction(
  w: JunctionWall,
  o: Pick<JunctionOpening, 'offset' | 'width'>,
  walls: JunctionWall[],
) {
  const opening = wallPolygon(w, o.offset - o.width / 2, o.offset + o.width / 2);
  return walls.some((v) => v.id !== w.id && overlap(opening, wallPolygon(v)));
}
export function ownedWallRun(w: JunctionWall, pieces: Point[][]) {
  const { u } = basis(w),
    ts = pieces.flat().map((p) => dot(sub(p, w.a), u));
  return ts.length ? Math.max(...ts) - Math.min(...ts) : 0;
}
export function wallPlacementError(level: JunctionLevel, w: JunctionWall) {
  if (wallConflictAny(level, w))
    return 'Walls cannot overlap or cross through one another. End the wall at a junction.';
  const walls = [...level.walls.filter((v) => v.id !== w.id), w];
  for (const o of level.openings) {
    const host = walls.find((v) => v.id === o.wallId);
    if (
      host &&
      (o.wallId === w.id ? openingAtJunction(host, o, walls) : openingAtJunction(host, o, [w]))
    )
      return 'A wall junction cannot block a door, window or cutout.';
  }
  return null;
}
function wallConflictAny(level: JunctionLevel, w: JunctionWall) {
  return level.walls.some((v) => wallConflict(w, v));
}
