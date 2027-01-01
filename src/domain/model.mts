import { validSun } from './sun.mjs';
import type {
  Point,
  Segment,
  Wall,
  WallGeometry,
  Column,
  Label,
  Project,
  Level,
  Opening,
  Furniture,
  PlanElement,
  RectObject,
} from './domain-types';
import type { JunctionWall } from './wall-junctions.mjs';
interface BoundsLevel {
  walls: JunctionWall[];
  columns: RectObject[];
  furniture?: RectObject[];
  labels?: Point[];
  dimensions?: Segment[];
}
import { resizeWallGeometry, openingResize, columnResize, moveStep } from './precision.mjs';
export { moveStep };
import {
  wallPlacementError,
  openingAtJunction,
  wallPolygon,
  endCaps,
  junctionIntervals,
} from './wall-junctions.mjs';
import { validFurniture, footprint, createFurniture, getProduct } from './furniture.mjs';
import { validWallFinish, validFloorFinish, detectRooms, FLOOR_PRESETS } from './interior.mjs';
/** Canonical project model. World coordinates and dimensions are millimetres. */
export const VERSION = 1;
export const MM_PER_FT = 304.8;
export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const length = (w: Segment) => Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
export const angle = (w: Segment) => Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const at = (w: Segment, t: number) => ({
  x: w.a.x + Math.cos(angle(w)) * t,
  y: w.a.y + Math.sin(angle(w)) * t,
});
export function projectPoint(w: Segment, p: Point) {
  const a = angle(w),
    t = clamp((p.x - w.a.x) * Math.cos(a) + (p.y - w.a.y) * Math.sin(a), 0, length(w)),
    q = at(w, t);
  return { t, point: q, distance: distance(q, p) };
}
export const unitName = (u: string) => (u === 'imperial' ? 'ft' : 'm');
export const toDisplay = (mm: number, u: string) => mm / (u === 'imperial' ? MM_PER_FT : 1000);
export const fromDisplay = (n: unknown, u: string) =>
  Number(n) * (u === 'imperial' ? MM_PER_FT : 1000);
export const inputValue = (mm: number, u: string) => Number(toDisplay(mm, u).toFixed(2));
/** Exact editing displays preserve millimetre precision without adding zeros to
 * common dimensions. Plan annotations remain deliberately compact. */
export function editableDistance(mm: number, unit: string) {
  const decimals = unit === 'imperial' ? 4 : 3;
  const [whole, fraction = ''] = toDisplay(mm, unit).toFixed(decimals).split('.');
  return whole + '.' + fraction.replace(/0+$/, '').padEnd(2, '0');
}
export const parseEditableDistance = (raw: number, unit: string) =>
  Number(fromDisplay(raw, unit).toFixed(6));
export function formatDistance(mm: number, u: string) {
  if (u === 'imperial') {
    const sign = mm < 0 ? '−' : '',
      inches = Math.round((Math.abs(mm) / 25.4) * 16) / 16;
    const feet = Math.floor(inches / 12),
      rest = Number((inches - feet * 12).toFixed(2));
    return sign + feet + "' " + rest + '"';
  }
  return (mm / 1000).toFixed(2) + ' m';
}
export const formatArea = (area: number, u: string) =>
  u === 'imperial' ? (area / MM_PER_FT ** 2).toFixed(1) + ' ft²' : (area / 1e6).toFixed(1) + ' m²';
