import type { Furniture } from '../domain/domain-types';
import { getProduct } from '../domain/furniture.mjs';
import { visualParts } from '../rendering/furniture-visuals.mjs';
import type { ResolvedAppearance } from './appearance.mjs';

const n = (value: number) => Number(value.toFixed(3));

/** Project the same catalogue geometry used by the 3D editor into a scale-accurate
 * orthographic symbol. Draw the lowest parts first; use a neutral architectural
 * palette, not the physical material, so labels and dimensions stay legible. */
export function planFurnitureSymbol(
  item: Furniture,
  appearance: ResolvedAppearance,
  stroke: number | string,
  label: string,
  escape: (value: string) => string,
  selected = false,
): string {
  const product = getProduct(item.product);
  const dark = appearance === 'dark';
  const base = dark ? '#3d3c38' : '#f9f8f5';
  const soft = dark ? '#4b4a44' : '#ece9e3';
  const line = dark ? '#b5b0a4' : '#72716b';
  const detail = dark ? '#5f5d55' : '#dedbd5';
  const parts = (
    product
      ? visualParts({ ...product, width: item.width, depth: item.depth, height: item.height })
      : []
  ).filter((p) => p.w > 0 && p.d > 0);
  const sorted = [...parts].sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2);
  const fill = (role: string) =>
    /leaf/.test(role)
      ? dark
        ? '#54664f'
        : '#c7d0bc'
      : /pillow|linen|cushion|seat/.test(role)
        ? soft
        : /metal|dark|seam|leg|screen|leaf/.test(role)
          ? detail
          : base;
  const shapes = sorted
    .map((p) => {
      const x = n(p.x * item.width),
        y = n(p.z * item.depth);
      const w = n(p.w * item.width),
        d = n(p.d * item.depth);
      const attrs = `data-symbol-part="" fill="${fill(p.role)}" stroke="${line}" stroke-width="${typeof stroke === 'number' ? stroke : 9}" style="stroke-width:${stroke}"`;
      return /sphere|cylinder|cone|disc|torus|leaf/.test(p.type)
        ? `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${d / 2}" ${attrs}/>`
        : `<rect x="${n(x - w / 2)}" y="${n(y - d / 2)}" width="${w}" height="${d}" rx="${/round|soft/.test(p.type) ? n(Math.min(w, d) * 0.12) : 0}" ${attrs}/>`;
    })
    .join('');
  const fallback = `<rect data-symbol-part="" x="${-item.width / 2}" y="${-item.depth / 2}" width="${item.width}" height="${item.depth}" fill="${base}" stroke="${line}" stroke-width="9"/>`;
  const clip = 'symbol-' + encodeURIComponent(item.id);
  // The whole footprint answers to a tap, including the gaps between parts.
  const hit = `<rect x="${-item.width / 2}" y="${-item.depth / 2}" width="${item.width}" height="${item.depth}" fill="${selected ? 'var(--accent)' : 'transparent'}" fill-opacity="${selected ? 0.16 : 0}" stroke="${selected ? 'var(--accent)' : 'none'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
  return `<g data-id="${escape(item.id)}"${selected ? ' data-selected="true"' : ''} style="cursor:${selected ? (item.locked ? 'default' : 'move') : 'pointer'}" data-furniture-id="${escape(item.id)}" opacity="${item.elevation > 1800 ? 0.35 : 1}" transform="translate(${item.x} ${item.y}) rotate(${item.rotation || 0})"><title>${escape(label)}</title><defs><clipPath id="${clip}"><rect x="${-item.width / 2}" y="${-item.depth / 2}" width="${item.width}" height="${item.depth}"/></clipPath></defs><g clip-path="url(#${clip})">${shapes || fallback}</g>${hit}</g>`;
}
