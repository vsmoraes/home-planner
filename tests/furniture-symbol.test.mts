import { describe, expect, it } from 'vitest';
import { CATALOG, createFurniture } from '../src/domain/furniture.mjs';
import { planFurnitureSymbol } from '../src/ui/furniture-symbol.mjs';

describe('architectural furniture silhouettes', () => {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  it('covers every catalogue entry without changing its dimensions or placement', () => {
    for (const product of CATALOG) {
      const item = { ...createFurniture(product, 1200, 3400, product.id), rotation: 45 };
      const before = JSON.stringify(item);
      const svg = planFurnitureSymbol(item, 'light', 9, item.name, escape);
      expect(svg).toContain('translate(1200 3400) rotate(45)');
      expect(svg).toContain('data-symbol-part');
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      expect(JSON.stringify(item)).toBe(before);
    }
  });
  it('uses a neutral symbol when an older custom object has no catalogue definition', () => {
    const item = { ...createFurniture(CATALOG[0], 0, 0, 'legacy'), product: 'unknown' };
    expect(planFurnitureSymbol(item, 'dark', 9, '<old>', escape)).toContain('&lt;old>');
  });
  it('marks the selected object and keeps its whole footprint tappable', () => {
    const item = createFurniture(CATALOG[0], 0, 0, 'bed');
    const plain = planFurnitureSymbol(item, 'light', 9, 'Bed', escape);
    const chosen = planFurnitureSymbol(item, 'light', 9, 'Bed', escape, true);
    expect(plain).toContain('data-id="bed"');
    expect(plain).not.toContain('pointer-events="none"');
    expect(plain).not.toContain('data-selected');
    expect(chosen).toContain('data-selected="true"');
  });
});
