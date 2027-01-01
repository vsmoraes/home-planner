import { expect, it } from 'vitest';
import { createFurniture, getProduct } from '../src/domain/furniture.mjs';
import { furnishedSample } from '../src/domain/model.mjs';
// Sampled between the planner's own checks, hence 5 mm of tolerance.
import { walkClear, walkPath, walkSpawn, walkWorld } from '../src/domain/walkthrough.mjs';
const world = walkWorld(furnishedSample().levels[0]);
const clearRoute = (from: { x: number; y: number }, path: { x: number; y: number }[]) => {
  let here = from;
  for (const next of path) {
    const n = Math.ceil(Math.hypot(next.x - here.x, next.y - here.y) / 50) || 1;
    for (let i = 1; i <= n; i++)
      if (
        !walkClear(
          world,
          {
            x: here.x + ((next.x - here.x) * i) / n,
            y: here.y + ((next.y - here.y) * i) / n,
          },
          155,
        )
      )
        return false;
    here = next;
  }
  return true;
};
it('finds a route from the living room to every other room without crossing anything', () => {
  const room = (name: string) =>
    world.rooms.find((r) => (r as unknown as { name: string }).name.startsWith(name))!;
  const start = walkSpawn({ ...world, rooms: [room('Living')] })!;
  for (const name of ['Primary', 'Home office', 'Laundry']) {
    const { points } = room(name),
      middle = {
        x: points.reduce((n, p) => n + p.x, 0) / points.length,
        y: points.reduce((n, p) => n + p.y, 0) / points.length,
      },
      goal = walkSpawn({ ...world, rooms: [room(name)] }, middle)!,
      path = walkPath(world, start, goal),
      end = path[path.length - 1];
    expect(path.length, name).toBeGreaterThan(1);
    expect(Math.hypot(end.x - goal.x, end.y - goal.y), name).toBeLessThan(200);
    expect(clearRoute(start, path), name).toBe(true);
  }
});
it('stops beside a blocked spot and never leaves the home', () => {
  const start = walkSpawn(world)!;
  for (const target of [
    { x: 1800, y: 600 },
    { x: -50000, y: 1000 },
  ]) {
    const path = walkPath(world, start, target);
    expect(path.every((p) => walkClear(world, p))).toBe(true);
    expect(clearRoute(start, path)).toBe(true);
  }
});
it('lets you walk past any curtain, including contributed ones', () => {
  const level = furnishedSample().levels[0],
    count = walkWorld(level).obstacles.length;
  level.furniture.push(createFurniture(getProduct('curtain-pair')!, 2000, 3000, 'extra'));
  expect(walkWorld(level).obstacles).toHaveLength(count);
});
