import { expect, test } from 'vitest';
import { contour, pushOut, spreadHandles, svgPath } from '../src/ui/selection-outline.mjs';
import { chipProperties } from '../src/ui/property-panel.mjs';

test('the contour wraps every projected corner with an even margin', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  const hull = contour([...square, { x: 50, y: 50 }, { x: 20, y: 70 }], 7);
  expect(hull).toHaveLength(4);
  for (const p of hull)
    expect(Math.hypot(p.x - 50, p.y - 50)).toBeCloseTo(Math.hypot(50, 50) + 7, 5);
  expect(contour([])).toEqual([]);
  expect(svgPath(square, true)).toBe('M0.0 0.0L100.0 0.0L100.0 100.0L0.0 100.0Z');
  expect(svgPath([])).toBe('');
});

test('handles stay reachable and a touch target apart, even on a tiny object', () => {
  const area = { left: 26, top: 80, right: 364, bottom: 500 };
  const crowded = [
    { x: 200, y: 200 },
    { x: 201, y: 200 },
    { x: 200, y: 203 },
    { x: 199, y: 198 },
  ];
  const spread = spreadHandles(crowded, area);
  for (let i = 0; i < spread.length; i++)
    for (let j = 0; j < i; j++)
      expect(Math.hypot(spread[i].x - spread[j].x, spread[i].y - spread[j].y)).toBeGreaterThan(44);
  const outside = spreadHandles([{ x: -50, y: 900 }], area)[0];
  expect(outside).toEqual({ x: 26, y: 500 });
  expect(pushOut({ x: 10, y: 0 }, { x: 0, y: 0 }, 5)).toEqual({ x: 15, y: 0 });
});

test('quick properties follow one order in both views', () => {
  const keys = (list: string[]) => chipProperties(list.map((key) => ({ key }))).map((p) => p.key);
  expect(
    keys([
      'furniture-x',
      'furniture-y',
      'furniture-rotation',
      'furniture-width',
      'furniture-depth',
      'furniture-height',
      'group:furniture-material',
      'group:furniture-color',
    ]),
  ).toEqual([
    'furniture-x',
    'furniture-y',
    'furniture-width',
    'furniture-depth',
    'furniture-height',
    'furniture-rotation',
    'group:furniture-material',
    'group:furniture-color',
  ]);
  expect(keys(['f-ax', 'f-height', 'f-thickness', 'f-clearLength'])).toEqual([
    'f-clearLength',
    'f-thickness',
    'f-height',
    'f-ax',
  ]);
});
