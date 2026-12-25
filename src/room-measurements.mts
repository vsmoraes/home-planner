import type { Point, Segment, WallSide, Endpoint, RoomSegment } from './domain-types';
import type { JunctionWall } from './wall-junctions.mjs';
export interface BoundaryEdge {
  from: { p: Point };
  to: { p: Point };
  wall: JunctionWall;
  side: WallSide;
}
export interface InnerBoundary {
  points: Point[];
  area: number;
  segments: RoomSegment[];
}
/** Finish-to-finish room measurements. Centreline coordinates remain the saved
 * structural model; all derived measurements are in millimetres. */
import { projection } from './wall-junctions.mjs';
const EPS = 1e-5;
const add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul = (a: Point, n: number) => ({ x: a.x * n, y: a.y * n });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y,
  cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x,
  len = (a: Point) => Math.hypot(a.x, a.y);
const unit = (a: Point, b: Point) => {
  const d = sub(b, a);
  return mul(d, 1 / len(d));
};
const signedArea = (p: Point[]) =>
  p.reduce((s, v, i) => s + cross(v, p[(i + 1) % p.length]), 0) / 2;
function intersection(a: Point, u: Point, b: Point, v: Point) {
  const d = cross(u, v);
  return Math.abs(d) < EPS ? null : add(a, mul(u, cross(sub(b, a), v) / d));
}
function intersects(a: Point, b: Point, c: Point, d: Point) {
  const u = sub(b, a),
    v = sub(d, c),
    s = cross(u, v);
  if (Math.abs(s) < EPS) return false;
  const q = sub(c, a),
    t = cross(q, v) / s,
    r = cross(q, u) / s;
  return t > EPS && t < 1 - EPS && r > EPS && r < 1 - EPS;
}
/** Positive-winding bounded centreline face. Each edge is shifted by its own
 * wall's half-thickness, then neighboring shifted lines are intersected. */
export function innerRoomBoundary(cycle: BoundaryEdge[]): InnerBoundary | null {
  const edges = cycle.map((e) => {
    const u = unit(e.from.p, e.to.p),
      n = { x: -u.y, y: u.x },
      shift = mul(n, e.wall.thickness / 2);
    return {
      a: add(e.from.p, shift),
      b: add(e.to.p, shift),
      u,
      wallId: e.wall.id,
      side: e.side,
      normal: n,
    };
  });
  const corners = edges.map((e, i) => {
    const prev = edges[(i + edges.length - 1) % edges.length],
      p = intersection(prev.b, prev.u, e.a, e.u);
    return p ? { incoming: p, outgoing: p } : { incoming: prev.b, outgoing: e.a };
  });
  const points = corners.flatMap((c) =>
    len(sub(c.incoming, c.outgoing)) < EPS ? [c.incoming] : [c.incoming, c.outgoing],
  );
  if (
    points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
    signedArea(points) <= EPS
  )
    return null;
  const segments = edges.map((e, i) => ({
    ...e,
    a: corners[i].outgoing,
    b: corners[(i + 1) % edges.length].incoming,
  }));
  if (segments.some((e) => dot(sub(e.b, e.a), e.u) < -EPS)) return null;
  for (let i = 0; i < points.length; i++)
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      if (
        intersects(
          points[i],
          points[(i + 1) % points.length],
          points[j],
          points[(j + 1) % points.length],
        )
      )
        return null;
    }
  // Merge consecutive fragments on the same straight room face, e.g. a T on
  // the *opposite* side of a through wall. A divider on this side is a corner.
  const runs: Omit<RoomSegment, 'length'>[] = [];
  for (const e of segments) {
    if (len(sub(e.b, e.a)) <= EPS) continue;
    const prev = runs.at(-1);
    if (
      prev &&
      prev.wallId === e.wallId &&
      prev.side === e.side &&
      len(sub(prev.b, e.a)) < EPS &&
      dot(prev.u, e.u) > 1 - EPS
    )
      prev.b = e.b;
    else runs.push({ ...e });
  }
  if (runs.length > 1) {
    const first = runs[0],
      last = runs.at(-1);
    if (
      last &&
      first.wallId === last.wallId &&
      first.side === last.side &&
      len(sub(last.b, first.a)) < EPS &&
      dot(first.u, last.u) > 1 - EPS
    ) {
      first.a = last.a;
      runs.pop();
    }
  }
  return {
    points,
    area: signedArea(points),
    segments: runs.map((e) => ({ ...e, length: len(sub(e.b, e.a)) })),
  };
}
/** Distance consumed at a connected endpoint along its own centreline by
 * the perpendicular/angled wall it meets. Collinear butt joins consume zero. */
