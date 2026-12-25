import type { Box, Level } from '../domain/geometry3d.mjs';
import type { Face } from './render-detail.mjs';
type Vector = number[];
interface Plane {
  normal: Vector;
  limit: number;
}
/** Render-only union boundary for oriented boxes, in canonical millimetres.
 * Clip each convex face against every touching opaque box. A shared outward
 * plane has one stable owner; opposite internal faces are removed on both sides.
 * The saved plan, dimensions, and per-wall face materials are never altered.
 */
const EPS = 1e-5;
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vector, b: Vector) => a.map((v, i) => v + b[i]);
const sub = (a: Vector, b: Vector) => a.map((v, i) => v - b[i]);
const mul = (a: Vector, s: number) => a.map((v) => v * s);
const cross = (a: Vector, b: Vector) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
// Match Three.js BoxGeometry material order and outward winding.
const faces = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
];
const area = (p: Vector[]) =>
  p.length < 3
    ? 0
    : p
        .slice(1, -1)
        .reduce((s, v, i) => s + Math.hypot(...cross(sub(v, p[0]), sub(p[i + 2], p[0]))) / 2, 0);
function oriented(o: Box) {
  const c = Math.cos(o.rotation || 0),
    s = Math.sin(o.rotation || 0),
    center = [o.x, o.y, o.z],
    half = [o.width / 2, o.height / 2, o.depth / 2];
  const rotate = ([x, y, z]: Vector) => [c * x + s * z, y, -s * x + c * z];
  const local = (p: Vector) => {
    const [x, y, z] = sub(p, center);
    return [c * x - s * z, y, s * x + c * z];
  };
  const axes = [
    [c, 0, -s],
    [0, 1, 0],
    [s, 0, c],
  ];
  const planes = axes.flatMap((n, i) =>
    [n, mul(n, -1)].map((normal) => ({ normal, limit: dot(normal, center) + half[i] })),
  );
  const radius = [
    Math.abs(c) * half[0] + Math.abs(s) * half[2],
    half[1],
    Math.abs(s) * half[0] + Math.abs(c) * half[2],
  ];
  return { center, half, rotate, local, planes, radius };
}
function overlaps(a: ReturnType<typeof oriented>, b: ReturnType<typeof oriented>) {
  return a.center.every((v, i) => Math.abs(v - b.center[i]) <= a.radius[i] + b.radius[i] + EPS);
}
function split(poly: Vector[], { normal, limit }: Plane): [Vector[], Vector[]] {
  const inside: Vector[] = [],
    outside: Vector[] = [];
  const dist = (p: Vector) => {
    const d = dot(normal, p) - limit;
    return Math.abs(d) < EPS ? 0 : d;
  };
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      da = dist(a),
      db = dist(b);
    if (da <= 0) inside.push(a);
    else outside.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const p = add(a, mul(sub(b, a), da / (da - db)));
      inside.push(p);
      outside.push(p);
    } else if (da === 0 && db > 0) outside.push(a);
    else if (da > 0 && db === 0) outside.push(b);
  }
  return [inside, outside];
}
function subtract(
  poly: Vector[],
  box: ReturnType<typeof oriented>,
  normal: Vector,
  keepCoincident: boolean,
) {
  // If both faces point out of the same plane, only the lower-index face owns
  // the overlap. An opposing face is always an internal interface.
  if (
    keepCoincident &&
    box.planes.some(
      (p) =>
        dot(p.normal, normal) > 1 - EPS &&
        poly.every((v) => Math.abs(dot(p.normal, v) - p.limit) < EPS),
    )
  )
    return [poly];
  let inside = poly;
  const outside: Vector[][] = [];
  for (const plane of box.planes) {
    if (area(inside) <= EPS) break;
    const [next, rest] = split(inside, plane);
    if (area(rest) > EPS) outside.push(rest);
    inside = next;
  }
  return outside;
}
/** For each box return flat visible face polygons in that box's local coordinates,
 * plus original local normal and UV basis. Non-opaque boxes do not occlude.
 */
export function exposedBoxFaces(boxes: Box[]): Face[][] {
  const orientedBoxes = boxes.map(oriented);
  return boxes.map((_o, i) => {
    const a = orientedBoxes[i];
    const neighbors = orientedBoxes
      .map((b, j) => ({ b, j }))
      .filter(({ b, j }) => j !== i && boxes[j].kind !== 'glass' && overlaps(a, b));
    return faces.flatMap(([n, u, v], materialIndex) => {
      const hn = dot(n.map(Math.abs), a.half),
        hu = dot(u.map(Math.abs), a.half),
        hv = dot(v.map(Math.abs), a.half);
      const points = [
        [-hu, -hv],
        [hu, -hv],
        [hu, hv],
        [-hu, hv],
      ].map(([x, y]) => add(a.center, a.rotate(add(mul(n, hn), add(mul(u, x), mul(v, y))))));
      let polys = [points];
      const normal = a.rotate(n);
      for (const { b, j } of neighbors) {
        polys = polys.flatMap((p) => subtract(p, b, normal, i < j));
        if (!polys.length) break;
      }
      return polys.map((p) => ({
        materialIndex,
        normal: n,
        vertices: p.map(a.local).map((q) => ({
          position: q,
          uv: [(dot(q, u) + hu) / (2 * hu), (dot(q, v) + hv) / (2 * hv)],
        })),
      }));
    });
  });
}
/** Only values affecting the 3D geometry/materials belong to the scene key.
 * Measurement preference and drawing settings never require a mesh rebuild.
 */
export function sceneKey(level: Level & { id: string; roomFinishes?: unknown }) {
  return JSON.stringify([
    level.id,
    level.walls,
    level.openings,
    level.columns,
    level.labels,
    level.dimensions,
    level.roomFinishes,
  ]);
}
/** Clip range relative to the camera-space model center, not a huge global far
 * plane. More depth-buffer precision at oblique angles and close inspection. */
export function clipRange(extent: number, depth: number) {
  const radius = Math.max(2, extent * 1.5);
  const near = Math.max(0.025, extent / 500, depth - radius);
  return { near, far: Math.max(near + 1, depth + radius, extent * 3) };
}
