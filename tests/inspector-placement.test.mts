import { describe, expect, test } from 'vitest';
import {
  attachedPlacement,
  normalizedAnchor,
  anchoredPlacement,
} from '../src/ui/inspector-placement.mjs';
import { sectionTab, previewData } from '../src/ui/inspector-editor.mjs';
import type { Wall } from '../src/domain/domain-types';

describe('attached selection inspector', () => {
  const area = { left: 8, top: 60, right: 382, bottom: 720 };
  test('rests beside a wall without covering its footprint', () => {
    const wall = { left: 30, top: 310, right: 360, bottom: 320 };
    expect(attachedPlacement(wall, area, 230, 50)).toMatchObject({
      left: 80,
      top: 250,
      edge: 'bottom',
    });
  });
  test('places below near the top edge and clamps to the reachable area', () => {
    const result = attachedPlacement({ left: 10, top: 62, right: 50, bottom: 74 }, area, 230, 50)!;
    expect(result.left).toBeGreaterThanOrEqual(area.left);
    expect(result.top).toBeGreaterThanOrEqual(area.top);
    expect(result.top + 50).toBeLessThanOrEqual(area.bottom);
    expect(result.left + 230).toBeLessThanOrEqual(area.right);
  });
  test('returns a fallback signal when the selected item is offscreen', () => {
    expect(
      attachedPlacement({ left: 500, top: 100, right: 600, bottom: 150 }, area, 230, 50),
    ).toBeNull();
  });
  test('manual placement preserves its dropped position and scales with the viewport', () => {
    const anchor = normalizedAnchor(area, 230, 50, 73, 230);
    const dropped = anchoredPlacement(area, 230, 50, anchor);
    expect(dropped.left).toBeCloseTo(73);
    expect(dropped.top).toBeCloseTo(230);
    expect(dropped.edge).toBe('top');
    const wide = { ...area, right: 830 };
    const rotated = anchoredPlacement(wide, 230, 50, anchor);
    expect(rotated.left).toBeGreaterThan(73);
    expect(rotated.left + 230).toBeLessThanOrEqual(wide.right);
    expect(normalizedAnchor(area, 230, 50, 10, 660)).toEqual({ x: 0, y: 1 });
  });
  test('classifies real property sections and measures live wall data', () => {
    expect(sectionTab('Geometry', 'wall')).toBe('size');
    expect(sectionTab('Opening size', 'window')).toBe('size');
    expect(sectionTab('Door swing', 'door')).toBe('swing');
    expect(sectionTab('Material', 'furniture')).toBe('appearance');
    expect(sectionTab('Wall defaults', 'project')).toBe('defaults');
    expect(sectionTab('Plan summary', 'project')).toBe('summary');
    const wall = {
      kind: 'wall',
      a: { x: 0, y: 0 },
      b: { x: 3000, y: 0 },
      height: 2600,
      thickness: 200,
    } as Wall;
    expect(JSON.parse(previewData(wall, 'metric', 2800))).toMatchObject({
      kind: 'wall',
      w: 2800,
      h: 2600,
      d: 200,
    });
  });
});
