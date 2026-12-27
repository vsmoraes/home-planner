import type { Segment, RoomWall, CameraDirection } from '../domain/domain-types';
interface Wall extends Segment {
  id: string;
}
interface CutawayWall {
  id: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
  outward: number;
}
/** View-only cutaway. Uses camera direction rather than position, so panning
 * never changes the walls that are hidden. Coordinates are plan millimetres. */
export function cutawayWalls(
  walls: Wall[],
  rooms: { walls: RoomWall[] }[],
  origin: { x: number; z: number },
): CutawayWall[] {
  const sides = new Map<string, Set<RoomWall['side']>>();
  for (const room of rooms)
    for (const { wallId, side } of room.walls) {
      if (!sides.has(wallId)) sides.set(wallId, new Set());
      sides.get(wallId)?.add(side);
    }
  return walls.flatMap((w) => {
    const dx = w.b.x - w.a.x,
      dz = w.b.y - w.a.y,
      len = Math.hypot(dx, dz);
    if (!len) return [];
    const x = (w.a.x + w.b.x) / 2 - origin.x,
      z = (w.a.y + w.b.y) / 2 - origin.z;
    const nx = -dz / len,
      nz = dx / len,
      faces = sides.get(w.id);
    // Positive-area room cycles have their interior on the left.
    const outward = faces?.size === 1 ? (faces.has('left') ? -1 : 1) : 0;
    return [{ id: w.id, x, z, nx, nz, outward }];
  });
}
export function hiddenWalls(
  walls: CutawayWall[],
  direction: CameraDirection,
  { enabled = true, keep = null }: { enabled?: boolean; keep?: string | null } = {},
): Set<string> {
  const horizontal = Math.hypot(direction.x, direction.z);
  // Near-vertical views show the actual full plan.
  if (!enabled || horizontal < 1e-8 || horizontal / Math.hypot(horizontal, direction.y) < 0.35)
    return new Set();
  const vx = direction.x / horizontal,
    vz = direction.z / horizontal;
  const depth = Math.max(0, ...walls.map((w) => Math.abs(w.x * vx + w.z * vz)));
  return new Set(
    walls
      .filter((w) => {
        if (w.id === keep) return false;
        const facing = w.nx * vx + w.nz * vz;
        if (w.outward) return facing * w.outward > 0.18;
        // Internal / open-plan partitions in the foreground may also obscure objects.
        return Math.abs(facing) > 0.25 && w.x * vx + w.z * vz > -depth * 0.18;
      })
      .map((w) => w.id),
  );
}