export function endAllowance(w: JunctionWall, walls: readonly JunctionWall[], key: Endpoint) {
  const p = w[key],
    u = unit(w.a, w.b);
  let allowance = 0;
  for (const v of walls) {
    if (v.id === w.id || projection(v, p).distance > EPS) continue;
    const s = Math.abs(cross(u, unit(v.a, v.b)));
    if (s > EPS) allowance = Math.max(allowance, v.thickness / (2 * s));
  }
  return allowance;
}
export function clearWallSpan(w: JunctionWall, walls: readonly JunctionWall[]) {
  const L = len(sub(w.b, w.a)),
    u = unit(w.a, w.b),
    start = endAllowance(w, walls, 'a'),
    end = endAllowance(w, walls, 'b');
  const a = add(w.a, mul(u, start)),
    b = sub(w.b, mul(u, end));
  return { a, b, length: Math.max(0, L - start - end), allowance: start + end };
}
/** Draw from a structural junction, interpreting typed length as unobstructed
 * face-to-end or face-to-face length. Existing junction is reused when its
 * actual clear distance matches the requested value. */
export function exactClearEndpoint(
  walls: JunctionWall[],
  a: Point,
  angle: number,
  length: number,
  thickness: number,
) {
  const u = { x: Math.cos(angle), y: Math.sin(angle) },
    id = '__draft__';
  const base = { id, a, b: add(a, mul(u, length)), thickness };
  const start = endAllowance(base, walls, 'a'),
    free = add(a, mul(u, length + start));
  let best: Point | null = null;
  for (const v of walls) {
    const p = intersection(a, u, v.a, unit(v.a, v.b));
    if (!p || dot(sub(p, a), u) <= EPS || projection(v, p).distance > EPS) continue;
    const candidate = { ...base, b: p },
      span = clearWallSpan(candidate, walls).length;
    if (Math.abs(span - length) < EPS && (!best || len(sub(p, a)) < len(sub(best, a)))) best = p;
  }
  return best || free;
}
/** Tape measure snaps to physical faces rather than wall centreline. Prefer
 * actual inside faces for enclosed rooms; otherwise use exposed wall edges. */
export function snapMeasurement(p: Point, segments: Segment[], tolerance: number, gridPoint = p) {
  let best: { point: Point; distance: number } | null = null;
  for (const { a, b } of segments) {
    const hit = projection({ a, b }, p);
    if (hit.distance <= tolerance && (!best || hit.distance < best.distance)) {
      const q = projection({ a, b }, gridPoint).point;
      best = { point: q, distance: hit.distance };
    }
  }
  return best?.point ?? null;
}
/** A dangling partition is not a room boundary, but its footprint is still
 * not usable floor area. Clip disjoint wall footprints against room triangles. */
function triangulate(points: Point[]) {
  const ps = [...points],
    out: Point[][] = [];
  let attempts = 0;
  while (ps.length > 3 && attempts++ < points.length * 2) {
    let found = false;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[(i + ps.length - 1) % ps.length],
        b = ps[i],
        c = ps[(i + 1) % ps.length],
        turn = cross(sub(b, a), sub(c, b));
      if (Math.abs(turn) < EPS) {
        ps.splice(i, 1);
        found = true;
        break;
      }
      if (turn < 0) continue;
      const inTriangle = (p: Point) =>
        cross(sub(b, a), sub(p, a)) >= -EPS &&
        cross(sub(c, b), sub(p, b)) >= -EPS &&
        cross(sub(a, c), sub(p, c)) >= -EPS;
      if (
        ps.some(
          (p, j) =>
            j !== i &&
            j !== (i + ps.length - 1) % ps.length &&
            j !== (i + 1) % ps.length &&
            inTriangle(p),
        )
      )
        continue;
      out.push([a, b, c]);
      ps.splice(i, 1);
      found = true;
      break;
    }
    if (!found) return [];
  }
  if (ps.length === 3 && signedArea(ps) > EPS) out.push(ps);
  return out;
}
function clipAgainst(poly: Point[], a: Point, b: Point) {
  const out: Point[] = [],
    d = (p: Point) => cross(sub(b, a), sub(p, a));
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      q = poly[(i + 1) % poly.length],
      x = d(p),
      y = d(q);
    if (x >= -EPS) out.push(p);
    if ((x > EPS && y < -EPS) || (x < -EPS && y > EPS))
      out.push(add(p, mul(sub(q, p), x / (x - y))));
  }
  return out;
}
export function netRoomArea(inner: InnerBoundary, wallPieces: Point[][]) {
  const triangles = triangulate(inner.points);
  if (!triangles.length) return inner.area;
  const occupied = wallPieces.reduce(
    (sum, poly) =>
      sum +
      triangles.reduce((s, t) => {
        let clipped = poly;
        for (let i = 0; i < 3 && clipped.length; i++)
          clipped = clipAgainst(clipped, t[i], t[(i + 1) % 3]);
        return s + (clipped.length >= 3 ? Math.abs(signedArea(clipped)) : 0);
      }, 0),
    0,
  );
  return Math.max(0, inner.area - occupied);
}
