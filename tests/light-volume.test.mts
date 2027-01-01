import { describe, expect, it } from 'vitest';
import {
  bakeLight,
  brightnessAt,
  irradiance,
  type LightScene,
} from '../src/domain/light-volume.mjs';
// Two 4 x 4 m rooms side by side. Only the left one has a window.
const wall = (x: number, z: number, width: number, rotation = 0, y = 1.35, height = 2.7) => ({
  x,
  y,
  z,
  width,
  height,
  depth: 0.15,
  rotation,
  color: [0.8, 0.8, 0.8] as [number, number, number],
});
const room = (x: number) => ({
  points: [
    { x, y: 0 },
    { x: x + 4, y: 0 },
    { x: x + 4, y: 4 },
    { x, y: 4 },
  ],
  height: 2.7,
  color: [0.5, 0.4, 0.3] as [number, number, number],
});
const scene = (): LightScene => ({
  rooms: [room(0), room(4)],
  boxes: [
    wall(4, 0, 8),
    wall(4, 4, 8),
    wall(4, 2, 4, Math.PI / 2),
    wall(8, 2, 4, Math.PI / 2),
    wall(0, 0.5, 1, Math.PI / 2),
    wall(0, 3.5, 1, Math.PI / 2),
    wall(0, 2, 2, Math.PI / 2, 0.45, 0.9),
    wall(0, 2, 2, Math.PI / 2, 2.4, 0.6),
  ],
  portals: [{ x: 0, y: 1.5, z: 2, width: 2, height: 1.2, rotation: Math.PI / 2 }],
  lamps: [],
  sun: [-0.8, 0.6, 0],
  sunColor: [9, 8, 6],
  sky: [2.5, 2.9, 3.4],
  roof: true,
});
describe('bounced light', () => {
  it('is brightest at the window and does not pass a closed wall', () => {
    const v = bakeLight(scene(), { rays: 48 })!;
    const near = brightnessAt(v, 0.6, 1.5, 2),
      far = brightnessAt(v, 3.5, 1.5, 2),
      next = brightnessAt(v, 6, 1.5, 2);
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
    expect(next).toBeLessThan(far * 0.02);
  });
  it('keeps lamp light in its room', () => {
    const s = { ...scene(), sky: [0, 0, 0], sunColor: [0, 0, 0] } as LightScene;
    s.lamps = [{ x: 6, y: 2, z: 2, power: [5, 4, 3] }];
    const v = bakeLight(s, { rays: 48 })!;
    expect(brightnessAt(v, 6, 1.2, 2)).toBeGreaterThan(0.1);
    expect(brightnessAt(v, 2, 1.2, 2)).toBeLessThan(0.01);
  });
  it('never turns negative and needs a room', () => {
    expect(irradiance(1, 2, 0, 0, [-1, 0, 0])).toBeGreaterThanOrEqual(0);
    expect(bakeLight({ ...scene(), rooms: [] })).toBeNull();
  });
});
