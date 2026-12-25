import type { Point, Segment, Wall, Opening, Level, Endpoint } from './domain-types';
interface Extension {
  point: Point;
  amount: number;
}
interface WallCandidate {
  wall: Wall;
  walls: Wall[];
  openings: Opening[];
  score?: number;
  priority?: number;
}
interface WallRequest {
  a: Point;
  b: Point;
  thickness: number;
  height: number;
  requested?: number | null;
  id?: string;
  tolerance?: number;
}
/** Draw dimensions are clear wall lengths. Add junction allowance to the
 * structural centreline whenever a free endpoint becomes a corner. */
import * as M from './model.mjs';
import { projection, wallPlacementError, snapWallPoint } from './wall-junctions.mjs';
import { clearWallSpan, endAllowance } from './room-measurements.mjs';
const EPS = 0.001;
const add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul = (p: Point, n: number) => ({ x: p.x * n, y: p.y * n });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y,
  cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x,
  len = (p: Point) => Math.hypot(p.x, p.y);
const axis = (w: Segment) => mul(sub(w.b, w.a), 1 / len(sub(w.b, w.a)));
const near = (a: Point, b: Point, t = EPS) => len(sub(a, b)) <= t;
function lineHit(a: Point, u: Point, w: Segment) {
  const v = axis(w),
    d = cross(u, v);
  if (Math.abs(d) < EPS) return null;
  const p = add(a, mul(u, cross(sub(w.a, a), v) / d));
  return projection(w, p).distance < EPS ? p : null;
}
/** Lock the direction BEFORE junction snapping. Snap only to intersections
 * on the locked ray so a nearby endpoint cannot introduce an odd angle. */
export function snapDrawingEnd(
  walls: Wall[],
  p: Point,
  a: Point,
  { grid = 250, tolerance = 75, magnet = true, shift = false } = {},
) {
  const d = sub(p, a),
    horizontal = Math.abs(d.x) >= Math.abs(d.y),
    main = horizontal ? d.x : d.y,
    minor = horizontal ? d.y : d.x;
  const locked = shift || (magnet && Math.abs(minor) <= Math.min(tolerance, Math.abs(main) * 0.1));
  if (locked) {
    const u = horizontal ? { x: Math.sign(main) || 1, y: 0 } : { x: 0, y: Math.sign(main) || 1 };
    const dist = Math.abs(main),
      q = add(a, mul(u, magnet ? Math.round(dist / grid) * grid : dist));
    if (!magnet) return q;
    const hits = walls
      .map((w) => lineHit(a, u, w))
      .filter((p2): p2 is Point => !!p2 && dot(sub(p2, a), u) > EPS && near(p, p2, tolerance));
    hits.sort((x, y) => len(sub(x, p)) - len(sub(y, p)));
    return hits[0] || q;
  }
  if (!magnet) return { ...p };
  // Snap free-angle draws to a junction only when the direction remains
  // close to the user's intended angle; otherwise retain the grid position.
  const q = add(a, { x: Math.round(d.x / grid) * grid, y: Math.round(d.y / grid) * grid });
  const hit = snapWallPoint(walls, p, tolerance, undefined, q);
  if (
    hit &&
    len(d) > EPS &&
    len(sub(hit, a)) > EPS &&
    Math.abs(cross(mul(d, 1 / len(d)), mul(sub(hit, a), 1 / len(sub(hit, a))))) <=
      Math.sin((5 * Math.PI) / 180)
  )
    return hit;
  return q;
}
function freeEndpoint(walls: Wall[], w: Wall, key: Endpoint) {
  const p = w[key];
  return !walls.some((v) => v.id !== w.id && projection(v, p).distance <= EPS);
}
function extension(w: Wall, key: Endpoint, u: Point, newThickness: number) {
  const v = axis(w),
    s = Math.abs(cross(v, u));
  if (s < EPS) return null;
  const amount = newThickness / (2 * s);
  // Avoid enormous artificial extensions on almost parallel walls.
  if (amount > newThickness * 2) return null;
  return { point: add(w[key], mul(v, key === 'a' ? -amount : amount)), amount };
}
function extendHost(walls: Wall[], openings: Opening[], w: Wall, key: Endpoint, ext: Extension) {
  const next = { ...w, [key]: ext.point };
  return {
    walls: walls.map((v) => (v.id === w.id ? next : v)),
    openings:
      key === 'a'
        ? openings.map((o) => (o.wallId === w.id ? { ...o, offset: o.offset + ext.amount } : o))
        : openings,
  };
}
/** A single atomic geometry transaction. Existing wall bodies/openings are
 * retained; free ends are extended along their own axis to make a corner.
 * A T junction on a through wall never relocates that wall. */