export const snapPoint = (p: Point, grid: number) => ({
  x: Math.round(p.x / grid) * grid,
  y: Math.round(p.y / grid) * grid,
});
export function wall(a: Point, b: Point, thickness = 150, height = 2700): Wall {
  return { id: uid(), kind: 'wall', a: { ...a }, b: { ...b }, thickness, height };
}
export function column(p: Point, width = 350, depth = 350, height = 2700): Column {
  return { id: uid(), kind: 'column', x: p.x, y: p.y, width, depth, height, rotation: 0 };
}
export function label(p: Point, name = 'Room'): Label {
  return { id: uid(), kind: 'label', x: p.x, y: p.y, name };
}
export function blank(name = 'Untitled home'): Project {
  return {
    version: VERSION,
    id: uid(),
    name,
    unit: 'metric',
    grid: 250,
    snap: true,
    showGrid: true,
    showDimensions: true,
    defaultWallThickness: 150,
    defaultHeight: 2700,
    levels: [
      {
        id: uid(),
        name: 'Ground floor',
        elevation: 0,
        walls: [],
        openings: [],
        columns: [],
        labels: [],
        dimensions: [],
        furniture: [],
      },
    ],
    activeLevel: 0,
  };
}
export function sample() {
  const p = blank('Example home');
  const l = p.levels[0];
  const w = (ax: number, ay: number, bx: number, by: number, t = 200) =>
    wall({ x: ax, y: ay }, { x: bx, y: by }, t, 2700);
  l.walls = [
    w(0, 0, 9800, 0),
    w(9800, 0, 9800, 7000),
    w(9800, 7000, 0, 7000),
    w(0, 7000, 0, 0),
    w(5700, 0, 5700, 7000, 150),
    w(5700, 3450, 9800, 3450, 150),
    w(0, 4350, 5700, 4350, 150),
    w(3150, 4350, 3150, 7000, 150),
  ];
  const o = (
    i: number,
    k: Opening['kind'],
    t: number,
    wi: number,
    more: Partial<Opening> = {},
  ) => ({ ...createOpening(l.walls[i], k, t, wi), ...more });
  l.openings = [
    o(0, 'window', 2600, 2100),
    o(0, 'window', 7900, 1700),
    o(1, 'window', 1700, 1600),
    o(1, 'window', 5250, 1600),
    o(2, 'window', 5400, 1800),
    o(2, 'window', 1600, 1300),
    o(3, 'door', 5200, 950, { swing: -1 }),
    o(4, 'door', 2400, 900),
    o(4, 'door', 5200, 850),
    o(6, 'door', 4500, 850, { swing: -1 }),
    o(7, 'door', 1200, 750),
  ];
  l.columns = [column({ x: 3150, y: 4350 }, 300, 300), column({ x: 5700, y: 3450 }, 300, 300)];
  l.labels = [
    label({ x: 2770, y: 2250 }, 'Living / dining'),
    label({ x: 7880, y: 1725 }, 'Bedroom'),
    label({ x: 7880, y: 5250 }, 'Bedroom 2'),
    label({ x: 1600, y: 5750 }, 'Kitchen'),
    label({ x: 4430, y: 5800 }, 'Bath'),
  ];
  return p;
}
/** Furnished, single-level showcase. Dimensions are wall centrelines, with
 * 100.0005 m² of net room area (rounded to 100.0 m², excluding walls).
 * The simpler sample() remains a stable geometry fixture for regressions. */
