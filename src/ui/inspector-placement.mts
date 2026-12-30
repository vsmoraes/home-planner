export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Placement {
  left: number;
  top: number;
  edge: 'top' | 'bottom';
}
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(Math.max(min, max), v));
/** Choose the nearest available edge, avoiding the selected footprint first,
 * then minimizing clipping and displacement. Even wide walls and offscreen
 * selections have a bounded, reachable screen-space fallback. */
export function attachedPlacement(
  selection: Bounds,
  area: Bounds,
  width: number,
  height: number,
  margin = 10,
): Placement | null {
  if (
    selection.right < area.left ||
    selection.left > area.right ||
    selection.bottom < area.top ||
    selection.top > area.bottom
  )
    return null;
  const s = {
    left: clamp(selection.left, area.left, area.right),
    right: clamp(selection.right, area.left, area.right),
    top: clamp(selection.top, area.top, area.bottom),
    bottom: clamp(selection.bottom, area.top, area.bottom),
  };
  const cx = (s.left + s.right) / 2,
    cy = (s.top + s.bottom) / 2;
  const candidates = [
    { left: cx - width / 2, top: s.top - height - margin, edge: 'bottom' as const },
    { left: cx - width / 2, top: s.bottom + margin, edge: 'top' as const },
    { left: s.right + margin, top: cy - height / 2, edge: 'top' as const },
    { left: s.left - width - margin, top: cy - height / 2, edge: 'top' as const },
  ];
  const score = (c: Placement) => {
    const x = clamp(c.left, area.left, area.right - width),
      y = clamp(c.top, area.top, area.bottom - height);
    const overlap =
      Math.max(0, Math.min(x + width, s.right) - Math.max(x, s.left)) *
      Math.max(0, Math.min(y + height, s.bottom) - Math.max(y, s.top));
    const shift = Math.hypot(x - c.left, y - c.top);
    return {
      left: x,
      top: y,
      edge: c.edge,
      cost: overlap * 10 + shift + Math.hypot(x + width / 2 - cx, y + height / 2 - cy) * 0.02,
    };
  };
  return candidates.map(score).sort((a, b) => a.cost - b.cost)[0];
}
