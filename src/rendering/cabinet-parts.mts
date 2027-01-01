import type { CabinetCell, CabinetLayout, FurniturePart, Product } from '../domain/domain-types';

// Real construction sizes in millimetres. They stay constant when a module is
// resized, so a wider cabinet gets wider fronts instead of thicker boards.
const BOARD = 18,
  FRONT = 20,
  GAP = 4,
  BACK = 8,
  RAIL = 25;
/** Depth of each arm of an L-shaped corner module. */
export const cornerArm = (layout: CabinetLayout, width: number, depth: number) =>
  Math.min(layout.corner ?? 0, width - 100, depth - 100);

/** Boards, fronts and fittings of a modular wardrobe or kitchen unit, as
 * normalized parts inside the object's own millimetre envelope. */
export function cabinetParts(product: Product & { layout: CabinetLayout }): FurniturePart[] {
  const { layout, width: W, depth: D, height: H } = product;
  const parts: FurniturePart[] = [];
  // x from the left side, y from the floor, z from the wall towards the room.
  const box = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    role = 'body',
    type = 'box',
  ) => {
    if (x1 - x0 < 0.5 || y1 - y0 < 1 || z1 - z0 < 1) return;
    parts.push({
      x: (x0 + x1) / 2 / W - 0.5,
      y: (y0 + y1) / 2 / H,
      z: (z0 + z1) / 2 / D - 0.5,
      w: (x1 - x0) / W,
      h: (y1 - y0) / H,
      d: (z1 - z0) / D,
      role,
      type,
    });
  };
  const plinth = Math.min(layout.plinth ?? 0, H / 3),
    shaker = layout.style === 'shaker';
  if (layout.corner) return corner();

  const sliding = layout.sliding ?? 0,
    frontSpace = sliding ? FRONT * 2 + 10 : layout.fronts === false ? 0 : FRONT,
    Z = D - frontSpace,
    inner = layout.fronts === false ? 'body' : 'interior';
  carcass(0, W, 0, Z);
  if (plinth) box(BOARD, W - BOARD, 0, plinth, Z - 70, Z - 54, 'plinth');

  // Columns share the free width; fixed ones keep their size.
  const columns = layout.columns,
    fixedWidth = columns.reduce((sum, c) => sum + (c.width ?? 0), 0),
    flexible = columns.filter((c) => !c.width).length,
    // Too narrow for the fixed columns: shrink all of them together.
    squeeze = flexible && W - fixedWidth >= flexible * 200 ? 1 : W / (fixedWidth + flexible * 200),
    share = squeeze === 1 ? (W - fixedWidth) / (flexible || 1) : 200 * squeeze;
  let x = 0;
  columns.forEach((column, i) => {
    const w = column.width ? column.width * squeeze : share;
    if (i) box(x - BOARD / 2, x + BOARD / 2, plinth + BOARD, H - BOARD, BACK, Z, inner);
    const rows = column.rows,
      open = H - plinth,
      fixed = rows.reduce((sum, r) => sum + (r.height ?? 0), 0),
      loose = rows.filter((r) => !r.height).length,
      // Without a flexible row, fixed rows scale to fill the height.
      fit = loose && fixed < open ? 1 : open / (fixed + (loose ? loose * 200 : 0));
    let top = H;
    for (const row of rows) {
      const h = row.height ? row.height * fit : fit === 1 ? (open - fixed) / loose : 200 * fit;
      const left = x + (i ? BOARD / 2 : BOARD),
        right = x + w - (i === columns.length - 1 ? BOARD : BOARD / 2);
      if (top < H - 1) box(left, right, top - BOARD / 2, top + BOARD / 2, BACK, Z - 2, inner);
      cell(row, x, x + w, left, right, top - h, top);
      top -= h;
    }
    x += w;
  });
  if (sliding) slidingDoors(sliding);
  return parts;

  function carcass(x0: number, x1: number, z0: number, z1: number) {
    box(x0, x0 + BOARD, 0, H, z0, z1);
    box(x1 - BOARD, x1, 0, H, z0, z1);
    box(x0 + BOARD, x1 - BOARD, H - BOARD, H, z0, z1);
    box(x0 + BOARD, x1 - BOARD, plinth, plinth + BOARD, z0, z1);
    box(x0 + BOARD, x1 - BOARD, plinth + BOARD, H - BOARD, z0, z0 + BACK, inner);
  }
  /** One compartment: what is inside it, then what closes it. */
  function cell(
    c: CabinetCell,
    fx0: number,
    fx1: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
  ) {
    const front = c.front ?? 'open',
      visible = front === 'open' || front === 'glass',
      low = Math.max(y0 + BOARD / 2, plinth + BOARD),
      high = Math.min(y1 - BOARD / 2, H - BOARD);
    if (visible) {
      const n = c.shelves ?? 0;
      for (let k = 1; k <= n; k++) {
        const y = low + ((high - low) * k) / (n + 1);
        box(x0, x1, y - BOARD / 2, y + BOARD / 2, BACK, Z - 20, inner);
        if (c.shoes) box(x0, x1, y + BOARD / 2, y + 34, Z - 34, Z - 28, 'metal');
      }
      if (c.rail) {
        const y = high - 60;
        box(x0, x1, y - RAIL / 2, y + RAIL / 2, Z / 2 - 8, Z / 2 + 8, 'metal', 'roundbox');
      }
      const drawers = c.drawers ?? 0;
      for (let k = 0; k < drawers; k++) {
        const h = (high - low) / drawers,
          b = low + h * k;
        box(x0 + 6, x1 - 6, b + 4, b + h - 4, Z - 60, Z - 40);
        box(x0 + 6, x1 - 6, b + 4, b + h * 0.55, BACK, Z - 60, 'interior');
        // A finger recess instead of a handle, as on internal drawers.
        box((x0 + x1) / 2 - 60, (x0 + x1) / 2 + 60, b + h - 16, b + h - 5, Z - 41, Z - 38, 'dark');
      }
    }
    if (front === 'open') return;
    const n = Math.max(1, c.cols ?? 1),
      step = (fx1 - fx0) / n,
      b = y0 + (y0 <= plinth + 1 ? 0 : GAP / 2),
      t = y1 - (y1 >= H - 1 ? 0 : GAP / 2);
    for (let k = 0; k < n; k++) {
      const l = fx0 + step * k + GAP / 2,
        r = fx0 + step * (k + 1) - GAP / 2;
      if (front === 'oven' || front === 'microwave') {
        appliance(l, r, b, t, front === 'oven');
        continue;
      }
      // Dark joints in the gaps, so neighbouring fronts read as separate.
      box(l - GAP / 2, l, b, t, Z - 1, Z + 5, 'joint');
      box(r, r + GAP / 2, b, t, Z - 1, Z + 5, 'joint');
      if (t < H - 1) box(l, r, t, t + GAP, Z - 1, Z + 4, 'joint');
      panel(l, r, b, t, Z, front);
      if (front === 'blank') continue;
      if (layout.handle === 'none') continue;
      // Hinged pairs open from the middle; a single door is hinged on the left.
      if (front === 'drawer' || front === 'flap' || front === 'pull') {
        const y = front === 'flap' ? b + 45 : t - 45;
        handle((l + r) / 2, y, Z + FRONT, Math.min(280, (r - l) * 0.5), false);
      } else {
        const right = n === 1 ? !c.hingeRight : k % 2 === 0;
        const y = handleHeight(b, t);
        handle(right ? r - 40 : l + 40, y, Z + FRONT, Math.min(200, (t - b) * 0.5), true);
      }
    }
  }
  // Wall units open from below, base units from above, tall doors at hand height.
  function handleHeight(b: number, t: number) {
    if (product.mount === 'wall') return b + 130;
    if (H < 1000) return t - 130;
    return Math.min(t - 150, Math.max(b + 150, plinth + 950));
  }
  function handle(x: number, y: number, z: number, length: number, vertical: boolean) {
    // The handle stays inside the saved depth: it sits on a thinner front.
    const a = length / 2,
      z0 = z - 7,
      z1 = z;
    if (vertical) box(x - 6, x + 6, y - a, y + a, z0, z1, 'handle');
    else box(x - a, x + a, y - 6, y + 6, z0, z1, 'handle');
  }
  function panel(
    l: number,
    r: number,
    b: number,
    t: number,
    z: number,
    front: NonNullable<CabinetCell['front']>,
    thick = FRONT - 7,
  ) {
    const role = front === 'mirror' ? 'mirror' : front === 'glass' ? 'glass' : 'body';
    const rim = front === 'glass' ? 55 : shaker && t - b > 190 && r - l > 190 ? 62 : 0;
    if (!rim) {
      box(l, r, b, t, z, z + thick, role);
      return;
    }
    // Frame-and-panel front: four rails around a recessed centre.
    box(l, l + rim, b, t, z, z + thick);
    box(r - rim, r, b, t, z, z + thick);
    box(l + rim, r - rim, b, b + rim, z, z + thick);
    box(l + rim, r - rim, t - rim, t, z, z + thick);
    const groove = front === 'glass' ? 0 : 5;
    if (groove) box(l + rim, r - rim, b + rim, t - rim, z, z + 2, 'joint');
    box(
      l + rim + groove,
      r - rim - groove,
      b + rim + groove,
      t - rim - groove,
      z + 2,
      z + thick - 7,
      role,
    );
  }
  function appliance(l: number, r: number, b: number, t: number, oven: boolean) {
    const strip = oven ? 90 : 0;
    box(l, r, b, t, Z + 1, Z + 11, 'metal');
    if (oven) {
      box(l + 6, r - 6, b + 8, t - strip, Z + 11, Z + 14, 'screen');
      handle((l + r) / 2, t - strip - 26, Z + FRONT, (r - l) * 0.78, false);
      for (const k of [0.16, 0.84])
        box(
          l + (r - l) * k - 17,
          l + (r - l) * k + 17,
          t - 62,
          t - 28,
          Z + 11,
          Z + FRONT,
          'handle',
          'disc',
        );
      box((l + r) / 2 - 70, (l + r) / 2 + 70, t - 62, t - 28, Z + 11, Z + 13, 'screen');
    } else {
      box(l + 20, r - 130, b + 25, t - 25, Z + 11, Z + 14, 'screen');
      box(r - 110, r - 30, t - 75, t - 40, Z + 11, Z + 13, 'screen');
    }
  }
  function slidingDoors(n: number) {
    const overlap = 30,
      w = (W - 4 + overlap * (n - 1)) / n;
    box(0, W, H - 45, H, Z, D, 'metal');
    box(0, W, 0, Math.max(plinth * 0.5, 20), Z, D, 'metal');
    for (let k = 0; k < n; k++) {
      const l = 2 + k * (w - overlap),
        z = Z + 4 + (k % 2 ? 0 : FRONT + 4),
        front = layout.mirror && (n < 3 ? k === 0 : k === 1) ? 'mirror' : 'door',
        b = Math.max(plinth * 0.5, 20) + 4,
        t = H - 48;
      box(l, l + 16, b, t, z, z + FRONT, 'metal');
      box(l + w - 16, l + w, b, t, z, z + FRONT, 'metal');
      box(l + 16, l + w - 16, b, t, z + 4, z + FRONT - 4, front === 'mirror' ? 'mirror' : 'body');
      if (front !== 'mirror')
        for (const y of [0.34, 0.67])
          box(l + 16, l + w - 16, b + (t - b) * y - 5, b + (t - b) * y + 5, z, z + FRONT, 'metal');
    }
  }
  /** An L-shaped module: one arm along the back wall, one along the left wall. */
  function corner() {
    const A = cornerArm(layout, W, D),
      closed = layout.fronts !== false,
      F = closed ? FRONT : 0,
      a = A - F,
      role = closed ? 'interior' : 'body',
      shelves = layout.columns[0]?.rows[0]?.shelves ?? 1,
      rail = layout.columns[0]?.rows[0]?.rail;
    const slab = (y0: number, y1: number, r = 'body', inset = 0) => {
      box(BACK, W - inset, y0, y1, BACK, a - inset, r);
      box(BACK, a - inset, y0, y1, a - inset, D - inset, r);
    };
    box(0, W, plinth, H, 0, BACK, role);
    box(0, BACK, plinth, H, BACK, D, role);
    box(W - BOARD, W, 0, H, 0, a);
    box(0, a, 0, H, D - BOARD, D);
    slab(H - BOARD, H);
    slab(plinth, plinth + BOARD);
    if (plinth) {
      box(a - 62, W - BOARD, 0, plinth, a - 70, a - 54, 'plinth');
      box(a - 70, a - 54, 0, plinth, a - 54, D - BOARD, 'plinth');
    }
    if (rail) {
      const y = H - BOARD - 360;
      slab(y + 60, y + 60 + BOARD, role, 0);
      box(BACK, W - BOARD, y - 12, y + 12, a / 2 - 8, a / 2 + 8, 'metal', 'roundbox');
      box(a / 2 - 8, a / 2 + 8, y - 12, y + 12, a / 2, D - BOARD, 'metal', 'roundbox');
    } else if (!closed)
      for (let k = 1; k <= shelves; k++) {
        const y = plinth + BOARD + ((H - plinth - BOARD * 2) * k) / (shelves + 1);
        slab(y - BOARD / 2, y + BOARD / 2, role);
      }
    if (!closed) return parts;
    const b = plinth,
      t = H;
    // Two fronts meet in the inner corner.
    panel(A + GAP, W - GAP / 2, b, t, a, 'door');
    const before = parts.length;
    panelSide(A + GAP, D - GAP / 2, b, t);
    for (let i = before; i < parts.length; i++) parts[i].role = 'body';
    box(a, A, b, t, a, A);
    const y = handleHeight(b, t);
    if (layout.handle !== 'none') handle(W - 40, y, A, 200, true);
    return parts;

    function panelSide(z0: number, z1: number, y0: number, y1: number) {
      const th = FRONT - 7,
        rim = shaker ? 62 : 0;
      if (!rim || z1 - z0 < 190) {
        box(a, a + th, y0, y1, z0, z1);
        return;
      }
      box(a, a + th, y0, y1, z0, z0 + rim);
      box(a, a + th, y0, y1, z1 - rim, z1);
      box(a, a + th, y0, y0 + rim, z0 + rim, z1 - rim);
      box(a, a + th, y1 - rim, y1, z0 + rim, z1 - rim);
      box(a + 2, a + th - 7, y0 + rim, y1 - rim, z0 + rim, z1 - rim);
    }
  }
}
