import type { Furniture, Level, Point } from './domain-types';
import { label, wall } from './model.mjs';
import { furniturePatch } from './furniture.mjs';
import {
  groupIds,
  precisionMove,
  rotationPatches,
  selectedFurniture,
} from './precision-design.mjs';

/** Four joined walls whose inner faces enclose exactly width × depth. */
export function rectangleRoom(
  { x, y }: Point,
  width: number,
  depth: number,
  { thickness, height, name = 'Room' }: { thickness: number; height: number; name?: string },
) {
  const t = thickness / 2,
    left = x - t,
    top = y - t,
    right = x + width + t,
    bottom = y + depth + t;
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  return {
    walls: corners.map((a, i) => wall({ ...a }, { ...corners[(i + 1) % 4] }, thickness, height)),
    label: label({ x: x + width / 2, y: y + depth / 2 }, name),
  };
}

/** Everything that travels with an object: itself, or the whole group. */
export const travellingWith = (level: Level, id: string) =>
  selectedFurniture(level, groupIds(level, id));

/** Move an object, with its group, using the same magnets as the 3D editor.
 * Positions are always derived from the originals, so a drag never drifts. */
export function dragFurniture(
  level: Level,
  original: Furniture,
  originals: Furniture[],
  delta: Point,
  options: { step: number; magnet: boolean },
): Map<string, Point> {
  if (originals.some((o) => o.locked)) return new Map();
  const { patch } = precisionMove(level, original, original.x + delta.x, original.y + delta.y, {
    ...options,
    exclude: originals.map((o) => o.id),
  });
  const dx = patch.x - original.x,
    dy = patch.y - original.y;
  return new Map(originals.map((o) => [o.id, { x: o.x + dx, y: o.y + dy }]));
}

/** Patches for one edited value. A group turns and moves as one; its size is
 * edited object by object, so those keys return null. */
export function editFurniture(
  level: Level,
  id: string,
  patch: Partial<Furniture>,
): Furniture[] | null {
  const members = travellingWith(level, id),
    object = members.find((o) => o.id === id);
  if (!object || members.some((o) => o.locked)) return null;
  if (members.length === 1) {
    const next = furniturePatch(object, patch);
    return next ? [next] : null;
  }
  const keys = Object.keys(patch);
  if (keys.every((k) => k === 'x' || k === 'y')) {
    const dx = (patch.x ?? object.x) - object.x,
      dy = (patch.y ?? object.y) - object.y;
    return members.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy }));
  }
  if (keys.length === 1 && patch.rotation !== undefined) {
    const turned = rotationPatches(members, patch.rotation - object.rotation);
    return members.map((o) => ({ ...o, ...turned.find((p) => p.id === o.id) }));
  }
  return null;
}

/** Lowest first: a lamp draws over the table below it, a table over its rug. */
export const stackingOrder = (items: readonly Furniture[]) =>
  [...items].sort((a, b) => a.elevation + a.height - b.elevation - b.height);

/** The next element when stepping through the plan from the keyboard. */
export function stepElement(ids: readonly string[], current: string | null, direction: 1 | -1) {
  if (!ids.length) return null;
  const at = current ? ids.indexOf(current) : -1;
  if (at < 0) return ids[direction > 0 ? 0 : ids.length - 1];
  return ids[(at + direction + ids.length) % ids.length];
}
