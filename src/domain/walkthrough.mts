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