export function planWallPlacement(
  level: Level,
  { a, b, thickness, height, requested = null, id = '__preview__', tolerance = 75 }: WallRequest,
) {
  const delta = sub(b, a),
    distance = len(delta);
  if (distance < EPS) return { error: 'Wall must have a positive length.' };
  const raw = mul(delta, 1 / distance),
    u =
      Math.abs(raw.x) < 1e-10
        ? { x: 0, y: Math.sign(raw.y) }
        : Math.abs(raw.y) < 1e-10
          ? { x: Math.sign(raw.x), y: 0 }
          : raw,
    clear = requested ?? distance;
  if (!Number.isFinite(clear) || clear < 50) return { error: 'Wall must be at least 50 mm long.' };
  let walls = level.walls,
    openings = level.openings,
    start = a;
  // A free start endpoint is the end of the currently usable span.
  for (const w of walls) {
    const key = (['a', 'b'] as const).find((k) => near(w[k], a) && freeEndpoint(walls, w, k));
    if (!key) continue;
    const ext = extension(w, key, u, thickness);
    if (ext) {
      ({ walls, openings } = extendHost(walls, openings, w, key, ext));
      start = ext.point;
      break;
    }
  }
  const draft: Wall = {
    id,
    kind: 'wall',
    a: start,
    b: add(start, mul(u, clear)),
    thickness,
    height,
  };
  const startAllowance = endAllowance(draft, walls, 'a');
  const freeEnd = add(start, mul(u, clear + startAllowance));
  const candidates: WallCandidate[] = [];
  for (const w of walls) {
    // If a wall already meets this line, use an exact intersection rather
    // than projecting the pointer onto its centreline (which can skew angles).
    const p = lineHit(start, u, w);
    const freeCorner =
      p &&
      (['a', 'b'] as const).some(
        (k) => near(w[k], p) && freeEndpoint(walls, w, k) && extension(w, k, u, thickness),
      );
    if (p && !freeCorner && dot(sub(p, start), u) > EPS) {
      const next = { ...draft, b: p },
        span = clearWallSpan(next, walls).length;
      if (
        requested !== null
          ? Math.abs(span - clear) <= EPS
          : near(p, b, tolerance) || near(p, freeEnd, tolerance)
      )
        candidates.push({ wall: next, walls, openings, score: len(sub(p, freeEnd)), priority: 1 });
    }
    for (const key of ['a', 'b'] as const) {
      if (!freeEndpoint(walls, w, key) || near(w[key], start)) continue;
      const ext = extension(w, key, u, thickness);
      if (!ext) continue;
      let alignedStart = start;
      if (Math.abs(cross(sub(ext.point, start), u)) > EPS) {
        // If the start is on a through wall, shift only the junction along that
        // wall to keep the new run straight. Never move a connected corner.
        const hosts = walls.filter((v) => v.id !== w.id && projection(v, start).distance <= EPS);
        if (start !== a || hosts.length > 1) continue;
        if (hosts.length === 1) {
          const h = hosts[0];
          if (near(h.a, start) || near(h.b, start)) continue;
          const q = lineHit(ext.point, u, h);
          if (!q || !near(q, start, thickness * 2)) continue;
          alignedStart = q;
        } else if (requested === null) {
          const v = sub(ext.point, start),
            perpendicular = sub(v, mul(u, dot(v, u)));
          if (len(perpendicular) > thickness * 2) continue;
          alignedStart = add(start, perpendicular);
        } else continue;
      }
      if (dot(sub(ext.point, alignedStart), u) <= EPS) continue;
      const adjusted = extendHost(walls, openings, w, key, ext),
        next = { ...draft, a: alignedStart, b: ext.point },
        span = clearWallSpan(next, adjusted.walls).length;
      if (
        requested !== null
          ? Math.abs(span - clear) <= EPS
          : near(w[key], b, tolerance + ext.amount) ||
            near(ext.point, freeEnd, tolerance + ext.amount)
      )
        candidates.push({
          wall: next,
          ...adjusted,
          score: len(sub(ext.point, freeEnd)),
          priority: 0,
        });
    }
  }
  candidates.sort(
    (x, y) => (x.priority ?? 0) - (y.priority ?? 0) || (x.score ?? 0) - (y.score ?? 0),
  );
  const consumesFreeCorner = walls.some((w) =>
    (['a', 'b'] as const).some(
      (k) => near(w[k], freeEnd) && freeEndpoint(walls, w, k) && extension(w, k, u, thickness),
    ),
  );
  if (!consumesFreeCorner) candidates.push({ wall: { ...draft, b: freeEnd }, walls, openings });
  let error = 'Wall cannot connect without overlapping existing geometry.';
  for (const c of candidates) {
    const all = [...c.walls, c.wall],
      l = { ...level, walls: all, openings: c.openings };
    if (M.length(c.wall) < c.wall.thickness) continue;
    const changed = c.walls.filter((w) => level.walls.find((v) => v.id === w.id) !== w);
    const conflict = wallPlacementError(l, c.wall);
    if (conflict) {
      error = conflict;
      continue;
    }
    if (!M.canPlaceWall(l, c.wall) || changed.some((w) => !M.canReplaceWall(l, w))) continue;
    // Do not silently shorten the explicitly requested internal dimension.
    const span = clearWallSpan(c.wall, c.walls);
    if (requested !== null && Math.abs(span.length - clear) > EPS) continue;
    return { wall: c.wall, walls: all, openings: c.openings, span };
  }
  return { error };
}
/** A junction's allowance is derived from the thickness and angle of the
 * connected wall. It can be edited directly when there is one clear host. */
export function junctionOptions(w: Wall, walls: Wall[], key: Endpoint) {
  const u = axis(w),
    p = w[key],
    neighbors = walls
      .filter((v) => v.id !== w.id && projection(v, p).distance < EPS)
      .map((v) => ({ wall: v, sine: Math.abs(cross(u, axis(v))) }))
      .filter((v) => v.sine > EPS);
  return { allowance: endAllowance(w, walls, key), neighbors, editable: neighbors.length === 1 };
}
export function resizeJunction(level: Level, w: Wall, key: Endpoint, allowance: number) {
  const info = junctionOptions(w, level.walls, key);
  if (!info.editable || !Number.isFinite(allowance) || allowance <= 0) return null;
  const { wall, sine } = info.neighbors[0],
    next = { ...wall, thickness: allowance * 2 * sine };
  return M.canReplaceWall(level, next) ? next : null;
}
