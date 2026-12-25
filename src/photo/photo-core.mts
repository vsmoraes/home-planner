import type { Point } from '../domain/domain-types';
import type { WalkLevel } from '../domain/walkthrough.mjs';
import { walkWorld, walkSpawn, walkClear } from '../domain/walkthrough.mjs';
import { sceneGeometry } from '../domain/geometry3d.mjs';
import { containsPoint } from '../domain/interior.mjs';
export const PHOTO_SESSION = 'home-planner.photo-session.v1';
export function photoProfile({ coarse = false, memory = 8, cores = 8 } = {}) {
  const low = coarse && (memory <= 3 || cores <= 4);
  return low
    ? {
        name: 'economy' as const,
        maxEdge: 960,
        samples: 4,
        shadow: 512,
        textureSize: 384,
        concurrency: 1,
        physical: true,
      }
    : coarse
      ? {
          name: 'mobile' as const,
          maxEdge: 1600,
          samples: 8,
          shadow: 1024,
          textureSize: 512,
          concurrency: 2,
          physical: true,
        }
      : {
          name: 'desktop' as const,
          maxEdge: 2560,
          samples: 16,
          shadow: 2048,
          textureSize: 1024,
          concurrency: 3,
          physical: true,
        };
}
export function photoSize(edge: unknown, ratio: string, profile: { maxEdge: number }) {
  const ratios: Record<string, [number, number]> = {
      landscape: [16, 9],
      square: [1, 1],
      portrait: [4, 5],
    },
    [w, h] = ratios[ratio] || ratios.landscape;
  const n = Math.max(320, Math.min(profile.maxEdge, Number(edge) || 960));
  return {
    width: Math.round((n * w) / Math.max(w, h)),
    height: Math.round((n * h) / Math.max(w, h)),
  };
}
export function photoCamera(level: WalkLevel, roomId: string, corner = 0) {
  const world = walkWorld(level),
    room = world.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const xs = room.points.map((p) => p.x),
    ys = room.points.map((p) => p.y),
    minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const target = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const corners = [
    { x: minX + 220, y: minY + 220 },
    { x: maxX - 220, y: minY + 220 },
    { x: maxX - 220, y: maxY - 220 },
    { x: minX + 220, y: maxY - 220 },
  ];
  const anchor = corners[((corner % 4) + 4) % 4],
    fallback = walkSpawn({ ...world, rooms: [room] }, anchor);
  if (!fallback || !containsPoint(room.points, fallback)) return null;
  // Choose a clear viewpoint near the requested corner, not merely the nearest
  // navigable floor point. Score the actual eye-height wall/door/furniture rays.
  const obstacles = sceneGeometry(level)
    .geometry.filter(
      (b) => b.y - b.height / 2 < 1600 && b.y + b.height / 2 > 1600 && b.kind !== 'glass',
    )
    .map((b) => ({ x: b.x, y: b.z, w: b.width, d: b.depth, a: -b.rotation }));
  for (const o of level.furniture)
    if (o.elevation < 1600 && o.elevation + o.height > 1600)
      obstacles.push({ x: o.x, y: o.y, w: o.width, d: o.depth, a: (o.rotation * Math.PI) / 180 });
  function ray(p: Point, a: number) {
    let nearest = 10000;
    for (const o of obstacles) {
      const co = Math.cos(o.a),
        si = Math.sin(o.a),
        x = p.x - o.x,
        y = p.y - o.y,
        px = x * co + y * si,
        py = -x * si + y * co,
        dx = Math.sin(a) * co - Math.cos(a) * si,
        dy = -Math.sin(a) * si - Math.cos(a) * co;
      let lo = 0,
        hi = nearest;
      for (const [v, d, half] of [
        [px, dx, o.w / 2],
        [py, dy, o.d / 2],
      ]) {
        if (Math.abs(d) < 1e-8) {
          if (Math.abs(v) > half) {
            hi = -1;
            break;
          }
        } else {
          let t0 = (-half - v) / d,
            t1 = (half - v) / d;
          if (t0 > t1) [t0, t1] = [t1, t0];
          lo = Math.max(lo, t0);
          hi = Math.min(hi, t1);
        }
      }
      if (hi >= lo) nearest = Math.min(nearest, lo);
    }
    return nearest;
  }
  let best: { p: Point; yaw: number; score: number } | null = null;
  const step = Math.max(250, Math.sqrt(((maxX - minX) * (maxY - minY)) / 500));
  const candidates = [fallback];
  for (let x = minX + 240; x < maxX; x += step)
    for (let y = minY + 240; y < maxY; y += step) {
      const p = { x, y };
      if (containsPoint(room.points, p) && walkClear(world, p, 220)) candidates.push(p);
    }
  for (const p of candidates) {
    const base = Math.atan2(target.x - p.x, -(target.y - p.y));
    for (const delta of [0, -0.45, 0.45]) {
      const yaw = base + delta,
        d0 = ray(p, yaw),
        d1 = ray(p, yaw - 0.38),
        d2 = ray(p, yaw + 0.38),
        score =
          Math.min(d0, 4500) * 0.5 +
          Math.min(d1, d2, 3500) * 0.4 -
          Math.hypot(p.x - anchor.x, p.y - anchor.y) * 0.32 -
          Math.abs(delta) * 130;
      if (!best || score > best.score) best = { p, yaw, score };
    }
  }
  if (!best) return null;
  const { p, yaw } = best;
  return {
    position: [(p.x - world.origin.x) / 1000, 1.6, (p.y - world.origin.z) / 1000],
    yaw,
    roomId,
  };
}
export function sampleOffset(i: number, n: number) {
  const angle = i * 2.399963229728653,
    r = Math.sqrt((i + 0.5) / n);
  return [Math.cos(angle) * r, Math.sin(angle) * r];
}
export function safePhotoFilename(name: unknown) {
  return (
    (String(name || 'Home Planner')
      .replace(/[^\p{L}\p{N}_. -]/gu, '-')
      .trim()
      .slice(0, 70) || 'Home Planner') + '-photo.png'
  );
}
export function validCamera(
  p: unknown,
): p is { position: number[]; target: number[]; fov: number } {
  return (
    !!p &&
    typeof p === 'object' &&
    'position' in p &&
    'target' in p &&
    'fov' in p &&
    Array.isArray(p.position) &&
    p.position.length === 3 &&
    p.position.every(Number.isFinite) &&
    Array.isArray(p.target) &&
    p.target.length === 3 &&
    p.target.every(Number.isFinite) &&
    Number.isFinite(p.fov)
  );
}
