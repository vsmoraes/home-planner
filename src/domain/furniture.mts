import type {
  Point,
  RectObject,
  Furniture,
  Product,
  FurniturePart,
  Room,
  WallGeometry,
  Opening,
  Column,
} from './domain-types';
interface FurnitureLevel {
  walls: WallGeometry[];
  openings: Opening[];
  columns: Column[];
  furniture?: Furniture[];
}
type CatalogRow = [string, string, string, string, number, number, number, string, string, number?];
import { fold, searchTerms } from '../i18n/i18n.mjs';
import { MIN_OBJECT_SIZE, MAX_OBJECT_SIZE } from '../rendering/object-transform.mjs';
/** Original parametric furniture catalog, dimensions in millimetres. No brand assets. */
const rows: CatalogRow[] = [
  ['bed-single', 'Single bed', 'Bedroom', 'bed', 1000, 2050, 950, '#d7c6ab', 'wood'],
  ['bed-double', 'Double bed', 'Bedroom', 'bed', 1600, 2050, 1000, '#c7b6a0', 'wood'],
  ['bed-king', 'King bed', 'Bedroom', 'bed', 1900, 2100, 1050, '#b6a28e', 'wood'],
  ['bunk-bed', 'Bunk bed', 'Bedroom', 'bunk', 1000, 2100, 1750, '#c7af88', 'wood'],
  ['wardrobe', 'Two-door wardrobe', 'Bedroom', 'wardrobe', 1000, 600, 2360, '#ede9df', 'paint'],
  ['nightstand', 'Bedside table', 'Bedroom', 'drawers', 450, 400, 520, '#d1b596', 'wood'],
  ['dresser', 'Chest of drawers', 'Bedroom', 'drawers', 800, 480, 1000, '#e5ded2', 'wood'],
  ['bench', 'Bedroom bench', 'Bedroom', 'bench', 1200, 420, 460, '#c3af98', 'fabric'],
  ['vanity-desk', 'Dressing table', 'Bedroom', 'desk', 1000, 450, 760, '#e5ded2', 'wood'],
  ['cabinet-base', 'Base cabinet', 'Kitchen', 'cabinet', 600, 600, 900, '#e7e1d7', 'paint'],
  [
    'cabinet-base-400',
    'Base cabinet 40 cm',
    'Kitchen',
    'cabinet',
    400,
    600,
    900,
    '#e7e1d7',
    'paint',
  ],
  [
    'cabinet-base-800',
    'Base cabinet 80 cm',
    'Kitchen',
    'cabinet',
    800,
    600,
    900,
    '#e7e1d7',
    'paint',
  ],
  [
    'cabinet-wall-400',
    'Wall cabinet 40 cm',
    'Kitchen',
    'wardrobe',
    400,
    350,
    700,
    '#e7e1d7',
    'paint',
    1450,
  ],
  [
    'cabinet-wall-800',
    'Wall cabinet 80 cm',
    'Kitchen',
    'wardrobe',
    800,
    350,
    700,
    '#e7e1d7',
    'paint',
    1450,
  ],
  ['cabinet-wall', 'Wall cabinet', 'Kitchen', 'wardrobe', 600, 350, 700, '#e7e1d7', 'paint', 1450],
  ['island', 'Kitchen island', 'Kitchen', 'island', 1800, 900, 920, '#a9b5a3', 'wood'],
  ['counter', 'Countertop', 'Kitchen', 'slab', 1200, 620, 40, '#d3d5d3', 'stone', 900],
  ['sink', 'Sink cabinet', 'Kitchen', 'sink', 800, 600, 900, '#e5ded2', 'paint'],
  ['fridge', 'Refrigerator', 'Kitchen', 'fridge', 700, 700, 1900, '#b8c2c7', 'metal'],
  ['oven', 'Built-in oven', 'Kitchen', 'oven', 600, 600, 600, '#4c5051', 'metal', 600],
  ['range', 'Freestanding cooker', 'Kitchen', 'range', 600, 600, 900, '#b5bfc4', 'metal'],
  ['cooktop', 'Induction cooktop', 'Kitchen', 'cooktop', 600, 520, 50, '#353b3d', 'glass', 900],
  ['microwave', 'Microwave', 'Kitchen', 'oven', 500, 400, 300, '#b2b9bc', 'metal', 900],
  ['dishwasher', 'Dishwasher', 'Kitchen', 'appliance', 600, 600, 850, '#b8c2c7', 'metal'],
  ['hood', 'Extractor hood', 'Kitchen', 'hood', 900, 500, 450, '#bcc7cd', 'metal', 1500],
  ['sofa-3', 'Three-seat sofa', 'Living room', 'sofa', 2280, 950, 850, '#b7aa96', 'fabric'],
  ['sofa-2', 'Two-seat sofa', 'Living room', 'sofa', 1650, 880, 820, '#a8b7ac', 'fabric'],
  [
    'sectional',
    'Corner sectional',
    'Living room',
    'sectional',
    2600,
    1700,
    850,
    '#bcb8b0',
    'fabric',
  ],
  ['armchair', 'Armchair', 'Living room', 'armchair', 850, 850, 900, '#a3ae9a', 'fabric'],
  ['coffee-table', 'Coffee table', 'Living room', 'table', 1100, 600, 430, '#ac825b', 'wood'],
  ['tv-console', 'TV console', 'Living room', 'cabinet', 1600, 420, 480, '#b59978', 'wood'],
  ['television', 'Television', 'Living room', 'tv', 1250, 160, 750, '#303a3e', 'plastic', 500],
  ['cube-shelf', 'Cube shelving', 'Living room', 'cubes', 1470, 390, 1470, '#e9e4d7', 'wood'],
  ['bookcase', 'Tall bookcase', 'Living room', 'shelf', 800, 300, 2020, '#d1b898', 'wood'],
  [
    'dining-table',
    'Rectangular dining table',
    'Dining room',
    'table',
    1800,
    900,
    750,
    '#a78059',
    'wood',
  ],
  [
    'round-table',
    'Round dining table',
    'Dining room',
    'roundtable',
    1100,
    1100,
    750,
    '#b68c63',
    'wood',
  ],
  ['dining-chair', 'Dining chair', 'Dining room', 'chair', 480, 520, 850, '#9b795a', 'wood'],
  ['sideboard', 'Sideboard', 'Dining room', 'cabinet', 1600, 450, 800, '#bba181', 'wood'],
  ['bar-stool', 'Bar stool', 'Dining room', 'stool', 420, 420, 750, '#977c60', 'wood'],
  ['desk', 'Writing desk', 'Home office', 'desk', 1400, 700, 750, '#c9ad8b', 'wood'],
  ['standing-desk', 'Standing desk', 'Home office', 'desk', 1600, 800, 1100, '#d8d6ca', 'wood'],
  [
    'office-chair',
    'Office chair',
    'Home office',
    'officechair',
    660,
    660,
    1150,
    '#4e585a',
    'fabric',
  ],
  ['monitor', 'Computer monitor', 'Home office', 'tv', 620, 200, 450, '#343c40', 'plastic', 750],
  ['filing-cabinet', 'Filing cabinet', 'Home office', 'drawers', 450, 550, 650, '#aab0b1', 'metal'],
  ['toilet', 'Toilet', 'Bathroom', 'toilet', 380, 700, 790, '#f1f0eb', 'ceramic'],
  ['bath', 'Bathtub', 'Bathroom', 'bath', 1700, 750, 570, '#efeee7', 'ceramic'],
  ['shower', 'Shower enclosure', 'Bathroom', 'shower', 900, 900, 2100, '#b1d5db', 'glass'],
  ['vanity', 'Vanity with basin', 'Bathroom', 'sink', 800, 500, 850, '#b69c81', 'wood'],
  ['mirror', 'Wall mirror', 'Bathroom', 'mirror', 700, 40, 900, '#c2d5d9', 'glass', 1000],
  ['washer', 'Washing machine', 'Laundry', 'washer', 600, 620, 850, '#e7e9e7', 'metal'],
  ['dryer', 'Tumble dryer', 'Laundry', 'washer', 600, 620, 850, '#c4cbd0', 'metal'],
  ['laundry-basket', 'Laundry basket', 'Laundry', 'basket', 450, 450, 600, '#c9ab7f', 'wood'],
  ['laundry-shelf', 'Utility shelving', 'Laundry', 'shelf', 900, 450, 1800, '#a6afb1', 'metal'],
  ['floor-lamp', 'Floor lamp', 'Lighting', 'lamp', 420, 420, 1600, '#e8dcc5', 'fabric'],
  ['table-lamp', 'Table lamp', 'Lighting', 'lamp', 300, 300, 500, '#e0cba9', 'fabric', 500],
  ['pendant', 'Pendant light', 'Lighting', 'pendant', 450, 450, 500, '#e2c6a5', 'metal', 2100],
  ['rug', 'Area rug', 'Decoration', 'slab', 2000, 1400, 15, '#b4a58c', 'fabric'],
  ['plant', 'Potted plant', 'Decoration', 'plant', 600, 600, 1200, '#a87854', 'ceramic'],
  ['art', 'Framed artwork', 'Decoration', 'art', 700, 40, 900, '#b8a18e', 'wood', 1300],
  ['curtain', 'Curtain panel', 'Decoration', 'curtain', 1400, 100, 2400, '#d3c9b9', 'fabric'],
  ['vase', 'Decorative vase', 'Decoration', 'vase', 220, 220, 350, '#c6a386', 'ceramic', 750],
  ['bed-queen', 'Queen bed', 'Bedroom', 'bed', 1700, 2100, 1000, '#c7b6a0', 'wood'],
  ['bed-compact', 'Small double bed', 'Bedroom', 'bed', 1300, 2050, 950, '#d7c6ab', 'wood'],
  [
    'wardrobe-wide',
    'Three-door wardrobe',
    'Bedroom',
    'wardrobe',
    1500,
    600,
    2360,
    '#ede9df',
    'paint',
  ],
  [
    'table-small',
    'Four-seat dining table',
    'Dining room',
    'table',
    1200,
    800,
    750,
    '#b68c63',
    'wood',
  ],
  ['desk-small', 'Compact desk', 'Home office', 'desk', 1000, 600, 750, '#c9ad8b', 'wood'],
  [
    'sink-single',
    'Single kitchen sink',
    'Kitchen',
    'sink-bowl',
    550,
    480,
    200,
    '#c0c9cc',
    'metal',
    700,
  ],
  [
    'sink-double',
    'Double kitchen sink',
    'Kitchen',
    'sink-double',
    800,
    480,
    200,
    '#c0c9cc',
    'metal',
    700,
  ],
  [
    'sink-undermount',
    'Undermount kitchen sink',
    'Kitchen',
    'sink-bowl',
    500,
    420,
    190,
    '#b8c2c7',
    'metal',
    710,
  ],
  [
    'tap-kitchen',
    'Kitchen gooseneck faucet',
    'Kitchen',
    'tap-tall',
    55,
    220,
    380,
    '#bfc9cd',
    'metal',
    900,
  ],
  [
    'tap-basin',
    'Basin mixer faucet',
    'Bathroom',
    'tap-short',
    60,
    160,
    150,
    '#bfc9cd',
    'metal',
    850,
  ],
  [
    'tap-wall',
    'Wall-mounted faucet',
    'Bathroom',
    'tap-wall',
    190,
    210,
    100,
    '#bfc9cd',
    'metal',
    1050,
  ],
  [
    'basin-counter',
    'Countertop washbasin',
    'Bathroom',
    'basin',
    500,
    400,
    150,
    '#f3f1ea',
    'ceramic',
    850,
  ],
  [
    'basin-wall',
    'Wall-mounted washbasin',
    'Bathroom',
    'basin',
    550,
    450,
    180,
    '#f3f1ea',
    'ceramic',
    700,
  ],
  [
    'basin-pedestal',
    'Pedestal washbasin',
    'Bathroom',
    'pedestal',
    550,
    460,
    850,
    '#f3f1ea',
    'ceramic',
  ],
  [
    'toilet-wall',
    'Wall-hung toilet',
    'Bathroom',
    'toilet-wall',
    370,
    550,
    350,
    '#f3f1ea',
    'ceramic',
    100,
  ],
  ['bidet', 'Floor-standing bidet', 'Bathroom', 'bidet', 370, 570, 400, '#f3f1ea', 'ceramic'],
  [
    'bath-freestanding',
    'Freestanding bathtub',
    'Bathroom',
    'bath-oval',
    1700,
    800,
    600,
    '#f3f1ea',
    'ceramic',
  ],
  [
    'bath-compact',
    'Compact built-in bathtub',
    'Bathroom',
    'bath',
    1500,
    700,
    550,
    '#f3f1ea',
    'ceramic',
  ],
  [
    'shower-walkin',
    'Walk-in shower',
    'Bathroom',
    'shower-walkin',
    1200,
    900,
    2100,
    '#b1d5db',
    'glass',
  ],
  [
    'shower-corner',
    'Corner shower enclosure',
    'Bathroom',
    'shower',
    800,
    800,
    2100,
    '#b1d5db',
    'glass',
  ],
  ['shower-tray', 'Shower tray', 'Bathroom', 'shower-tray', 1200, 800, 50, '#f3f1ea', 'ceramic'],
  [
    'shower-system',
    'Rain shower and mixer',
    'Bathroom',
    'shower-system',
    260,
    420,
    1100,
    '#bfc9cd',
    'metal',
    1000,
  ],
  [
    'vanity-double',
    'Double vanity with basins',
    'Bathroom',
    'vanity-double',
    1200,
    500,
    850,
    '#b69c81',
    'wood',
  ],
  [
    'vanity-floating',
    'Floating vanity with basin',
    'Bathroom',
    'sink',
    800,
    500,
    480,
    '#b69c81',
    'wood',
    370,
  ],
  ['utility-sink', 'Utility sink', 'Laundry', 'utility-sink', 600, 500, 850, '#f3f1ea', 'ceramic'],
  [
    'laundry-cabinet',
    'Laundry base cabinet',
    'Laundry',
    'cabinet',
    600,
    600,
    900,
    '#e7e1d7',
    'paint',
  ],
  [
    'wardrobe-narrow',
    'Single-door wardrobe',
    'Bedroom',
    'wardrobe',
    500,
    600,
    2010,
    '#e8e1d7',
    'paint',
  ],
  ['sofa-bed', 'Three-seat sofa bed', 'Living room', 'sofa', 2100, 950, 850, '#b1aa9f', 'fabric'],
  ['pantry', 'Tall pantry cabinet', 'Kitchen', 'wardrobe', 600, 600, 2100, '#e7e1d7', 'paint'],
  ['kitchen-cart', 'Kitchen cart', 'Kitchen', 'island', 1000, 600, 900, '#b9a184', 'wood'],
  ['wine-cooler', 'Wine cooler', 'Kitchen', 'appliance', 300, 570, 820, '#434b50', 'metal'],
  ['dining-bench', 'Dining bench', 'Dining room', 'bench', 1400, 400, 460, '#b89b78', 'wood'],
  [
    'shoe-cabinet',
    'Shoe storage cabinet',
    'Living room',
    'cabinet',
    800,
    300,
    1000,
    '#e4ddd0',
    'paint',
  ],
  ['laptop', 'Laptop computer', 'Home office', 'laptop', 350, 260, 240, '#a8b0b3', 'metal', 750],
  [
    'towel-rack',
    'Wall-mounted towel rack',
    'Bathroom',
    'towel-rack',
    500,
    150,
    700,
    '#bfc9cd',
    'metal',
    900,
  ],
  ['radiator', 'Panel radiator', 'Decoration', 'radiator', 1000, 110, 600, '#f1eee8', 'paint', 100],
  [
    'ceiling-light',
    'Flush ceiling light',
    'Lighting',
    'ceiling-light',
    400,
    400,
    120,
    '#eee8df',
    'ceramic',
    2580,
  ],
  [
    'shower-screen',
    'Fixed shower screen',
    'Bathroom',
    'shower-screen',
    900,
    30,
    2000,
    '#b1d5db',
    'glass',
    50,
  ],
];
const mounting: Record<string, string> = {
  'cabinet-wall': 'wall',
  'cabinet-wall-400': 'wall',
  'cabinet-wall-800': 'wall',
  counter: 'countertop',
  oven: 'inset',
  cooktop: 'countertop',
  microwave: 'countertop',
  hood: 'wall',
  television: 'countertop',
  monitor: 'countertop',
  mirror: 'wall',
  'table-lamp': 'countertop',
  pendant: 'ceiling',
  art: 'wall',
  curtain: 'wall',
  vase: 'countertop',
  'sink-single': 'inset',
  'sink-double': 'inset',
  'sink-undermount': 'inset',
  'tap-kitchen': 'countertop',
  'tap-basin': 'countertop',
  'tap-wall': 'wall',
  'basin-counter': 'countertop',
  'basin-wall': 'wall',
  'toilet-wall': 'wall',
  'shower-system': 'wall',
  'vanity-floating': 'wall',
  laptop: 'countertop',
  'towel-rack': 'wall',
  radiator: 'wall',
  'ceiling-light': 'ceiling',
  'shower-screen': 'wall',
};
export const CATALOG: readonly Product[] = Object.freeze(
  rows.map(([id, name, category, shape, width, depth, height, color, material, elevation = 0]) =>
    Object.freeze({
      id,
      name,
      category,
      shape,
      width,
      depth,
      height,
      color,
      material,
      elevation,
      mount: mounting[id] || 'floor',
    }),
  ),
);
export const CATEGORIES = [...new Set(CATALOG.map((o) => o.category))];
export const FURNITURE_MATERIALS: Record<string, string> = {
  wood: 'Wood',
  fabric: 'Fabric',
  leather: 'Leather',
  metal: 'Metal',
  glass: 'Glass',
  stone: 'Stone',
  ceramic: 'Ceramic',
  plastic: 'Plastic',
  paint: 'Painted finish',
};
export const getProduct = (id: string) => CATALOG.find((p) => p.id === id);
const CATALOG_ALIASES: Record<string, string> = {
  'sofa-3': 'couch settee',
  'sofa-2': 'couch loveseat settee',
  'sofa-bed': 'couch sleeper',
  sectional: 'corner couch chaise',
  fridge: 'refrigerator freezer',
  washer: 'washing laundry',
  dryer: 'tumble laundry',
  toilet: 'wc lavatory',
  'toilet-wall': 'wc wall hung',
  'basin-wall': 'sink lavatory',
  'office-chair': 'desk swivel chair',
  art: 'picture painting',
  radiator: 'heater heating',
  rug: 'carpet mat',
  television: 'tv screen',
  monitor: 'computer screen',
};
const catalogSearchIndex = new Map<string, string>();
function indexedSearchTerms(p: Product): string {
  if (!catalogSearchIndex.has(p.id))
    catalogSearchIndex.set(
      p.id,
      fold(
        searchTerms(p.name, p.category, FURNITURE_MATERIALS[p.material]) +
          ' ' +
          p.material +
          ' ' +
          (CATALOG_ALIASES[p.id] || '') +
          ' ' +
          (p.shape.includes('tap')
            ? 'tap faucet mixer'
            : p.shape.includes('basin')
              ? 'sink washbasin'
              : p.shape === 'toilet' || p.shape === 'toilet-wall'
                ? 'wc toilet'
                : p.shape),
      ),
    );
  return catalogSearchIndex.get(p.id) ?? '';
}
export function searchCatalog(query = '', category = 'All') {
  const q = fold(query).trim().split(/\s+/).filter(Boolean);
  return CATALOG.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      q.every((t) => indexedSearchTerms(p).includes(t)),
  );
}
export function createFurniture(product: Product, x: number, y: number, id: string): Furniture {
  return {
    id,
    kind: 'furniture',
    product: product.id,
    name: product.name,
    x,
    y,
    width: product.width,
    depth: product.depth,
    height: product.height,
    rotation: 0,
    elevation: product.elevation,
    color: product.color,
    material: product.material,
  };
}
export function validFurniture(o: Furniture | null | undefined) {
  return (
    !!o &&
    typeof o.id === 'string' &&
    o.kind === 'furniture' &&
    !!getProduct(o.product) &&
    typeof o.name === 'string' &&
    o.name.length <= 100 &&
    (['x', 'y', 'rotation', 'elevation', 'width', 'depth', 'height'] as const).every(
      (k) => Number.isFinite(o[k]) && Math.abs(o[k]) < 1e8,
    ) &&
    (['width', 'depth', 'height'] as const).every((k) => o[k] > 0) &&
    o.elevation >= 0 &&
    /^#[a-fA-F0-9]{6}$/.test(o.color) &&
    Object.hasOwn(FURNITURE_MATERIALS, o.material) &&
    (o.locked === undefined || typeof o.locked === 'boolean') &&
    (o.groupId === undefined ||
      (typeof o.groupId === 'string' && o.groupId.length > 0 && o.groupId.length <= 100))
  );
}
export const canElevate = (o: { product?: string; id: string }) =>
  getProduct(o.product ?? o.id)?.mount !== 'floor';
