import { expect, test } from 'vitest';
import { installInspectorEditor, previewData } from '../../src/ui/inspector-editor.mjs';
import type { PlanElement, Room } from '../../src/domain/domain-types';

test('universal editor exposes live diagrams and reuses controls for every supported kind', () => {
  const panel = document.createElement('aside');
  panel.id = 'test-inspector';
  const body = document.createElement('div');
  panel.append(body);
  document.body.append(panel);
  const editor = installInspectorEditor(panel, body);
  const point = { x: 100, y: 200 };
  const rect = { ...point, width: 1000, depth: 600, height: 900, rotation: 20 };
  const segment = { a: point, b: { x: 3100, y: 200 } };
  const opening = { wallId: 'w', offset: 1400, width: 800, height: 2000, sill: 0 };
  const cases: Array<[PlanElement | Room, string, string]> = [
    [{ id: 'w', kind: 'wall', ...segment, thickness: 200, height: 2800 }, 'Geometry', 'size'],
    [{ id: 'd', kind: 'door', ...opening, hinge: 'end', swing: -1 }, 'Door swing', 'swing'],
    [{ id: 'n', kind: 'window', ...opening, sill: 700 }, 'Elevation', 'elevation'],
    [{ id: 'c', kind: 'cutout', ...opening, shape: 'arch' }, 'Opening size', 'size'],
    [{ id: 'p', kind: 'column', ...rect }, 'Dimensions', 'size'],
    [
      {
        id: 'f',
        kind: 'furniture',
        ...rect,
        product: 'bed-double',
        name: 'Bed',
        material: 'fabric',
        color: '#bbaa99',
        elevation: 0,
      },
      'Dimensions',
      'size',
    ],
    [{ id: 'l', kind: 'label', ...point, name: 'Kitchen & dining' }, 'Room label', 'text'],
    [{ id: 'm', kind: 'dimension', ...segment }, 'Measurement', 'distance'],
    [
      {
        id: 'r',
        name: 'Room',
        points: [point, { x: 3100, y: 200 }, { x: 3100, y: 3200 }],
        area: 4500000,
      } as Room,
      'Room area',
      'area',
    ],
  ];
  for (const [value, section, tab] of cases) {
    body.querySelectorAll('.property-section').forEach((el) => el.remove());
    const field = document.createElement('section');
    field.className = 'property-section';
    field.dataset.editorSection = section;
    const input = document.createElement('input');
    input.value = '1';
    field.append(input);
    body.append(field);
    panel.dataset.editorKind = 'kind' in value ? value.kind : 'floor';
    panel.dataset.editorPreview = previewData(value, 'metric');
    editor.sync(true, value.id);
    expect(field.dataset.editorGroup).toBe(tab);
    expect(field.dataset.editorVisible).toBe('true');
    expect(field.firstElementChild).toBe(input);
    expect(panel.querySelector('.editor-preview svg')).not.toBeNull();
    editor.sync(false, value.id);
    expect(panel.querySelector<HTMLElement>('.editor-preview')!.hidden).toBe(true);
    editor.sync(true, value.id);
    expect(panel.querySelector<HTMLElement>('.editor-preview')!.hidden).toBe(false);
  }
  panel.remove();
});
