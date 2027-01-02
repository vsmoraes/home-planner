import { describe, expect, it } from 'vitest';
import * as M from '../src/domain/model.mjs';
import { CATALOG, createFurniture } from '../src/domain/furniture.mjs';
import { detectRooms } from '../src/domain/interior.mjs';
import {
  dragFurniture,
  editFurniture,
  rectangleRoom,
  stackingOrder,
  stepElement,
  travellingWith,
} from '../src/domain/plan-edit.mjs';

const product = (id: string) => CATALOG.find((p) => p.id === id)!;
function furnished() {
  const level = M.blank().levels[0];
  const room = rectangleRoom({ x: 0, y: 0 }, 5000, 4000, { thickness: 150, height: 2700 });
  level.walls.push(...room.walls);
  level.labels.push(room.label);
  level.furniture.push(
    createFurniture(product('bed-double'), 2500, 2000, 'bed'),
    createFurniture(product('dining-chair'), 800, 800, 'chair'),
  );
  return level;
}

describe('rectangular room', () => {
  it('encloses exactly the requested clear size and is a valid plan', () => {
    const project = M.blank();
    const room = rectangleRoom({ x: 100, y: -50 }, 4000, 3000, {
      thickness: 200,
      height: 2600,
      name: 'Studio',
    });
    project.levels[0].walls.push(...room.walls);
    project.levels[0].labels.push(room.label);
    const rooms = detectRooms(project.levels[0]);
    expect(rooms).toHaveLength(1);
    expect(rooms[0].area / 1e6).toBeCloseTo(12, 3);
    expect(rooms[0].name).toBe('Studio');
    const xs = rooms[0].points.map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([100, 4100]);
    expect(() => M.validateProject(JSON.parse(JSON.stringify(project)))).not.toThrow();
  });
});

describe('furniture on the plan', () => {
  const free = { step: 10, magnet: false };
  it('moves an object by the pointer travel and snaps it to a wall with magnets', () => {
    const level = furnished(),
      bed = level.furniture[0];
    expect(dragFurniture(level, bed, [bed], { x: 300, y: -200 }, free).get('bed')).toEqual({
      x: 2800,
      y: 1800,
    });
    const at = dragFurniture(
      level,
      bed,
      [bed],
      { x: -(2500 - bed.width / 2) + 40, y: 0 },
      { step: 10, magnet: true },
    ).get('bed')!;
    expect(at.x).toBeCloseTo(bed.width / 2, 1);
  });
  it('carries a group and refuses to move anything locked', () => {
    const level = furnished();
    level.furniture.forEach((f) => (f.groupId = 'g'));
    const [bed, chair] = level.furniture,
      members = travellingWith(level, 'bed');
    expect(members).toHaveLength(2);
    const moved = dragFurniture(level, bed, members, { x: 100, y: 50 }, free);
    expect(moved.get('chair')).toEqual({ x: chair.x + 100, y: chair.y + 50 });
    chair.locked = true;
    expect(dragFurniture(level, bed, travellingWith(level, 'bed'), { x: 1, y: 1 }, free).size).toBe(
      0,
    );
    expect(editFurniture(level, 'bed', { x: 0 })).toBeNull();
  });
  it('edits one object freely and a group only as a whole', () => {
    const level = furnished();
    expect(editFurniture(level, 'bed', { width: 1800 })?.[0].width).toBe(1800);
    expect(editFurniture(level, 'missing', { x: 1 })).toBeNull();
    level.furniture.forEach((f) => (f.groupId = 'g'));
    expect(editFurniture(level, 'bed', { width: 1800 })).toBeNull();
    const shifted = editFurniture(level, 'bed', { x: 2600 })!;
    expect(shifted.map((f) => f.x)).toEqual([2600, 900]);
    const turned = editFurniture(level, 'bed', { rotation: 90 })!;
    expect(turned.map((f) => f.rotation)).toEqual([90, 90]);
    expect(Math.hypot(turned[0].x - turned[1].x, turned[0].y - turned[1].y)).toBeCloseTo(
      Math.hypot(2500 - 800, 2000 - 800),
      3,
    );
  });
  it('draws low objects first and leaves the plan in its stored order', () => {
    const level = furnished();
    level.furniture[0].elevation = 2000;
    expect(stackingOrder(level.furniture).map((f) => f.id)).toEqual(['chair', 'bed']);
    expect(level.furniture.map((f) => f.id)).toEqual(['bed', 'chair']);
  });
});

describe('stepping through the plan', () => {
  it('wraps in both directions and recovers from a deleted selection', () => {
    const ids = ['a', 'b', 'c'];
    expect(stepElement(ids, null, 1)).toBe('a');
    expect(stepElement(ids, null, -1)).toBe('c');
    expect(stepElement(ids, 'c', 1)).toBe('a');
    expect(stepElement(ids, 'a', -1)).toBe('c');
    expect(stepElement(ids, 'gone', 1)).toBe('a');
    expect(stepElement([], 'a', 1)).toBeNull();
  });
});
