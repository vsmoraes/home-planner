import { describe, expect, test } from 'vitest';
import { sectionTab, previewData } from '../src/ui/inspector-editor.mjs';
import type { Wall } from '../src/domain/domain-types';

describe('inspector sections', () => {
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
