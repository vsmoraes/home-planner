import type { Segment, RectObject, Point } from './domain-types';
interface Wall extends Segment {
  id: string;
  height: number;
  thickness: number;
}
interface Opening {
  wallId: string;
  id: string;
  offset: number;
  width: number;
  sill: number;
  height: number;
  kind: 'door' | 'window' | 'cutout';
  shape?: string;
  hinge?: string;
  swing?: number;
}
interface Column {
  id: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
}
export interface Level {
  walls: Wall[];
  openings: Opening[];
  columns: Column[];
  furniture?: RectObject[];
  labels?: Point[];
  dimensions?: Segment[];
}
export interface Box {
  kind: string;
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotation: number;
}
import { endCaps } from './wall-junctions.mjs';
/** Pure 3D geometry derived from the canonical millimetre model. Never mutates the plan. */
import { at, angle, length, bounds } from './model.mjs';
const EPS = 0.00001;
const rectangle = (
  kind: string,
  id: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  rotation = 0,
): Box => ({ kind, id, x, y, z, width, height, depth, rotation });
/** A wall uses distance from centreline start and height above the level. */
function wallBox(
  w: Wall,
  start: number,
  end: number,
  bottom: number,
  top: number,
  kind = 'wall',
  id = w.id,
  depth = w.thickness,
) {
  if (end - start <= EPS || top - bottom <= EPS) return null;
  const p = at(w, (start + end) / 2);
  return rectangle(
    kind,
    id,
    p.x,
    (bottom + top) / 2,
    p.y,
    end - start,
    top - bottom,
    depth,
    -angle(w),
  );
}
export function wallGeometry(w: Wall, openings: Opening[], walls: Wall[] = [w]): Box[] {
  const H = w.height,
    L = length(w),
    out: Box[] = [],
    add = (b: Box | null) => {
      if (b) out.push(b);
    };
  const items = openings
    .filter((o) => o.wallId === w.id)
    .map((o) => ({
      ...o,
      start: Math.max(0, o.offset - o.width / 2),
      end: Math.min(L, o.offset + o.width / 2),
    }))
    .filter((o) => o.end - o.start > EPS)
    .sort((a, b) => a.start - b.start);
  let cursor = 0;
  for (const o of items) {
    const start = Math.max(cursor, o.start),
      end = o.end;
    if (end <= start + EPS) continue;
    add(wallBox(w, cursor, start, 0, H));
    add(wallBox(w, start, end, 0, Math.min(H, o.sill)));
    if (o.kind === 'cutout' && o.shape === 'arch') {
      const radius = o.width / 2,
        spring = o.sill + o.height - radius,
        segments = 32;
      for (let i = 0; i < segments; i++) {
        const a = start + ((end - start) * i) / segments,
          b = start + ((end - start) * (i + 1)) / segments,
          x = (a + b) / 2 - o.offset;
        add(
          wallBox(
            w,
            a,
            b,
            Math.min(H, spring + Math.sqrt(Math.max(0, radius * radius - x * x))),
            H,
          ),
        );
      }
    } else add(wallBox(w, start, end, Math.min(H, o.sill + o.height), H));
    const low = Math.max(0, o.sill),
      high = Math.min(H, o.sill + o.height);
    if (o.kind === 'window') {
      // A thin glass pane sits in the otherwise empty aperture; frame stays inside the opening.
      const frame = Math.min(48, (end - start) / 6, (high - low) / 6);
      if (frame > EPS) {
        const f = (a: number, b: number, c: number, d: number, kind = 'frame') =>
          add(wallBox(w, a, b, c, d, kind, o.id, Math.min(w.thickness, 55)));
        f(start, start + frame, low, high);
        f(end - frame, end, low, high);
        f(start + frame, end - frame, low, low + frame);
        f(start + frame, end - frame, high - frame, high);
        add(
          wallBox(
            w,
            start + frame,
            end - frame,
            low + frame,
            high - frame,
            'glass',
            o.id,
            Math.min(w.thickness, 12),
          ),
        );
      }
    } else if (o.kind === 'door') {
      // Render the leaf swung 90 degrees around the same hinge as the 2D symbol.
      const hinge = at(w, o.hinge === 'end' ? end : start),
        a = angle(w),
        s = o.swing === -1 ? -1 : 1,
        leaf = end - start;
      const vx = -Math.sin(a) * s,
        vz = Math.cos(a) * s;
      if (high > low + EPS)
        add(
          rectangle(
            'door',
            o.id,
            hinge.x + (vx * leaf) / 2,
            (high + low) / 2,
            hinge.y + (vz * leaf) / 2,
            leaf,
            high - low,
            Math.min(w.thickness, 40),
            -Math.atan2(vz, vx),
          ),
        );
    }
    cursor = end;
  }
  add(wallBox(w, cursor, L, 0, H));
  // Only connected corners need caps. Standalone walls have exact flush ends.
  const [a, b] = endCaps(w, walls);
  add(wallBox(w, -a, 0, 0, H));
  add(wallBox(w, L, L + b, 0, H));
  return out;
}
export function sceneGeometry(level: Level) {
  const geometry = level.walls.flatMap((w) => wallGeometry(w, level.openings, level.walls));
  for (const c of level.columns)
    geometry.push(
      rectangle(
        'column',
        c.id,
        c.x,
        c.height / 2,
        c.y,
        c.width,
        c.height,
        c.depth,
        (-c.rotation * Math.PI) / 180,
      ),
    );
  const b = bounds(level, { includeFurniture: false }),
    height = Math.max(0, ...geometry.map((o) => o.y + o.height / 2));
  return { geometry, bounds: b, height, origin: { x: b.x + b.width / 2, z: b.y + b.height / 2 } };
}
