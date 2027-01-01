import type { Point, Label } from './domain-types';
import type { Level } from './geometry3d.mjs';
export interface WalkObstacle extends Point {
  width: number;
  depth: number;
  rotation: number;
}
export interface WalkFurniture extends WalkObstacle {
  elevation: number;
  height: number;
  product: string;
}
export interface WalkLevel extends Level {
  furniture: WalkFurniture[];
  labels?: Label[];
}
export interface WalkRoom {
  id: string;
  points: Point[];
}
export interface WalkWorld {
  bounds: { x: number; y: number; width: number; height: number };
  origin: { x: number; z: number };
  obstacles: WalkObstacle[];
  rooms: WalkRoom[];
}
import { sceneGeometry } from './geometry3d.mjs';
import { insideRoom, getProduct } from './furniture.mjs';
import { detectRooms } from './interior.mjs';
export const EYE_HEIGHT = 1650,
  WALK_RADIUS = 160,
  WALK_SPEED = 1450;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Obstacles share the actual 3D geometry, including open doorways and cutouts.
 * The body occupies 0–1.8m; low rugs and overhead fixtures are passable. */
export function walkWorld(level: WalkLevel): WalkWorld {
  const { geometry, bounds, origin } = sceneGeometry(level);
  const obstacles = geometry
    .filter(
      (o) =>
        ['wall', 'column', 'door', 'glass', 'frame'].includes(o.kind) &&
        o.y + o.height / 2 > 200 &&
        o.y - o.height / 2 < 1800,
    )
    .map((o) => ({ x: o.x, y: o.z, width: o.width, depth: o.depth, rotation: -o.rotation }));
  for (const o of level.furniture) {
    if (
      o.elevation >= 1800 ||
      o.elevation + o.height <= 200 ||
      ['curtain', 'art', 'shower-tray'].includes(getProduct(o.product)?.shape ?? '') ||
      o.product === 'rug'
    )
      continue;
    if (getProduct(o.product)?.mount === 'ceiling') continue;
    obstacles.push({ ...o, rotation: (o.rotation * Math.PI) / 180 });
  }
  return { bounds, origin, obstacles, rooms: detectRooms(level) };
}
export function walkClear(world: WalkWorld, p: Point, radius = WALK_RADIUS) {
  const b = world.bounds;
  if (
    p.x < b.x + radius ||
    p.y < b.y + radius ||
    p.x > b.x + b.width - radius ||
    p.y > b.y + b.height - radius
  )
    return false;
  return !world.obstacles.some((o) => {
    const dx = p.x - o.x,
      dy = p.y - o.y,
      c = Math.cos(o.rotation),
      s = Math.sin(o.rotation);
    const x = dx * c + dy * s,
      y = -dx * s + dy * c;
    return (
      Math.hypot(x - clamp(x, -o.width / 2, o.width / 2), y - clamp(y, -o.depth / 2, o.depth / 2)) <
      radius - 1e-5
    );
  });
}
export function walkSpawn(world: WalkWorld, anchor?: Point | null): Point | null {
  const candidates: Point[] = [];
  for (const room of world.rooms) {
    const xs = room.points.map((p) => p.x),
      ys = room.points.map((p) => p.y);
    const b = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      right: Math.max(...xs),
      bottom: Math.max(...ys),
    };
    const center = { x: (b.x + b.right) / 2, y: (b.y + b.bottom) / 2 };
    for (const p of [anchor, center])
      if (p && insideRoom(p, room.points) && walkClear(world, p)) candidates.push(p);
    const step = Math.max(250, Math.sqrt(((b.right - b.x) * (b.bottom - b.y)) / 2500));
    for (let x = b.x + 220; x < b.right; x += step)
      for (let y = b.y + 220; y < b.bottom; y += step) {
        const p = { x, y };
        if (insideRoom(p, room.points) && walkClear(world, p)) candidates.push(p);
      }
  }
  if (!world.rooms.length) {
    const b = world.bounds;
    for (let x = b.x + 220; x < b.x + b.width; x += 500)
      for (let y = b.y + 220; y < b.y + b.height; y += 500) {
        const p = { x, y };
        if (walkClear(world, p)) candidates.push(p);
      }
  }
  const a = anchor || { x: world.origin.x, y: world.origin.z };
  candidates.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
  return candidates[0] ?? null;
}
/** Substeps prevent thin-wall tunneling even when a frame is delayed. Slide on contact. */
export function walkMove(world: WalkWorld, position: Point, dx: number, dy: number) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 50));
  let p = { ...position };
  for (let i = 0; i < n; i++) {
    const both = { x: p.x + dx / n, y: p.y + dy / n };
    if (walkClear(world, both)) {
      p = both;
      continue;
    }
    const x = { x: both.x, y: p.y };
    if (walkClear(world, x)) p = x;
    const y = { x: p.x, y: both.y };
    if (walkClear(world, y)) p = y;
  }
  return p;
}
export function walkDelta(yaw: number, forward: number, strafe: number, seconds: number) {
  const n = Math.max(1, Math.hypot(forward, strafe)),
    d = (WALK_SPEED * Math.max(0, Math.min(0.1, seconds))) / n;
  return {
    x: (Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * d,
    y: (-Math.cos(yaw) * forward + Math.sin(yaw) * strafe) * d,
  };
}

/** A walkable route to a tapped spot, through doorways and around furniture.
 * When the spot itself is blocked, it ends at the closest place to stand. */
export function walkPath(world: WalkWorld, from: Point, to: Point, step = 150): Point[] {
  const { bounds: b } = world,
    nx = Math.ceil(b.width / step) + 1,
    ny = Math.ceil(b.height / step) + 1;
  if (nx * ny > 60000) step *= Math.sqrt((nx * ny) / 60000);
  const w = Math.ceil(b.width / step) + 1,
    h = Math.ceil(b.height / step) + 1,
    at = (k: number) => ({ x: b.x + (k % w) * step, y: b.y + Math.floor(k / w) * step }),
    clear = new Int8Array(w * h);
  const open = (k: number) => {
    if (!clear[k]) clear[k] = walkClear(world, at(k)) ? 1 : -1;
    return clear[k] > 0;
  };
  // A straight line needs no search.
  const visible = (p: Point, q: Point) => {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 25));
    for (let i = 1; i <= n; i++)
      if (!walkClear(world, { x: p.x + ((q.x - p.x) * i) / n, y: p.y + ((q.y - p.y) * i) / n }))
        return false;
    return true;
  };
  if (visible(from, to)) return [to];
  const cost = new Float32Array(w * h).fill(Infinity),
    parent = new Int32Array(w * h).fill(-1),
    done = new Uint8Array(w * h),
    buckets: number[][] = [[]];
  const push = (k: number, c: number) => {
    const i = Math.round(c * 2);
    (buckets[i] ??= []).push(k);
  };
  const sx = Math.round((from.x - b.x) / step),
    sy = Math.round((from.y - b.y) / step);
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const x = sx + i,
        y = sy + j,
        k = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || !open(k) || !visible(from, at(k))) continue;
      cost[k] = Math.hypot(i, j);
      push(k, cost[k]);
    }
  let best = -1,
    nearest = Math.hypot(to.x - from.x, to.y - from.y);
  for (let i = 0; i < buckets.length; i++)
    for (const k of buckets[i] ?? []) {
      if (done[k]) continue;
      done[k] = 1;
      const p = at(k),
        gap = Math.hypot(to.x - p.x, to.y - p.y);
      if (gap < nearest - 1) {
        nearest = gap;
        best = k;
      }
      const cx = k % w,
        cy = Math.floor(k / w);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx,
            y = cy + dy,
            m = y * w + x;
          if ((!dx && !dy) || x < 0 || y < 0 || x >= w || y >= h || done[m]) continue;
          const c = cost[k] + Math.hypot(dx, dy);
          if (c >= cost[m] || !open(m)) continue;
          cost[m] = c;
          parent[m] = k;
          push(m, c);
        }
    }
  if (best < 0) return [];
  const route: Point[] = [];
  for (let k = best; k >= 0; k = parent[k]) route.unshift(at(k));
  if (visible(route[route.length - 1], to)) route.push(to);
  // Pull the route straight wherever the next corner is already in sight.
  const out: Point[] = [];
  let here = from;
  for (let i = 0; i < route.length; ) {
    let j = route.length - 1;
    while (j > i && !visible(here, route[j])) j--;
    here = route[j];
    out.push(here);
    i = j + 1;
  }
  return out;
}
