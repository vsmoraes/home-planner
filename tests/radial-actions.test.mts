import { describe, expect, test } from 'vitest';
import { chooseRadialLayout } from '../src/ui/radial-actions.mjs';

describe('object action radial layout', () => {
  for (const [width, height] of [
    [320, 586],
    [390, 790],
    [844, 336],
  ]) {
    test(`keeps symmetric arcs reachable in ${width} × ${height}`, () => {
      for (const [x, y] of [
        [10, 10],
        [width - 10, 10],
        [10, height - 10],
        [width - 10, height - 10],
        [width / 2, height / 2],
      ]) {
        const { anchor, inner, outer, start, fallback } = chooseRadialLayout(
          { left: x - 40, top: y - 70, right: x + 40, bottom: y + 70 },
          width,
          height,
        );
        expect(anchor.x).toBeGreaterThanOrEqual(23);
        expect(anchor.y).toBeGreaterThanOrEqual(23);
        expect(anchor.x).toBeLessThanOrEqual(width - 23);
        expect(anchor.y).toBeLessThanOrEqual(height - 23);
        if (!fallback) {
          expect(outer - inner).toBeGreaterThan(44);
          for (let n = 0; n <= 24; n++) {
            const a = start + (n * Math.PI) / 24;
            for (const r of [inner, outer]) {
              expect(anchor.x + r * Math.cos(a)).toBeGreaterThanOrEqual(7 - 0.001);
              expect(anchor.y + r * Math.sin(a)).toBeGreaterThanOrEqual(7 - 0.001);
              expect(anchor.x + r * Math.cos(a)).toBeLessThanOrEqual(width - 7 + 0.001);
              expect(anchor.y + r * Math.sin(a)).toBeLessThanOrEqual(height - 7 + 0.001);
            }
          }
        }
      }
    });
  }
});