export const mountingLabel = (p: Product) =>
  (
    ({
      floor: 'Floor-standing',
      wall: 'Wall-mounted',
      ceiling: 'Suspended',
      countertop: 'Countertop',
      inset: 'Built-in',
    }) as Record<string, string>
  )[p.mount];
export function furniturePatch(o: Furniture, patch: Partial<Furniture>) {
  if (
    (['width', 'depth', 'height'] as const).some((k) => {
      const value = patch[k];
      return (
        k in patch &&
        value !== o[k] &&
        (value === undefined ||
          !Number.isFinite(value) ||
          value < MIN_OBJECT_SIZE ||
          value > MAX_OBJECT_SIZE)
      );
    })
  )
    return null;
  if ('elevation' in patch && !canElevate(o) && patch.elevation !== 0) return null;
  const next = { ...o, ...patch };
  return validFurniture(next) ? next : null;
}
const rad = (r: number) => (r * Math.PI) / 180;
const axes = (o: Pick<RectObject, 'rotation'>) => {
  const a = rad(o.rotation || 0);
  return [
    [Math.cos(a), Math.sin(a)],
    [-Math.sin(a), Math.cos(a)],
  ];
};
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1];
export function footprint(o: RectObject) {
  const [u, v] = axes(o);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => ({
    x: o.x + (a * u[0] * o.width) / 2 + (b * v[0] * o.depth) / 2,
    y: o.y + (a * u[1] * o.width) / 2 + (b * v[1] * o.depth) / 2,
  }));
}
function radius(o: RectObject, n: number[]) {
  const [u, v] = axes(o);
  return (Math.abs(dot(u, n)) * o.width) / 2 + (Math.abs(dot(v, n)) * o.depth) / 2;
}
export function overlaps(a: RectObject, b: RectObject) {
  if (
    (a.elevation || 0) + a.height <= (b.elevation || 0) + 1 ||
    (b.elevation || 0) + b.height <= (a.elevation || 0) + 1
  )
    return false;
  const d = [b.x - a.x, b.y - a.y];
  return [...axes(a), ...axes(b)].every(
    (n) => Math.abs(dot(d, n)) < radius(a, n) + radius(b, n) - 1,
  );
}
function wallBoxes(l: FurnitureLevel) {
  return l.walls.map((w) => ({
    x: (w.a.x + w.b.x) / 2,
    y: (w.a.y + w.b.y) / 2,
    width: Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) + w.thickness,
    depth: w.thickness,
    height: w.height,
    rotation: (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI,
    elevation: 0,
  }));
}
function wallSolids(l: FurnitureLevel) {
  const out: RectObject[] = [];
  for (const w of l.walls) {
    const dx = w.b.x - w.a.x,
      dy = w.b.y - w.a.y,
      L = Math.hypot(dx, dy),
      rotation = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (!L) continue;
    const add = (a: number, b: number, low: number, high: number) => {
      if (b <= a || high <= low) return;
      const t = (a + b) / 2 / L;
      out.push({
        x: w.a.x + dx * t,
        y: w.a.y + dy * t,
        width: b - a,
        depth: w.thickness,
        height: high - low,
        elevation: low,
        rotation,
      });
    };
    let cursor = -w.thickness / 2;
    for (const o of l.openings
      .filter((o) => o.wallId === w.id)
      .sort((a, b) => a.offset - b.offset)) {
      const start = o.offset - o.width / 2,
        end = o.offset + o.width / 2;
      add(cursor, start, 0, w.height);
      add(start, end, 0, o.sill);
      add(start, end, o.sill + o.height - (o.shape === 'arch' ? o.width / 2 : 0), w.height);
      cursor = end;
    }
    add(cursor, L + w.thickness / 2, 0, w.height);
  }
  return out;
}
// A host and its inset fixture may intentionally share volume. Other overlaps remain warnings.
const hosts = new Set([
  'cabinet',
  'island',
  'sink',
  'vanity-double',
  'slab',
  'desk',
  'table',
  'roundtable',
  'drawers',
  'utility-sink',
]);
const fixtures = new Set([
  'sink-bowl',
  'sink-double',
  'basin',
  'tap-tall',
  'tap-short',
  'tap-wall',
  'cooktop',
  'oven',
]);
function hosted(a: Furniture, b: Furniture) {
  const pa = getProduct(a.product),
    pb = getProduct(b.product);
  if (!pa || !pb) return false;
  if (pa.id === 'rug' || pb.id === 'rug') return true;
  if (
    pa.shape.startsWith('shower') &&
    pb.shape.startsWith('shower') &&
    pa.shape !== pb.shape &&
    [pa.shape, pb.shape].some((s) => s === 'shower-tray' || s === 'shower-system')
  )
    return true;
  const insideHost = (fixture: Furniture, host: Furniture, pf: Product, ph: Product) =>
    fixtures.has(pf.shape) &&
    hosts.has(ph.shape) &&
    fixture.elevation >= host.elevation + host.height - Math.max(fixture.height, 250) - 5 &&
    fixture.elevation <= host.elevation + host.height + 50 &&
    footprint(fixture).every((v) => {
      const [u, w] = axes(host),
        d = [v.x - host.x, v.y - host.y];
      return (
        Math.abs(dot(d, u)) <= host.width / 2 + 20 && Math.abs(dot(d, w)) <= host.depth / 2 + 20
      );
    });
  return insideHost(a, b, pa, pb) || insideHost(b, a, pb, pa);
}
export function collisions(l: FurnitureLevel, o: Furniture) {
  const hits: string[] = [];
  if (wallSolids(l).some((w) => overlaps(o, w))) hits.push('wall');
  if (l.columns.some((c) => overlaps(o, c))) hits.push('column');
  if ((l.furniture || []).some((f) => f.id !== o.id && overlaps(o, f) && !hosted(o, f)))
    hits.push('furniture');
  return hits;
}
export function snapFurniture(l: FurnitureLevel, o: Furniture, x: number, y: number, grid = 0) {
  if (!grid) return { x, y };
  const n = grid,
    threshold = Math.min(120, n / 2);
  const p = { ...o, x: Math.round(x / n) * n, y: Math.round(y / n) * n };
  // Snap a furniture edge to parallel wall/furniture edges when close; otherwise grid snap.
  for (const b of [...wallBoxes(l), ...(l.furniture || []).filter((f) => f.id !== o.id)]) {
    if (
      Math.hypot(p.x - b.x, p.y - b.y) >
      Math.hypot(p.width, p.depth) + Math.hypot(b.width, b.depth) + threshold
    )
      continue;
    const [u, v] = axes(b);
    for (const axis of [u, v]) {
      const other = axis === u ? v : u,
        d = [p.x - b.x, p.y - b.y];
      if (Math.abs(dot(d, other)) > radius(p, other) + radius(b, other) + threshold) continue;
      const gap = dot(d, axis),
        target = Math.sign(gap || 1) * (radius(b, axis) + radius(p, axis)),
        delta = target - gap;
      if (Math.abs(delta) <= threshold) {
        p.x += axis[0] * delta;
        p.y += axis[1] * delta;
      }
    }
  }
  return { x: p.x, y: p.y };
}
/** A corner on a room's inner wall face is inside, not outside. */
export function insideRoom(p: Point, poly: Point[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy),
      t = len ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len) : 0;
    if (
      len &&
      t >= -1e-8 &&
      t <= 1 + 1e-8 &&
      Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len < 0.001
    )
      return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      hit = !hit;
  }
  return hit;
}
const wallPreferred = new Set([
  'bed',
  'bunk',
  'wardrobe',
  'drawers',
  'cabinet',
  'fridge',
  'range',
  'appliance',
  'washer',
  'sink',
  'utility-sink',
  'toilet',
  'toilet-wall',
  'bidet',
  'shelf',
  'cubes',
  'desk',
  'sofa',
  'sectional',
  'shower',
  'shower-walkin',
  'bath',
  'pedestal',
  'vanity-double',
]);
/** With nearView enabled, prefer the room under the camera and the nearest
 * compatible free spot, rather than the first room or cabinet in storage order. */
