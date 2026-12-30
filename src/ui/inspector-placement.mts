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

/** Store the resting position in available canvas coordinates rather than
 * snapping to a faraway corner. Near-edge drops still align cleanly. */
export function normalizedAnchor(
  area: Bounds,
  width: number,
  height: number,
  left: number,
  top: number,
) {
  const ratio = (pos: number, start: number, span: number) => {
    if (span <= 0 || pos - start <= 12) return 0;
    if (start + span - pos <= 12) return 1;
    return clamp((pos - start) / span, 0, 1);
  };
  return {
    x: ratio(left, area.left, area.right - area.left - width),
    y: ratio(top, area.top, area.bottom - area.top - height),
  };
}
export function anchoredPlacement(
  area: Bounds,
  width: number,
  height: number,
  anchor: { x: number; y: number },
): Placement {
  return {
    left: area.left + clamp(anchor.x, 0, 1) * Math.max(0, area.right - area.left - width),
    top: area.top + clamp(anchor.y, 0, 1) * Math.max(0, area.bottom - area.top - height),
    edge: anchor.y > 0.5 ? 'bottom' : 'top',
  };
}