export function furnishedSample() {
  const p = blank('Example home · 100 m²'),
    l = p.levels[0],
    W = 11600,
    H = 9515;
  const w = (ax: number, ay: number, bx: number, by: number, t = 150) =>
    wall({ x: ax, y: ay }, { x: bx, y: by }, t);
  l.walls = [
    w(0, 0, W, 0, 200),
    w(W, 0, W, H, 200),
    w(0, H, W, H, 200),
    w(0, 0, 0, H, 200),
    w(0, 4700, W, 4700),
    w(0, 6200, W, 6200),
    w(6200, 0, 6200, 4700),
    w(9300, 0, 9300, 4700),
    w(3650, 6200, 3650, H),
    w(6250, 6200, 6250, H),
    w(8500, 6200, 8500, H),
  ];
  const o = (
    i: number,
    k: Opening['kind'],
    t: number,
    wi: number,
    more: Partial<Opening> = {},
  ) => ({ ...createOpening(l.walls[i], k, t, wi), ...more });
  const high = { sill: 1500, height: 800 };
  l.openings = [
    o(0, 'window', 1750, 2000),
    o(0, 'window', 7750, 1500),
    o(0, 'window', 10475, 1350),
    o(1, 'window', 1750, 1400),
    o(2, 'window', 1750, 1500),
    o(2, 'window', 4900, 1100, high),
    o(2, 'window', 7350, 1000, high),
    o(2, 'window', 10050, 1200, high),
    o(3, 'window', 2250, 1700),
    o(3, 'door', 5450, 1000, { swing: -1, hinge: 'end' }),
    o(4, 'cutout', 5300, 1200, { sill: 0, height: 2300, shape: 'rectangle' }),
    o(4, 'door', 6800, 850, { swing: -1 }),
    o(4, 'door', 10900, 850, { swing: -1, hinge: 'end' }),
    o(5, 'door', 2700, 850, { hinge: 'end' }),
    o(5, 'door', 4900, 800),
    o(5, 'door', 7300, 800),
    o(5, 'door', 10050, 850),
  ];
  l.labels = [
    label({ x: 3000, y: 2100 }, 'Living / dining / kitchen'),
    label({ x: 7750, y: 3000 }, 'Primary bedroom'),
    label({ x: 10450, y: 2400 }, 'Bedroom 2'),
    label({ x: 5800, y: 5450 }, 'Entrance hall'),
    label({ x: 1900, y: 7600 }, 'Home office'),
    label({ x: 4900, y: 8100 }, 'Main bathroom'),
    label({ x: 7400, y: 8000 }, 'Laundry'),
    label({ x: 10000, y: 8000 }, 'Shower room'),
  ];
  const add = (
    product: string,
    x: number,
    y: number,
    rotation = 0,
    patch: Partial<Furniture> = {},
  ) => {
    const entry = getProduct(product);
    if (!entry) throw Error('Missing example product: ' + product);
    return l.furniture.push({ ...createFurniture(entry, x, y, uid()), rotation, ...patch });
  };
  // Living, dining and kitchen — distinct zones within the same open room.
  add('sofa-3', 1800, 575, 0, { color: '#b8a48f' });
  add('floor-lamp', 440, 1150);
  add('rug', 1800, 2440, 0, { color: '#cfbd9f' });
  add('coffee-table', 1800, 2350);
  add('armchair', 620, 3150, 270, { color: '#8c9b80' });
  add('tv-console', 1800, 4415, 180);
  add('television', 1800, 4415, 180);
  add('plant', 3200, 4150);
  add('art', 120, 3400, 270);
  add('pendant', 1800, 2350);
  add('range', 3700, 400);
  add('hood', 3700, 350);
  add('dishwasher', 4300, 400);
  add('sink', 5000, 400, 0, { color: '#d8d1c1' });
  add('fridge', 5750, 450);
  add('cabinet-wall', 4450, 275);
  add('cabinet-wall', 5050, 275);
  add('cabinet-base', 5825, 1200, 90);
  add('microwave', 5825, 1200, 90);
  add('table-small', 4600, 2950);
  add('dining-chair', 4600, 2210);
  add('dining-chair', 4600, 3690, 180);
  add('dining-chair', 3700, 2950, 270);
  add('dining-chair', 5500, 2950, 90);
  add('pendant', 4600, 2950, 0, { color: '#a78457' });
  add('vase', 4600, 2950);
  for (const x of [900, 2600, 7100, 8400, 9900, 11050])
    add('curtain', x, 150, 0, { width: 380, height: 1100, elevation: 1150 });
  // Primary bedroom.
  add('bed-double', 7750, 1125);
  add('nightstand', 6700, 300);
  add('nightstand', 8800, 300);
  add('table-lamp', 6700, 300, 0, { elevation: 520 });
  add('table-lamp', 8800, 300, 0, { elevation: 520 });
  add('wardrobe-wide', 8420, 4325, 180);
  add('dresser', 6515, 3000, 270);
  add('rug', 7750, 2000, 0, { color: '#d6c6b3' });
  add('pendant', 7750, 2900);
  add('art', 9205, 2660, 90);
  // Second bedroom, with a study corner.
  add('bed-single', 10900, 1125, 0, { color: '#c7b698' });
  add('nightstand', 10050, 300);
  add('table-lamp', 10050, 300, 0, { elevation: 520 });
  add('wardrobe', 9900, 4325, 180);
  add('desk-small', 9675, 2950, 270);
  add('office-chair', 10400, 2950, 90);
  add('monitor', 9675, 2950, 270);
  add('pendant', 10550, 2550);
  add('art', 11480, 3100, 90);
  // Entry hall: shallow end storage and lighting, no obstruction of doors.
  add('bookcase', 11350, 5450, 90);
  add('pendant', 3000, 5450);
  add('pendant', 8500, 5450);
  // Dedicated home office.
  add('desk', 1750, 9065, 180);
  add('monitor', 1750, 9205, 180);
  add('office-chair', 1750, 8240);
  add('bookcase', 250, 7800, 270);
  add('armchair', 2900, 8750, 180);
  add('floor-lamp', 3250, 7950);
  add('filing-cabinet', 750, 9140, 180);
  add('pendant', 1800, 7820);
  // Main bathroom — full bath, WC, basin and mirror.
  add('bath', 4900, 9040, 180);
  add('toilet', 4075, 7500, 270);
  add('vanity', 5925, 7650, 90);
  add('mirror', 6155, 7650, 90);
  add('pendant', 4900, 7650);
  // Utility and laundry, with separate appliances, sink and shelving.
  add('washer', 6800, 9105, 180);
  add('dryer', 7450, 9105, 180);
  add('utility-sink', 8050, 9165, 180);
  add('laundry-shelf', 6550, 7700, 270);
  add('laundry-basket', 8050, 7700);
  add('pendant', 7400, 8000);
  // Second bathroom — walk-in shower, WC, bidet and basin.
  add('shower-walkin', 10800, 8965, 180);
  add('shower-system', 10800, 9205, 180);
  add('toilet', 9050, 9065, 180);
  add('bidet', 8860, 8000, 270);
  add('vanity-floating', 11250, 7650, 90);
  add('mirror', 11480, 7650, 90);
  add('pendant', 10050, 7950);
  // Materials and individual wall faces are ordinary saved project data.
  l.roomFinishes = {};
  for (const r of detectRooms(l)) {
    const wet = ['Main bathroom', 'Shower room', 'Laundry'].includes(r.name);
    const material = wet ? 'tile' : r.name === 'Bedroom 2' ? 'carpet' : 'oak';
    const preset = FLOOR_PRESETS[material];
    l.roomFinishes[r.id] = {
      material,
      color: wet
        ? r.name === 'Laundry'
          ? '#d1cbc0'
          : '#dedbd2'
        : material === 'carpet'
          ? '#c2b9a7'
          : '#b88d5d',
      scale: preset.scale,
      rotation: 0,
    };
  }
  for (const wall of l.walls)
    wall.finishes = {
      left: { material: 'paint', color: '#f1eae0' },
      right: { material: 'paint', color: '#f1eae0' },
    };
  if (l.walls[6].finishes) l.walls[6].finishes.right = { material: 'paint', color: '#a6b29a' };
  if (l.walls[8].finishes) l.walls[8].finishes.right = { material: 'satin', color: '#d9ddd5' };
  if (l.walls[10].finishes) l.walls[10].finishes.left = { material: 'satin', color: '#e4d8c8' };
  return p;
}
export function createOpening(
  w: WallGeometry,
  kind: Opening['kind'],
  t: number,
  width?: number,
): Opening {
  const wi = width ?? (kind === 'door' ? 900 : 1200);
  return {
    id: uid(),
    kind,
    wallId: w.id,
    offset: clamp(t, wi / 2, Math.max(wi / 2, length(w) - wi / 2)),
    width: wi,
    height: kind === 'door' ? 2100 : 1200,
    sill: kind === 'door' ? 0 : 900,
    swing: 1,
    hinge: 'start',
  };
}
/** Offset measured to the centre, from wall A. No overlap or out-of-wall opening. */
export function validOpening(l: Pick<Level, 'walls' | 'openings'>, o: Opening, ignoreId = o.id) {
  const w = l.walls.find((x) => x.id === o.wallId);
  if (
    !w ||
    !Number.isFinite(o.width) ||
    o.width <= 0 ||
    !Number.isFinite(o.height) ||
    o.height <= 0 ||
    !Number.isFinite(o.sill) ||
    o.sill < 0 ||
    o.sill + o.height > w.height + 0.001 ||
    !Number.isFinite(o.offset) ||
    o.offset - o.width / 2 < -0.001 ||
    o.offset + o.width / 2 > length(w) + 0.001
  )
    return false;
  if (
    o.kind === 'cutout' &&
    (!['rectangle', 'arch'].includes(o.shape ?? 'rectangle') ||
      (o.shape === 'arch' && o.height < o.width / 2))
  )
    return false;
  return !l.openings.some(
    (x) =>
      x.id !== ignoreId &&
      x.wallId === o.wallId &&
      Math.abs(o.offset - x.offset) < (o.width + x.width) / 2 - 0.001,
  );
}
export function removeElement(l: Level, id: string) {
  l.walls = l.walls.filter((x) => x.id !== id);
  l.openings = l.openings.filter((x) => x.id !== id && x.wallId !== id);
  l.columns = l.columns.filter((x) => x.id !== id);
  l.labels = l.labels.filter((x) => x.id !== id);
  l.dimensions = l.dimensions.filter((x) => x.id !== id);
  l.furniture = (l.furniture || []).filter((x) => x.id !== id);
}
export function findElement(l: Level, id: string): PlanElement | undefined {
  return [
    ...l.walls,
    ...l.openings,
    ...l.columns,
    ...l.labels,
    ...l.dimensions,
    ...(l.furniture || []),
  ].find((x) => x.id === id);
}
export function canPlaceWall(l: Level, w: Wall) {
  if (
    !Number.isFinite(length(w)) ||
    length(w) < 50 ||
    !Number.isFinite(w.height) ||
    w.height <= 0 ||
    !Number.isFinite(w.thickness) ||
    w.thickness <= 0 ||
    w.thickness > length(w)
  )
    return false;
  const temp = { ...l, walls: [...l.walls.filter((x) => x.id !== w.id), w] };
  return (
    !wallPlacementError(l, w) &&
    l.openings.filter((x) => x.wallId === w.id).every((o) => validOpening(temp, o))
  );
}
export const canReplaceWall = canPlaceWall;
export function canPlaceOpening(l: Level, o: Opening) {
  const w = l.walls.find((x) => x.id === o.wallId);
  return !!w && validOpening(l, o) && !openingAtJunction(w, o, l.walls);
}
export function bounds(l: BoundsLevel, { includeFurniture = true } = {}) {
  const pts: Point[] = [];
  for (const w of l.walls) {
    const [a, b] = endCaps(w, l.walls);
    pts.push(...wallPolygon(w, -a, length(w) + b));
  }
  l.columns.forEach((c) => {
    const r = Math.hypot(c.width, c.depth) / 2;
    pts.push({ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r });
  });
  if (includeFurniture) (l.furniture || []).forEach((o) => pts.push(...footprint(o)));
  l.labels?.forEach((c) => pts.push(c));
  l.dimensions?.forEach((d) => pts.push(d.a, d.b));
  if (!pts.length) return { x: -5000, y: -3500, width: 10000, height: 7000 };
  const x = Math.min(...pts.map((p) => p.x)),
    y = Math.min(...pts.map((p) => p.y));
  return {
    x,
    y,
    width: Math.max(1000, Math.max(...pts.map((p) => p.x)) - x),
    height: Math.max(1000, Math.max(...pts.map((p) => p.y)) - y),
  };
}
export function validateProject(raw: unknown): Project {
  const p = clone(raw) as Project,
    positive = (n: number) => Number.isFinite(n) && n > 0,
    point = (q: Point) => q && Number.isFinite(q.x) && Number.isFinite(q.y);
  if (
    !p ||
    p.version !== VERSION ||
    typeof p.name !== 'string' ||
    !['metric', 'imperial'].includes(p.unit) ||
    !positive(p.grid) ||
    !Array.isArray(p.levels) ||
    p.levels.length !== 1 ||
    p.activeLevel !== 0
  )
    throw Error('Unsupported or invalid floor plan file.');
  if (
    p.variationOf !== undefined &&
    (typeof p.variationOf !== 'string' || !p.variationOf || p.variationOf === p.id)
  )
    throw Error('Invalid variation reference.');
  if (p.sun !== undefined && !validSun(p.sun)) throw Error('Invalid sun direction.');
  if (!positive(p.defaultWallThickness) || !positive(p.defaultHeight))
    throw Error('Invalid project defaults.');
  const l = p.levels[0];
  const ids = new Set();
  for (const key of ['walls', 'openings', 'columns', 'labels', 'dimensions'] as const) {
    if (!Array.isArray(l[key])) throw Error('Missing ' + key);
    for (const obj of l[key]) {
      if (typeof obj.id !== 'string' || ids.has(obj.id))
        throw Error('Duplicate or missing element ID');
      ids.add(obj.id);
    }
  }
  for (const w of l.walls)
    if (
      w.kind !== 'wall' ||
      !point(w.a) ||
      !point(w.b) ||
      !positive(w.thickness) ||
      !positive(w.height) ||
      length(w) < 50 ||
      w.thickness > length(w)
    )
      throw Error('Invalid wall geometry');
  for (const o of l.openings)
    if (
      !['door', 'window', 'cutout'].includes(o.kind) ||
      !positive(o.width) ||
      !positive(o.height) ||
      !Number.isFinite(o.sill) ||
      o.sill < 0 ||
      !validOpening(l, o) ||
      (o.kind === 'cutout'
        ? !['rectangle', 'arch'].includes(o.shape ?? 'rectangle') ||
          (o.shape === 'arch' && o.height < o.width / 2)
        : !['start', 'end'].includes(o.hinge ?? '') || ![1, -1].includes(o.swing ?? 0))
    )
      throw Error('Invalid or overlapping opening');
  for (const c of l.columns)
    if (
      c.kind !== 'column' ||
      !point(c) ||
      !positive(c.width) ||
      !positive(c.depth) ||
      !positive(c.height) ||
      !Number.isFinite(c.rotation)
    )
      throw Error('Invalid column');
  for (const c of l.columns)
    if (c.finish !== undefined && !validWallFinish(c.finish)) throw Error('Invalid column finish');
  for (const a of l.labels)
    if (a.kind !== 'label' || !point(a) || typeof a.name !== 'string') throw Error('Invalid label');
  for (const d of l.dimensions)
    if (d.kind !== 'dimension' || !point(d.a) || !point(d.b)) throw Error('Invalid dimension');
  for (const w of l.walls)
    if (
      w.finishes !== undefined &&
      (!w.finishes ||
        typeof w.finishes !== 'object' ||
        Object.entries(w.finishes).some(
          ([side, f]) => !['left', 'right'].includes(side) || !validWallFinish(f),
        ))
    )
      throw Error('Invalid wall finish');
  if (
    l.roomFinishes !== undefined &&
    (!l.roomFinishes ||
      Array.isArray(l.roomFinishes) ||
      typeof l.roomFinishes !== 'object' ||
      Object.entries(l.roomFinishes).some(
        ([id, f]) => !id.startsWith('room:') || !validFloorFinish(f),
      ))
  )
    throw Error('Invalid floor finish');
  l.furniture = Array.isArray(l.furniture) ? l.furniture : [];
  for (const o of l.furniture) {
    if (!validFurniture(o) || ids.has(o.id)) throw Error('Invalid furniture');
    ids.add(o.id);
  }
  return p;
}

