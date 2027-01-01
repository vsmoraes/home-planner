/** Pure screen-space geometry for the selected object's contour and the handles
 * placed around it. Kept free of Three.js and the DOM so it can be unit tested. */
export type ScreenXY = { x: number; y: number };
export type Area = { left: number; top: number; right: number; bottom: number };

/** Convex contour around projected corners, grown outwards by a few pixels. */
export function contour(points: ScreenXY[], grow = 7): ScreenXY[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o: ScreenXY, a: ScreenXY, b: ScreenXY) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: ScreenXY[]) => {
    const chain: ScreenXY[] = [];
    for (const p of list) {
      while (chain.length > 1 && turn(chain[chain.length - 2], chain[chain.length - 1], p) <= 0)
        chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  if (!hull.length) return [];
  const cx = hull.reduce((n, p) => n + p.x, 0) / hull.length,
    cy = hull.reduce((n, p) => n + p.y, 0) / hull.length;
  return hull.map((p) => pushOut(p, { x: cx, y: cy }, grow));
}
/** Move a point away from a centre by a fixed screen distance. */
export function pushOut(p: ScreenXY, centre: ScreenXY, distance: number): ScreenXY {
  const dx = p.x - centre.x,
    dy = p.y - centre.y,
    length = Math.hypot(dx, dy) || 1;
  return { x: p.x + (dx / length) * distance, y: p.y + (dy / length) * distance };
}
/** Keep every handle inside the usable area and at least one touch target apart. */
export function spreadHandles(points: ScreenXY[], area: Area, gap = 46): ScreenXY[] {
  const list = points.map((p) => ({ ...p }));
  const clamp = (n: number, min: number, max: number) =>
    Math.min(Math.max(min, max), Math.max(min, n));
  const contain = () => {
    for (const p of list) {
      p.x = clamp(p.x, area.left, area.right);
      p.y = clamp(p.y, area.top, area.bottom);
    }
  };
  for (let n = 0; n < 14; n++) {
    contain();
    for (let i = 0; i < list.length; i++)
      for (let j = 0; j < i; j++) {
        const a = list[i],
          b = list[j],
          dx = a.x - b.x || 0.1 * (i - j),
          dy = a.y - b.y,
          length = Math.hypot(dx, dy),
          missing = (gap - length) / 2;
        if (missing <= 0) continue;
        a.x += (dx / length) * missing;
        a.y += (dy / length) * missing;
        b.x -= (dx / length) * missing;
        b.y -= (dy / length) * missing;
      }
  }
  contain();
  return list;
}
export const svgPath = (points: ScreenXY[], closed = false) =>
  points.length
    ? 'M' + points.map((p) => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('L') + (closed ? 'Z' : '')
    : '';
