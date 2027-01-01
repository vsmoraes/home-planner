import type { CabinetLayout, Product, Furniture } from '../domain/domain-types';
import { cabinetParts } from './cabinet-parts.mjs';
interface MaterialProfile {
  texture?: string;
  roughness: number;
  metalness: number;
}
import { furnitureParts, ROLE_COLORS } from '../domain/furniture.mjs';

// The same product-specific parts feed both the editor and offline previews.
// Coordinates remain normalized inside the original millimetre envelope.
export function visualParts(product: Product) {
  const shape = product.shape,
    id = product.id;
  if (product.layout) return cabinetParts(product as Product & { layout: CabinetLayout });
  let p = furnitureParts(shape);
  const add = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    role = 'body',
    type = 'box',
  ) => p.push({ x, y, z, w, h, d, role, type });
  const rounded = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    role = 'body',
  ) =>
    add(
      x,
      y,
      z,
      w,
      h,
      d,
      role,
      ['cushion', 'pillow', 'pillowAccent', 'linen', 'seat'].includes(role)
        ? 'softbox'
        : 'roundbox',
    );
  const cyl = (x: number, y: number, z: number, w: number, h: number, d: number, role = 'body') =>
    add(x, y, z, w, h, d, role, 'cylinder');
  if (shape === 'bed' || shape === 'bunk') {
    // Keep the full-depth frame/headboard. Layer a covered mattress, duvet,
    // turned-back edge, pillows and upholstered seams on top of it.
    p = p.filter((a) => a.role !== 'accent' && a.role !== 'white');
    rounded(0, 0.419, 0.14, 0.95, 0.065, 0.7, 'linen');
    rounded(0, 0.452, -0.155, 0.94, 0.045, 0.095, 'linenEdge');
    for (const x of id === 'bed-single' || id === 'bunk-bed' ? [0] : [-0.235, 0.235]) {
      const w = id === 'bed-single' || id === 'bunk-bed' ? 0.75 : 0.43;
      rounded(x, 0.459, -0.31, w, 0.115, 0.245, 'pillow');
      rounded(x, 0.505, -0.31, w * 0.85, 0.025, 0.17, 'pillow');
    }
    for (const x of [-0.44, 0.44]) rounded(x, 0.405, 0.16, 0.038, 0.045, 0.62, 'linenEdge');
    rounded(0, 0.395, 0.45, 0.9, 0.09, 0.07, 'linenEdge');
    // Folded throw, hem and fine tuft lines retain the canonical mattress footprint.
    rounded(0, 0.455, 0.34, 0.92, 0.035, 0.23, 'linenEdge');
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) rounded(x, 0.477, 0.34, 0.018, 0.012, 0.2, 'linen');

    if (shape === 'bunk') {
      rounded(0, 0.795, 0.12, 0.92, 0.07, 0.65, 'linen');
      rounded(0, 0.835, -0.29, 0.72, 0.1, 0.24, 'pillow');
      for (const x of [-0.47, 0.47]) add(x, 0.91, 0, 0.03, 0.065, 0.88, 'body');
    }
  } else if (['sofa', 'armchair', 'sectional'].includes(shape)) {
    p = [];
    const section = shape === 'sectional',
      z = section ? -0.18 : 0,
      d = section ? 0.64 : 1;
    const n = shape === 'armchair' ? 1 : id === 'sofa-3' || id === 'sofa-bed' ? 3 : 2;
    rounded(0, 0.215, z, 0.98, 0.3, d);
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * 0.79) / n,
        w = 0.79 / n - 0.012;
      rounded(x, 0.447, z + 0.06 * d, w, 0.185, d * 0.72, 'cushion');
      rounded(x, 0.733, z - 0.365 * d, w, 0.53, d * 0.27, 'cushion');
      add(x, 0.518, z + 0.403 * d, w * 0.84, 0.012, 0.014, 'seam');
      add(x, 0.936, z - 0.315 * d, w * 0.82, 0.012, 0.014, 'seam');
    }
    for (const x of [-0.437, 0.437]) {
      rounded(x, 0.511, z, 0.126, 0.42, d);
      rounded(x, 0.718, z, 0.13, 0.048, d * 0.94, 'cushion');
      add(x, 0.689, z + 0.47 * d, 0.09, 0.012, 0.016, 'seam');
    }
    if (section) {
      rounded(-0.28, 0.235, 0.3, 0.43, 0.33, 0.4);
      rounded(-0.28, 0.447, 0.3, 0.43, 0.185, 0.4, 'cushion');
      add(-0.28, 0.518, 0.49, 0.37, 0.012, 0.014, 'seam');
    }
    for (const x of [-0.38, 0.38])
      for (const k of [-0.36, 0.36]) add(x, 0.037, z + k * d, 0.07, 0.074, 0.07, 'leg');
    if (shape !== 'armchair') {
      rounded(-0.3, 0.64, z - 0.17 * d, 0.185, 0.21, 0.17, 'pillowAccent');
      rounded(0.3, 0.64, z - 0.17 * d, 0.185, 0.21, 0.17, 'pillow');
    }
  } else if (
    ['wardrobe', 'cabinet', 'drawers', 'island', 'sink', 'fridge', 'vanity-double'].includes(shape)
  ) {
    // Move handles onto the actual visible panel rather than clipping them
    // into a flat face. Cabinet backs are unmodified for exact wall contact.
    p = p.filter((a) => !(a.role === 'dark' && a.z > 0.47));
    p = p.map((a) => (a.role === 'body' && a.z > 0.4 ? { ...a, z: a.z - 0.016 } : a));
    const vertical = !['drawers', 'fridge'].includes(shape);
    if (id === 'wardrobe-narrow' || id === 'cabinet-wall-400') {
      p = p.filter((a) => !(a.role === 'body' && a.z > 0.4));
      add(0, 0.5, 0.445, 0.95, 0.9, 0.062, 'body');
    }
    if (id === 'wardrobe-wide') {
      p = p.filter((a) => !(a.role === 'body' && a.z > 0.4));
      for (const x of [-0.33, 0, 0.33]) add(x, 0.5, 0.445, 0.32, 0.88, 0.062, 'body');
    }
    if (shape === 'fridge') {
      for (const y of [0.27, 0.72]) rounded(-0.33, y, 0.489, 0.028, 0.28, 0.022, 'metal');
      add(0.23, 0.82, 0.496, 0.14, 0.075, 0.008, 'screen');
      for (let i = 0; i < 5; i++) add(0, 0.025 + i * 0.009, 0.475, 0.45, 0.004, 0.012, 'dark');
    } else if (vertical) {
      for (const x of id === 'wardrobe-wide'
        ? [-0.4, -0.07, 0.26]
        : id === 'wardrobe-narrow' || id === 'cabinet-wall-400'
          ? [0.36]
          : [-0.16, 0.16])
        rounded(x, 0.58, 0.491, 0.022, 0.13, 0.018, 'metal');
    } else
      for (let i = 0; i < 4; i++) rounded(0, 0.145 + i * 0.225, 0.491, 0.25, 0.026, 0.018, 'metal');
    if (['cabinet', 'island', 'sink', 'vanity-double'].includes(shape)) {
      add(0, 0.027, 0.455, 0.94, 0.054, 0.045, 'dark');
      if (['cabinet-base', 'cabinet-base-400', 'cabinet-base-800'].includes(id)) {
        // Cabinet width variants have proportionate drawer fronts and a recessed finger rail.
        p = p.filter(
          (a) => !(a.role === 'body' && a.z > 0.4) && !(a.role === 'metal' && a.z > 0.47),
        );
        const n = id === 'cabinet-base-400' ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const x = ((i - (n - 1) / 2) * 0.96) / n;
          rounded(x, 0.5, 0.455, 0.96 / n - 0.012, 0.78, 0.062, 'body');
          rounded(x, 0.875, 0.455, 0.96 / n - 0.012, 0.11, 0.062, 'body');
          add(x, 0.802, 0.488, 0.92 / n, 0.016, 0.018, 'dark');
        }
      }
      if (shape === 'cabinet' && id !== 'tv-console' && id !== 'sideboard')
        add(0, 0.949, 0.496, 0.98, 0.014, 0.006, 'stone');
      if (shape === 'sink') {
        p = p.filter((a) => !(a.role === 'stone' && a.w > 0.95));
        for (const x of [-0.42, 0.42]) add(x, 0.92, 0, 0.16, 0.06, 1, 'stone');
        add(0, 0.92, -0.42, 0.68, 0.06, 0.16, 'stone');
        add(0, 0.92, 0.455, 0.68, 0.06, 0.09, 'stone');
        cyl(0, 0.935, 0.035, 0.075, 0.015, 0.085, 'metal');
      }
    }
  } else if (['oven', 'range', 'washer', 'appliance'].includes(shape)) {
    p = p.filter((a) => !(a.type === 'disc' && a.y > 0.78));
    p = p.map((a) =>
      a.z > 0.44 && a.y > 0.76 && a.role !== 'body' ? { ...a, z: a.z - 0.018 } : a,
    );
    add(0.1, 0.885, 0.496, 0.22, 0.07, 0.008, 'screen');
    for (const x of [-0.33, -0.2, 0.34]) add(x, 0.88, 0.493, 0.065, 0.065, 0.014, 'metal', 'disc');
    if (shape === 'washer') {
      // Nested circular parts have spaced front faces rather than coincident
      // discs. Avoid z-fighting or moiré while orbiting.
      p = p.filter((a) => !(a.type === 'disc' && Math.abs(a.y - 0.44) < 0.001));
      add(0, 0.44, 0.455, 0.78, 0.62, 0.06, 'metal', 'disc');
      add(0, 0.44, 0.479, 0.66, 0.51, 0.025, 'dark', 'disc');
      add(0, 0.44, 0.491, 0.55, 0.42, 0.01, 'screen', 'disc');
      add(0, 0.44, 0.497, 0.52, 0.39, 0.005, 'glass', 'disc');
      rounded(-0.4, 0.87, 0.488, 0.15, 0.035, 0.016, 'dark');
    } else if (shape === 'range' || shape === 'oven') {
      p = p.map((a) =>
        a.role === 'dark' && Math.abs(a.y - 0.41) < 0.001 ? { ...a, z: 0.46, d: 0.06 } : a,
      );
      add(0, 0.41, 0.494, 0.76, 0.47, 0.008, 'screen');
      add(0, 0.34, 0.498, 0.62, 0.012, 0.004, 'metal');
    } else
      for (let i = 0; i < 5; i++) add(-0.3 + i * 0.15, 0.83, 0.496, 0.045, 0.01, 0.008, 'screen');
  } else if (['table', 'roundtable', 'desk'].includes(shape)) {
    if (shape !== 'roundtable') {
      for (const x of [-0.4, 0.4]) add(x, 0.83, 0, 0.045, 0.07, 0.77, 'body');
      add(0, 0.84, -0.39, 0.82, 0.07, 0.045, 'body');
      add(0, 0.84, 0.39, 0.82, 0.07, 0.045, 'body');
    }
    // Soften the exposed tabletop perimeter while keeping existing dimensions.
    p = p.map((part) =>
      part.y > 0.9 && part.type === 'box' ? { ...part, type: 'roundbox' } : part,
    );
    // Existing worktop remains the highest point.
  } else if (['chair', 'officechair', 'stool', 'bench'].includes(shape)) {
    const y = shape === 'stool' ? 0.85 : shape === 'bench' ? 0.88 : 0.45;
    if (shape !== 'bench')
      rounded(0, y + 0.045, 0, 0.85, 0.075, 0.82, shape === 'chair' ? 'seat' : 'cushion');
    if (shape === 'officechair') {
      rounded(0, 0.764, -0.382, 0.8, 0.42, 0.18, 'cushion');
      rounded(0, 0.97, -0.38, 0.63, 0.06, 0.18, 'cushion');
      for (const [x, z] of [
        [-0.43, 0],
        [0.43, 0],
        [0, -0.43],
        [0, 0.43],
      ]) {
        rounded(x, 0.05, z, 0.12, 0.1, 0.12, 'dark');
      }
    } else if (shape === 'chair') rounded(0, 0.765, -0.36, 0.75, 0.3, 0.14, 'seat');
  } else if (
    [
      'toilet',
      'toilet-wall',
      'bidet',
      'basin',
      'sink-bowl',
      'sink-double',
      'bath',
      'bath-oval',
      'pedestal',
      'utility-sink',
    ].includes(shape)
  ) {
    if (['bath', 'bath-oval'].includes(shape)) cyl(0.22, 0.19, 0, 0.04, 0.018, 0.062, 'metal');
    if (shape === 'toilet' || shape === 'toilet-wall')
      rounded(0, shape === 'toilet' ? 0.675 : 0.976, -0.18, 0.34, 0.023, 0.12, 'white');
    if (shape === 'bidet') cyl(0, 0.555, 0.025, 0.1, 0.018, 0.09, 'metal');
  } else if (shape === 'shower-system') {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++)
        cyl((i - 2) * 0.12, 0.907, 0.26 + (j - 1) * 0.09, 0.035, 0.018, 0.035, 'dark');
  } else if (['shower', 'shower-walkin'].includes(shape)) {
    // Small hardware on the glass, a drain in the tray.
    cyl(0.18, 0.043, 0.19, 0.085, 0.014, 0.085, 'metal');
    for (const y of [0.26, 0.78]) add(-0.474, y, 0.41, 0.028, 0.066, 0.085, 'metal');
  } else if (shape === 'lamp' || shape === 'pendant') {
    cyl(0, shape === 'lamp' ? 0.635 : 0.055, 0, 0.46, 0.045, 0.46, 'bulb');
  } else if (shape === 'plant') {
    p = p.filter((a) => a.role !== 'green');
    cyl(0, 0.35, 0, 0.52, 0.025, 0.52, 'soil');
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        x = Math.sin(a),
        z = Math.cos(a);
      cyl(x * 0.105, 0.49, z * 0.105, 0.027, 0.28, 0.027, 'stem');
      add(
        x * 0.27,
        0.61 + (i % 3) * 0.1,
        z * 0.27,
        0.13 + Math.abs(x) * 0.14,
        0.23 + (i % 3) * 0.05,
        0.13 + Math.abs(z) * 0.14,
        i % 2 ? 'leaf' : 'green',
        'leaf',
      );
    }
  } else if (shape === 'tv') {
    add(0, 0.58, 0.134, 0.88, 0.68, 0.007, 'display');
    add(0.43, 0.198, 0.126, 0.018, 0.015, 0.005, 'bulb');
  } else if (shape === 'art') {
    p = p.filter((a) => a.role !== 'accent');
    add(0, 0.5, 0.486, 0.88, 0.88, 0.022, 'linen');
    add(-0.17, 0.54, 0.499, 0.2, 0.4, 0.003, 'pillowAccent');
    add(0.14, 0.37, 0.499, 0.29, 0.26, 0.003, 'accent');
  } else if (shape === 'radiator') {
    p = [];
    for (let i = 0; i < 9; i++) rounded(-0.442 + i * 0.11, 0.52, 0, 0.1, 0.86, 1);
    add(0, 0.1, 0, 0.94, 0.06, 0.73, 'body');
    add(0, 0.95, 0, 0.94, 0.04, 0.7, 'body');
  } else if (shape === 'towel-rack') {
    p = [];
    for (const x of [-0.44, 0.44]) add(x, 0.5, -0.35, 0.055, 1, 0.3, 'metal');
    for (const y of [0.19, 0.4, 0.61, 0.82]) add(0, y, 0.1, 0.92, 0.055, 0.12, 'metal');
    rounded(-0.08, 0.44, 0.17, 0.55, 0.49, 0.18, 'linen');
    rounded(-0.08, 0.47, 0.28, 0.55, 0.28, 0.075, 'linenEdge');
  } else if (shape === 'laptop') {
    p = [];
    rounded(0, 0.045, 0.11, 1, 0.09, 0.78, 'body');
    add(0, 0.53, -0.42, 1, 0.94, 0.06, 'dark');
    add(0, 0.54, -0.38, 0.92, 0.83, 0.02, 'display');
    add(0, 0.099, 0.1, 0.82, 0.025, 0.49, 'dark');
    add(0, 0.11, 0.39, 0.3, 0.019, 0.19, 'metal');
  } else if (shape === 'ceiling-light') {
    p = [];
    cyl(0, 0.9, 0, 0.65, 0.16, 0.65, 'metal');
    cyl(0, 0.49, 0, 1, 0.8, 1, 'body');
    cyl(0, 0.075, 0, 0.88, 0.15, 0.88, 'bulb');
  } else if (shape === 'shower-screen') {
    p = [];
    add(0, 0.5, 0, 0.98, 1, 0.14, 'glass');
    for (const x of [-0.49, 0.49]) add(x, 0.5, 0, 0.02, 1, 0.4, 'metal');
    add(0, 0.99, 0, 1, 0.02, 0.4, 'metal');
  }
  return p
    .map((a) => {
      const x0 = Math.max(-0.5, a.x - a.w / 2),
        x1 = Math.min(0.5, a.x + a.w / 2),
        y0 = Math.max(0, a.y - a.h / 2),
        y1 = Math.min(1, a.y + a.h / 2),
        z0 = Math.max(-0.5, a.z - a.d / 2),
        z1 = Math.min(0.5, a.z + a.d / 2);
      return {
        ...a,
        x: (x0 + x1) / 2,
        y: (y0 + y1) / 2,
        z: (z0 + z1) / 2,
        w: x1 - x0,
        h: y1 - y0,
        d: z1 - z0,
      };
    })
    .filter((a) => a.w > 0.0001 && a.h > 0.0001 && a.d > 0.0001);
}
export const MATERIAL_PROFILES: Record<string, MaterialProfile> = {
  wood: { texture: 'woodgrain', roughness: 0.6, metalness: 0 },
  fabric: { texture: 'weave', roughness: 0.96, metalness: 0 },
  leather: { texture: 'leather', roughness: 0.55, metalness: 0 },
  metal: { texture: 'brushed', roughness: 0.32, metalness: 0.4 },
  glass: { roughness: 0.16, metalness: 0 },
  stone: { texture: 'marble', roughness: 0.46, metalness: 0 },
  ceramic: { roughness: 0.3, metalness: 0 },
  plastic: { roughness: 0.55, metalness: 0 },
  paint: { roughness: 0.82, metalness: 0 },
  mirror: { roughness: 0.06, metalness: 1 },
  handle: { roughness: 0.35, metalness: 0.75 },
};
const tint = (hex: string, factor: number) =>
  '#' +
  (hex.slice(1).match(/../g) ?? [])
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(parseInt(v, 16) * factor)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export function furnitureFinish(o: Pick<Furniture, 'color' | 'material'>, role: string) {
  const color = o.color;
  const special: Record<string, [string, string]> = {
    cushion: [tint(color, 1.04), o.material],
    seam: [tint(color, 0.73), o.material],
    leg: ['#504038', 'wood'],
    linen: ['#e4ded2', 'fabric'],
    linenEdge: ['#c4b8a5', 'fabric'],
    pillow: ['#f4eee5', 'fabric'],
    pillowAccent: ['#9ca99b', 'fabric'],
    seat: [o.material === 'wood' ? '#d1c1ab' : color, 'fabric'],
    bulb: ['#fff0cf', 'ceramic'],
    soil: ['#57493b', 'paint'],
    leaf: ['#6d8956', 'paint'],
    stem: ['#607d50', 'paint'],
    display: ['#30414a', 'plastic'],
    stone: [ROLE_COLORS.stone, 'stone'],
    metal: [ROLE_COLORS.metal, 'metal'],
    glass: [ROLE_COLORS.glass, 'glass'],
    white: [ROLE_COLORS.white, 'ceramic'],
    interior: ['#f0ede7', 'paint'],
    plinth: [tint(color, 0.8), 'paint'],
    joint: [tint(color, 0.45), 'paint'],
    handle: ['#8d9294', 'handle'],
    mirror: ['#d5dfe0', 'mirror'],
  };
  const [base, finish] =
    role === 'body' ? [color, o.material] : special[role] || [ROLE_COLORS[role] || color, 'paint'];
  return {
    color: base,
    finish,
    ...(MATERIAL_PROFILES[finish] || MATERIAL_PROFILES.paint),
    transparent: finish === 'glass',
  };
}