/** Elevation drag is vertical-only, snaps in mm, and cannot leave the host wall. */
export function openingElevation(level: Level, id: string, requested: number, snap = 0) {
  const o = level.openings.find((o) => o.id === id),
    w = level.walls.find((w) => w.id === o?.wallId);
  if (!o || !w || !['window', 'cutout'].includes(o.kind) || !Number.isFinite(requested))
    return null;
  const sill = clamp(
    snap > 0 ? Math.round(requested / snap) * snap : requested,
    0,
    w.height - o.height,
  );
  const next = { ...o, sill };
  return validOpening(level, next) ? next : null;
}

/** Geometry updates shared by contextual editors. Invalid changes do not mutate saved plans. */
export function resizedOpening(level: Level, id: string, patch: Partial<Opening>) {
  const o = level.openings.find((o) => o.id === id);
  if (!o) return null;
  const next = openingResize(level, o, patch);
  return next && canPlaceOpening(level, next) ? next : null;
}
export function resizedColumn(c: Column, patch: Partial<Column>, level?: Level) {
  const next = columnResize(level, c, patch);
  return next &&
    (['width', 'depth', 'height'] as const).every((k) => Number.isFinite(next[k]) && next[k] > 0)
    ? next
    : null;
}
/** Create a real cutout in the widest free horizontal segment of the selected wall. */
export function resizedWall(level: Level, w: Wall, key: string, value: number) {
  const next = resizeWallGeometry(level, w, key, value);
  if (!next) return null;
  const direction = angle(next),
    L = length(w),
    oldDirection = angle(w);
  const shifted =
    Math.abs(direction - oldDirection) < 1e-6
      ? (w.a.x - next.a.x) * Math.cos(direction) + (w.a.y - next.a.y) * Math.sin(direction)
      : Math.abs(next.b.x - w.b.x) + Math.abs(next.b.y - w.b.y) < 0.001
        ? length(next) - L
        : 0;
  const openings = level.openings.map((o) =>
    o.wallId === w.id ? { ...o, offset: o.offset + shifted } : o,
  );
  return canReplaceWall({ ...level, openings }, next) ? { wall: next, openings } : null;
}
export function defaultCutout(level: Level, w: Wall) {
  const L = length(w),
    blocked = [
      ...level.openings
        .filter((o) => o.wallId === w.id)
        .map((o) => [Math.max(0, o.offset - o.width / 2), Math.min(L, o.offset + o.width / 2)]),
      ...junctionIntervals(w, level.walls),
    ].sort((a, b) => a[0] - b[0]);
  let cursor = 0,
    best = [0, 0];
  for (const [a, b] of [...blocked, [L, L]]) {
    if (a - cursor > best[1] - best[0]) best = [cursor, a];
    cursor = Math.max(cursor, b);
  }
  const gap = best[1] - best[0];
  if (gap < 50 || w.height < 50) return null;
  const width = Math.min(1200, gap * 0.8),
    height = Math.min(1000, w.height * 0.45);
  const o: Opening = {
    id: uid(),
    kind: 'cutout',
    wallId: w.id,
    offset: (best[0] + best[1]) / 2,
    width,
    height,
    sill: Math.min(900, w.height - height),
    shape: 'rectangle',
  };
  return canPlaceOpening(level, o) ? o : null;
}