export function findPlacement(
  l: FurnitureLevel,
  product: Product,
  rooms: Room[],
  center: Point,
  grid = 0,
  { nearView = false } = {},
) {
  const distance = (p: Point) => Math.hypot(p.x - center.x, p.y - center.y);
  const centroid = (r: Room) => ({
    x: r.points.reduce((s, p) => s + p.x, 0) / r.points.length,
    y: r.points.reduce((s, p) => s + p.y, 0) / r.points.length,
  });
  const ordered = nearView
    ? [...rooms].sort(
        (a, b) =>
          Number(insideRoom(center, b.points)) - Number(insideRoom(center, a.points)) ||
          distance(centroid(a)) - distance(centroid(b)),
      )
    : rooms;
  const inRoom = (item: Furniture, room: Room | null | undefined) =>
    !room || footprint(item).every((v) => insideRoom(v, room.points));
  if (product.mount === 'wall' || (product.mount === 'floor' && wallPreferred.has(product.shape))) {
    for (const room of ordered.length ? ordered : [null]) {
      const candidates: Furniture[] = [];
      for (const wall of l.walls) {
        const dx = wall.b.x - wall.a.x,
          dy = wall.b.y - wall.a.y,
          len = Math.hypot(dx, dy);
        if (len < product.width || !len) continue;
        const fractions = [0.5, 0.25, 0.75, 0.1, 0.9];
        if (nearView)
          fractions.unshift(
            Math.max(
              product.width / 2 / len,
              Math.min(
                1 - product.width / 2 / len,
                ((center.x - wall.a.x) * dx + (center.y - wall.a.y) * dy) / (len * len),
              ),
            ),
          );
        // Through-walls may bound multiple rooms; include each applicable segment.
        for (const seg of room?.segments || [])
          if (seg.wallId === wall.id) {
            for (const f of [0.5, 0.2, 0.8]) {
              const px = seg.a.x + (seg.b.x - seg.a.x) * f,
                py = seg.a.y + (seg.b.y - seg.a.y) * f;
              fractions.unshift(((px - wall.a.x) * dx + (py - wall.a.y) * dy) / (len * len));
            }
          }
        for (const t of fractions)
          for (const side of [1, -1]) {
            if (t * len < product.width / 2 - 0.001 || (1 - t) * len < product.width / 2 - 0.001)
              continue;
            const clearance = wall.thickness / 2 + product.depth / 2;
            const x = wall.a.x + dx * t - (dy / len) * clearance * side,
              y = wall.a.y + dy * t + (dx / len) * clearance * side;
            const rotation = (Math.atan2(dy, dx) * 180) / Math.PI + (side === 1 ? 0 : 180),
              item = { ...createFurniture(product, x, y, 'preview'), rotation };
            if (inRoom(item, room)) candidates.push(item);
          }
      }
      if (nearView) candidates.sort((a, b) => distance(a) - distance(b));
      for (const item of candidates)
        if (!collisions(l, item).length) return { x: item.x, y: item.y, rotation: item.rotation };
    }
  }
  if (['countertop', 'inset'].includes(product.mount)) {
    const available = [...(l.furniture || [])];
    if (nearView) available.sort((a, b) => distance(a) - distance(b));
    for (const host of available) {
      const hp = getProduct(host.product);
      if (!hp || !hosts.has(hp.shape) || host.width < product.width || host.depth < product.depth)
        continue;
      if (
        ['Kitchen', 'Bathroom', 'Laundry'].includes(product.category) &&
        hp.category !== product.category
      )
        continue;
      const o = createFurniture(product, host.x, host.y, 'preview');
      const elevation =
        host.elevation + host.height - (product.mount === 'inset' ? product.height : 0);
      const item = { ...o, elevation, rotation: host.rotation };
      if (!collisions(l, item).length)
        return { x: item.x, y: item.y, elevation, rotation: host.rotation };
    }
  }
  const candidates = nearView
    ? [center, ...ordered.map(centroid)]
    : [...rooms.map(centroid), center];
  for (const p of candidates.slice()) {
    for (let ring = 1; ring <= 4; ring++)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        candidates.push({ x: p.x + ring * 500 * Math.cos(a), y: p.y + ring * 500 * Math.sin(a) });
      }
  }
  if (nearView) candidates.sort((a, b) => distance(a) - distance(b));
  // Avoid leaving the currently viewed room just to save a few centimetres.
  const focused = nearView ? ordered.find((r) => insideRoom(center, r.points)) : null;
  for (const room of focused ? [focused, null] : [null])
    for (const p of candidates) {
      const o = createFurniture(product, p.x, p.y, 'preview'),
        q = snapFurniture(l, o, p.x, p.y, grid),
        item = { ...o, ...q };
      if (
        (room ? inRoom(item, room) : !rooms.length || rooms.some((r) => inRoom(item, r))) &&
        !collisions(l, item).length
      )
        return q;
    }
  return center;
}
/** Normalized procedural parts; all dimensions stay within the editable envelope. */
export function furnitureParts(shape: string): FurniturePart[] {
  const p: FurniturePart[] = [],
    box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      role = 'body',
      type = 'box',
    ) => p.push({ x, y, z, w, h, d, role, type }),
    rounded = (x: number, y: number, z: number, w: number, h: number, d: number, role = 'body') =>
      box(x, y, z, w, h, d, role, 'roundbox'),
    bowl = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      role = 'body',
      type = 'bowl',
    ) => box(x, y, z, w, h, d, role, type),
    cylinder = (x: number, y: number, z: number, w: number, h: number, d: number, role = 'body') =>
      box(x, y, z, w, h, d, role, 'cylinder'),
    legs = (top = 0.76) => {
      for (const x of [-0.4, 0.4])
        for (const z of [-0.4, 0.4]) box(x, top / 2, z, 0.085, top, 0.085, 'dark');
    };
  const table = (round = false) => {
    if (round) {
      for (const x of [-0.26, 0.26])
        for (const z of [-0.26, 0.26]) box(x, 0.44, z, 0.085, 0.88, 0.085, 'dark');
    } else legs(0.88);
    (round ? cylinder : box)(0, 0.94, 0, 1, 0.12, 1);
  };
  const bed = () => {
    box(0, 0.12, 0, 1, 0.24, 1);
    rounded(0, 0.3, 0, 0.96, 0.2, 0.95, 'light');
    box(0, 0.58, -0.46, 1, 0.84, 0.08);
    rounded(0, 0.42, 0.13, 0.94, 0.06, 0.65, 'accent');
    for (const x of [-0.24, 0.24]) rounded(x, 0.44, -0.28, 0.43, 0.12, 0.25, 'white');
  };
  switch (shape) {
    case 'bed':
      bed();
      break;
    case 'bunk':
      bed();
      box(0, 0.62, 0, 0.95, 0.1, 0.95);
      box(0, 0.72, 0, 0.94, 0.1, 0.94, 'light');
      for (const x of [-0.46, 0.46]) for (const z of [-0.46, 0.46]) box(x, 0.5, z, 0.08, 1, 0.08);
      for (let y = 0.12; y < 0.8; y += 0.15) box(0.42, y, 0.39, 0.12, 0.035, 0.28, 'dark');
      break;
    case 'sofa':
    case 'armchair':
    case 'sectional': {
      const sectional = shape === 'sectional',
        z = sectional ? -0.18 : 0,
        d = sectional ? 0.64 : 1;
      rounded(0, 0.23, z, 0.96, 0.3, d);
      for (const x of shape === 'armchair' ? [0] : [-0.2, 0.2])
        rounded(x, 0.43, z + 0.035, 0.38 + (shape === 'armchair' ? 0.35 : 0), 0.18, d * 0.71);
      for (const x of shape === 'armchair' ? [0] : [-0.22, 0.22])
        rounded(x, 0.71, z - d * 0.385, shape === 'armchair' ? 0.73 : 0.45, 0.56, d * 0.23);
      for (const x of [-0.43, 0.43]) rounded(x, 0.52, z, 0.14, 0.42, d);
      if (sectional) {
        rounded(-0.28, 0.25, 0.3, 0.42, 0.36, 0.4);
        rounded(-0.28, 0.45, 0.3, 0.42, 0.12, 0.4);
      }
      for (const x of [-0.39, 0.39])
        for (const k of [-0.34, 0.34]) box(x, 0.05, z + k * d, 0.08, 0.1, 0.08, 'dark');
      break;
    }
    case 'table':
      table();
      break;
    case 'roundtable':
      table(true);
      break;
    case 'desk':
      table();
      box(0.3, 0.64, -0.1, 0.3, 0.38, 0.72, 'body');
      box(0.3, 0.69, 0.27, 0.12, 0.035, 0.025, 'dark');
      break;
    case 'bench':
      legs(0.75);
      box(0, 0.88, 0, 1, 0.24, 1);
      break;
    case 'chair':
    case 'officechair':
    case 'stool': {
      const h = shape === 'stool' ? 0.85 : 0.45;
      if (shape === 'officechair') {
        cylinder(0, 0.17, 0, 0.12, 0.32, 0.12, 'dark');
        box(0, 0.04, 0, 0.88, 0.08, 0.14, 'dark');
        box(0, 0.04, 0, 0.14, 0.08, 0.88, 'dark');
      } else legs(h - 0.05);
      box(0, h, 0, 0.88, 0.12, 0.86);
      if (shape !== 'stool') {
        box(0, (h + 1) / 2, -0.38, 0.83, 1 - h, 0.15);
        if (shape === 'officechair')
          for (const x of [-0.42, 0.42]) {
            box(x, 0.7, 0, 0.12, 0.07, 0.7, 'dark');
            box(x, 0.58, 0, 0.07, 0.25, 0.12, 'dark');
          }
      }
      break;
    }
    case 'appliance':
      box(0, 0.5, -0.015, 0.98, 1, 0.97);
      box(0, 0.45, 0.48, 0.95, 0.86, 0.04);
      box(0, 0.91, 0.48, 0.95, 0.15, 0.04, 'dark');
      box(0, 0.81, 0.48, 0.7, 0.04, 0.05, 'metal');
      break;
    case 'wardrobe':
    case 'cabinet':
    case 'drawers':
    case 'island':
    case 'sink':
    case 'fridge': {
      box(0, 0.46, -0.03, 0.98, 0.9, 0.94);
      const count = shape === 'drawers' ? 4 : shape === 'fridge' ? 2 : 2;
      for (let i = 0; i < count; i++) {
        const horizontal = ['drawers', 'fridge'].includes(shape),
          w = horizontal ? 0.94 : 0.47,
          h = horizontal ? 0.9 / count : 0.9,
          x = horizontal ? 0 : (i - 0.5) * 0.49,
          y = horizontal ? 0.045 + ((i + 0.5) * 0.9) / count : 0.5;
        box(x, y, 0.465, w, h - 0.012, 0.065, 'body');
        box(horizontal ? 0.28 : x + 0.13, y, 0.505, 0.13, 0.045, 0.02, 'dark');
      }
      if (['island', 'cabinet'].includes(shape)) {
        box(0, 0.97, 0, 1, 0.06, 1, 'stone');
      }
      if (shape === 'sink') {
        box(0, 0.92, 0, 1, 0.06, 1, 'stone');
        bowl(0, 0.96, 0.035, 0.68, 0.08, 0.7, 'white', 'rectbowl');
        box(0, 0.92, -0.34, 0.075, 0.16, 0.23, 'metal', 'tap');
      }
      break;
    }
    case 'cubes':
    case 'shelf': {
      const n = shape === 'cubes' ? 4 : 5;
      for (const x of [-0.48, 0.48]) box(x, 0.5, 0, 0.04, 1, 1);
      for (let i = 0; i <= n; i++) box(0, 0.02 + (i * 0.96) / n, 0, 0.92, 0.04, 1);
      if (shape === 'cubes')
        for (let i = 1; i < 4; i++) box(-0.5 + i * 0.25, 0.5, 0, 0.04, 0.94, 1);
      break;
    }
    case 'oven':
    case 'range':
    case 'washer': {
      box(0, 0.5, -0.02, 1, 1, 0.96);
      box(0, 0.84, 0.47, 0.94, 0.2, 0.06, 'metal');
      if (shape === 'washer') {
        box(0, 0.44, 0.468, 0.78, 0.62, 0.065, 'metal', 'disc');
        box(0, 0.44, 0.482, 0.63, 0.48, 0.045, 'dark', 'disc');
        box(0, 0.44, 0.493, 0.54, 0.39, 0.014, 'screen', 'disc');
        for (const x of [-0.25, 0.25]) box(x, 0.84, 0.49, 0.11, 0.09, 0.02, 'dark', 'disc');
      } else {
        box(0, 0.41, 0.47, 0.88, 0.6, 0.06, 'dark');
        box(0, 0.66, 0.505, 0.74, 0.04, 0.02, 'metal');
      }
      if (shape === 'range')
        for (const x of [-0.25, 0.25])
          for (const z of [-0.23, 0.23]) cylinder(x, 0.99, z, 0.35, 0.02, 0.35, 'dark');
      break;
    }
    case 'cooktop':
      box(0, 0.47, 0, 1, 0.94, 1);
      for (const x of [-0.23, 0.23])
        for (const z of [-0.23, 0.23]) cylinder(x, 0.98, z, 0.35, 0.04, 0.35, 'dark');
      break;
    case 'tv':
      box(0, 0.58, 0, 1, 0.82, 0.22, 'dark');
      box(0, 0.58, 0.119, 0.92, 0.73, 0.02, 'screen');
      box(0, 0.14, 0, 0.09, 0.28, 0.16, 'metal');
      box(0, 0.035, 0, 0.48, 0.07, 0.8, 'dark');
      break;
    case 'toilet':
    case 'toilet-wall': {
      const wall = shape === 'toilet-wall';
      if (!wall) {
        rounded(0, 0.69, -0.3425, 0.9, 0.62, 0.315);
        rounded(0, 0.22, -0.02, 0.58, 0.44, 0.86);
        rounded(0, 0.32, -0.32, 0.72, 0.24, 0.31);
      } else rounded(0, 0.3, -0.25, 0.7, 0.6, 0.5);
      bowl(0, wall ? 0.65 : 0.47, 0.115, 0.96, wall ? 0.6 : 0.33, 0.73, 'body', 'toiletbowl');
      bowl(0, wall ? 0.95 : 0.64, 0.115, 0.99, 0.065, 0.75, 'white', 'ring');
      if (!wall) box(0, 0.985, -0.34, 0.22, 0.025, 0.13, 'metal');
      break;
    }
    case 'bidet':
      rounded(0, 0.3, -0.055, 0.62, 0.6, 0.89);
      bowl(0, 0.72, 0.03, 1, 0.56, 0.94, 'body');
      box(0, 0.88, -0.36, 0.1, 0.24, 0.21, 'metal', 'tap');
      break;
    case 'bath':
    case 'bath-oval': {
      if (shape === 'bath') bowl(0, 0.5, 0, 1, 1, 1, 'body', 'rectbowl');
      else bowl(0, 0.5, 0, 1, 1, 1, 'body', 'ovalbath');
      box(0.4, 0.98, 0, 0.1, 0.04, 0.16, 'metal');
      break;
    }
    case 'sink-bowl':
      bowl(0, 0.5, 0, 1, 1, 1, 'body', 'rectbowl');
      cylinder(0, 0.19, 0, 0.1, 0.018, 0.12, 'dark');
      break;
    case 'sink-double':
      for (const x of [-0.25, 0.25]) {
        bowl(x, 0.5, 0, 0.5, 1, 1, 'body', 'rectbowl');
        cylinder(x, 0.19, 0, 0.07, 0.018, 0.12, 'dark');
      }
      break;
    case 'basin':
      bowl(0, 0.5, 0, 1, 1, 1, 'body', 'rectbowl');
      cylinder(0, 0.19, 0, 0.09, 0.018, 0.12, 'metal');
      break;
    case 'pedestal':
      cylinder(0, 0.34, -0.07, 0.35, 0.68, 0.36, 'body');
      bowl(0, 0.8, 0.025, 1, 0.4, 0.95, 'body', 'rectbowl');
      break;
    case 'utility-sink':
      for (const x of [-0.42, 0.42])
        for (const z of [-0.4, 0.4]) box(x, 0.35, z, 0.07, 0.7, 0.07, 'metal');
      bowl(0, 0.85, 0, 1, 0.3, 1, 'body', 'rectbowl');
      break;
    case 'vanity-double':
      box(0, 0.4, -0.015, 0.98, 0.8, 0.97);
      for (const x of [-0.25, 0.25]) {
        box(x, 0.48, 0.47, 0.47, 0.6, 0.06);
        box(x, 0.73, 0.495, 0.16, 0.035, 0.02, 'metal');
        bowl(x, 0.88, 0.03, 0.46, 0.24, 0.88, 'white', 'rectbowl');
      }
      break;
    case 'tap-wall':
      box(0, 0.44, -0.45, 0.82, 0.62, 0.1, 'metal');
    case 'tap-tall':
    case 'tap-short':
      box(0, 0.5, 0, 1, 1, 1, 'body', 'tap');
      cylinder(0, 0.035, -0.31, 0.92, 0.07, 0.18);
      box(0, 0.22, -0.2, 0.8, 0.06, 0.22, 'body', 'roundbox');
      break;
    case 'shower':
    case 'shower-walkin':
    case 'shower-tray': {
      const tray = shape === 'shower-tray';
      bowl(0, tray ? 0.5 : 0.022, 0, 1, tray ? 1 : 0.044, 1, 'white', 'rectbowl');
      if (tray) break;
      const walk = shape === 'shower-walkin';
      box(-0.48, 0.53, 0, 0.018, 0.93, 1, 'glass');
      box(0, 0.53, -0.48, 1, 0.93, 0.018, 'glass');
      if (!walk) {
        box(0.48, 0.53, 0, 0.018, 0.93, 1, 'glass');
        box(0.2, 0.53, 0.48, 0.56, 0.93, 0.018, 'glass');
        box(0.05, 0.48, 0.49, 0.025, 0.15, 0.02, 'metal');
      }
      for (const x of [-0.49, 0.49])
        for (const z of walk ? [-0.49] : [-0.49, 0.49])
          box(x, 0.53, z, 0.026, 0.94, 0.026, 'metal');
      box(-0.49, 0.99, 0, 0.025, 0.02, 1, 'metal');
      box(0, 0.99, -0.49, 1, 0.02, 0.025, 'metal');
      break;
    }
    case 'shower-system':
      box(0, 0.17, -0.43, 0.88, 0.075, 0.14, 'metal');
      cylinder(0, 0.5, -0.34, 0.1, 0.96, 0.1, 'metal');
      box(0, 0.96, -0.02, 0.08, 0.035, 0.72, 'metal');
      cylinder(0, 0.94, 0.3, 0.82, 0.055, 0.4, 'metal');
      box(0, 0.17, -0.3, 0.88, 0.075, 0.26, 'metal');
      box(0.34, 0.48, -0.1, 0.1, 0.16, 0.1, 'metal', 'roundbox');
      break;
    case 'lamp':
      cylinder(0, 0.035, 0, 0.8, 0.07, 0.8, 'dark');
      cylinder(0, 0.44, 0, 0.09, 0.81, 0.09, 'metal');
      box(0, 0.81, 0, 1, 0.38, 1, 'body', 'shade');
      break;
    case 'pendant':
      cylinder(0, 0.91, 0, 0.15, 0.18, 0.15, 'metal');
      cylinder(0, 0.49, 0, 0.09, 0.7, 0.09, 'metal');
      box(0, 0.19, 0, 1, 0.38, 1, 'body', 'shade');
      break;
    case 'plant':
      cylinder(0, 0.18, 0, 0.58, 0.36, 0.58);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        box(
          Math.sin(a) * 0.23,
          0.55 + (i % 3) * 0.1,
          Math.cos(a) * 0.23,
          0.3,
          0.45,
          0.3,
          'green',
          'sphere',
        );
      }
      break;
    case 'basket':
      bowl(0, 0.5, 0, 1, 1, 1, 'body', 'basket');
      break;
    case 'vase':
      bowl(0, 0.5, 0, 1, 1, 1, 'body', 'vase');
      break;
    case 'mirror':
    case 'art':
      box(0, 0.5, -0.05, 1, 1, 0.9);
      box(0, 0.5, 0.44, 0.88, 0.88, 0.12, shape === 'mirror' ? 'glass' : 'accent');
      break;
    case 'curtain':
      for (let i = 0; i < 8; i++) cylinder(-0.44 + i * 0.125, 0.48, 0, 0.12, 0.96, 0.8);
      box(0, 0.98, 0, 1, 0.04, 1, 'metal');
      break;
    case 'hood':
      box(0, 0.14, 0, 1, 0.28, 1);
      box(0, 0.63, -0.19, 0.43, 0.74, 0.45);
      break;
    default:
      box(0, 0.5, 0, 1, 1, 1);
  }
  // Clamp tiny decorative overhangs inside the advertised bounding envelope.
  return p
    .map((part) => {
      const x0 = Math.max(-0.5, part.x - part.w / 2),
        x1 = Math.min(0.5, part.x + part.w / 2),
        y0 = Math.max(0, part.y - part.h / 2),
        y1 = Math.min(1, part.y + part.h / 2),
        z0 = Math.max(-0.5, part.z - part.d / 2),
        z1 = Math.min(0.5, part.z + part.d / 2);
      return {
        ...part,
        x: (x0 + x1) / 2,
        y: (y0 + y1) / 2,
        z: (z0 + z1) / 2,
        w: x1 - x0,
        h: y1 - y0,
        d: z1 - z0,
      };
    })
    .filter((q) => q.w > 0 && q.h > 0 && q.d > 0);
}
export const ROLE_COLORS: Record<string, string> = {
  dark: '#34393b',
  white: '#f7f4ed',
  light: '#e5dfd4',
  accent: '#8b9b9c',
  metal: '#adb7bc',
  stone: '#dadbd5',
  screen: '#42535c',
  glass: '#a6cbd3',
  green: '#58815b',
};
