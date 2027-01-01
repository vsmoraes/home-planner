/** Bounced light for the 3D view, independent of Three.js and the DOM.
 * A coarse grid of probes stores the light arriving from every direction as
 * first-order spherical harmonics. Rays are traced against the same boxes the
 * view is built from, so light enters through windows and stops at walls.
 * Lengths are metres in scene space; colours are linear. */
import type { Point } from './domain-types';
export type Vec3 = [number, number, number];
export interface LightBox {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotation: number;
  color: Vec3;
}
export interface LightRoom {
  points: Point[];
  height: number;
  color: Vec3;
}
export interface LightScene {
  boxes: LightBox[];
  rooms: LightRoom[];
  lamps: { x: number; y: number; z: number; power: Vec3 }[];
  /** Windows and outside doors. `rotation` turns the local x axis along the wall. */
  portals: { x: number; y: number; z: number; width: number; height: number; rotation: number }[];
  /** Unit vector towards the sun. */
  sun: Vec3;
  sunColor: Vec3;
  sky: Vec3;
  /** False for the open dollhouse. */
  roof: boolean;
}
export interface LightVolume {
  size: Vec3;
  min: Vec3;
  cell: Vec3;
  /** Per colour channel: constant term, then x, y and z. */
  channels: [Float32Array, Float32Array, Float32Array];
}
const CEILING: Vec3 = [0.8, 0.79, 0.77],
  EPS = 1e-4;
interface Solid extends LightBox {
  c: number;
  s: number;
  hx: number;
  hy: number;
  hz: number;
}
const inside = (ps: Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) {
    const a = ps[i],
      b = ps[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
};
/** Evenly spread directions, the same for every probe so the result is smooth. */
export function directions(count: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) * 2) / count,
      r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  });
}
/** Light falling on a surface facing `n`. The plain linear formula goes black
 * opposite a bright window; this non-linear fit never turns negative. */
export function irradiance(e: number, x: number, y: number, z: number, n: Vec3) {
  const length = Math.hypot(x, y, z);
  if (e <= 0 || length < 1e-7) return Math.max(0, e);
  const ratio = Math.min(0.98, length / 2 / e),
    q = 0.5 + (0.5 * (x * n[0] + y * n[1] + z * n[2])) / length,
    p = 1 + 2 * ratio,
    a = (1 - ratio) / (1 + ratio);
  return e * (a + (1 - a) * (p + 1) * Math.pow(Math.max(0, q), p));
}
export function bakeLight(
  scene: LightScene,
  { spacing = 0.3, rays = 128, bounces = 3, maxProbes = 24000 } = {},
): LightVolume | null {
  const { rooms, lamps, sun, sunColor, sky, roof } = scene;
  if (!rooms.length) return null;
  const all = rooms.flatMap((r) => r.points),
    x0 = Math.min(...all.map((p) => p.x)),
    x1 = Math.max(...all.map((p) => p.x)),
    z0 = Math.min(...all.map((p) => p.y)),
    z1 = Math.max(...all.map((p) => p.y)),
    top = Math.max(...rooms.map((r) => r.height));
  spacing = Math.max(spacing, Math.cbrt(((x1 - x0) * (z1 - z0) * top) / maxProbes));
  const size = [x1 - x0, top, z1 - z0].map((v) => Math.max(3, Math.ceil(v / spacing))) as Vec3,
    [nx, ny, nz] = size,
    cell: Vec3 = [(x1 - x0) / nx, top / ny, (z1 - z0) / nz],
    min: Vec3 = [x0, 0, z0],
    total = nx * ny * nz;
  const solids: Solid[] = scene.boxes.map((b) => ({
    ...b,
    c: Math.cos(b.rotation),
    s: Math.sin(b.rotation),
    hx: b.width / 2,
    hy: b.height / 2,
    hz: b.depth / 2,
  }));
  // Which room covers a spot, on a fine floor raster, instead of polygon tests per ray.
  const step = 0.05,
    rw = Math.ceil((x1 - x0) / step) + 1,
    rh = Math.ceil((z1 - z0) / step) + 1,
    raster = new Int16Array(rw * rh).fill(-1);
  for (let j = 0; j < rh; j++)
    for (let i = 0; i < rw; i++)
      raster[j * rw + i] = rooms.findIndex((r) =>
        inside(r.points, x0 + (i + 0.5) * step, z0 + (j + 0.5) * step),
      );
  const roomAt = (x: number, z: number) => {
    const i = Math.floor((x - x0) / step),
      j = Math.floor((z - z0) / step);
    return i < 0 || j < 0 || i >= rw || j >= rh ? -1 : raster[j * rw + i];
  };
  // Boxes in a tree, so a ray only meets the few it passes near.
  interface Node {
    lo: Vec3;
    hi: Vec3;
    items: Solid[] | null;
    a?: Node;
    b?: Node;
  }
  const reach = (b: Solid): Vec3 => [
    Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz,
    b.hy,
    Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz,
  ];
  function build(items: Solid[]): Node {
    const lo: Vec3 = [1e9, 1e9, 1e9],
      hi: Vec3 = [-1e9, -1e9, -1e9];
    for (const b of items) {
      const e = reach(b);
      [b.x, b.y, b.z].forEach((v, i) => {
        lo[i] = Math.min(lo[i], v - e[i]);
        hi[i] = Math.max(hi[i], v + e[i]);
      });
    }
    if (items.length <= 3) return { lo, hi, items };
    const axis = hi[0] - lo[0] > hi[2] - lo[2] ? 'x' : 'z',
      sorted = [...items].sort((p, q) => p[axis] - q[axis]),
      half = sorted.length >> 1;
    return { lo, hi, items: null, a: build(sorted.slice(0, half)), b: build(sorted.slice(half)) };
  }
  const tree = build(solids),
    stack: Node[] = [];
  // Nearest solid along a ray. The face normal is only needed for that one.
  let hitT = 0,
    hitBox: Solid | null = null,
    hitAxis = 0,
    hitSign = 0;
  function trace(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    far: number,
    any = false,
  ) {
    hitT = far;
    hitBox = null;
    const ix = 1 / (dx || 1e-9),
      iy = 1 / (dy || 1e-9),
      iz = 1 / (dz || 1e-9);
    stack.length = 0;
    stack.push(tree);
    while (stack.length) {
      const node = stack.pop()!,
        { lo, hi } = node,
        ax = (lo[0] - ox) * ix,
        bx = (hi[0] - ox) * ix,
        ay = (lo[1] - oy) * iy,
        by = (hi[1] - oy) * iy,
        az = (lo[2] - oz) * iz,
        bz = (hi[2] - oz) * iz;
      const enter = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)),
        leave = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
      if (leave < 0 || enter > leave || enter > hitT) continue;
      if (!node.items) {
        stack.push(node.a!, node.b!);
        continue;
      }
      for (const b of node.items) {
        const px = ox - b.x,
          py = oy - b.y,
          pz = oz - b.z;
        const ly = dy || 1e-9,
          ty1 = (-b.hy - py) / ly,
          ty2 = (b.hy - py) / ly;
        let near = Math.min(ty1, ty2),
          end = Math.max(ty1, ty2),
          axis = 1,
          sign = ly > 0 ? -1 : 1;
        if (end < EPS || near > hitT) continue;
        const lx = b.c * dx - b.s * dz || 1e-9,
          qx = b.c * px - b.s * pz,
          tx1 = (-b.hx - qx) / lx,
          tx2 = (b.hx - qx) / lx,
          nearX = Math.min(tx1, tx2);
        if (nearX > near) {
          near = nearX;
          axis = 0;
          sign = lx > 0 ? -1 : 1;
        }
        end = Math.min(end, Math.max(tx1, tx2));
        if (near > end || end < EPS) continue;
        const lz = b.s * dx + b.c * dz || 1e-9,
          qz = b.s * px + b.c * pz,
          tz1 = (-b.hz - qz) / lz,
          tz2 = (b.hz - qz) / lz,
          nearZ = Math.min(tz1, tz2);
        if (nearZ > near) {
          near = nearZ;
          axis = 2;
          sign = lz > 0 ? -1 : 1;
        }
        end = Math.min(end, Math.max(tz1, tz2));
        if (near > end || near < EPS || near >= hitT) continue;
        hitT = near;
        hitBox = b;
        hitAxis = axis;
        hitSign = sign;
        if (any) return true;
      }
    }
    return hitBox !== null;
  }
  const roofed = (
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    far: number,
  ) => {
    if (!roof || dy <= 0) return false;
    const t = (top - oy) / dy;
    return t < far && roomAt(ox + dx * t, oz + dz * t) >= 0;
  };
  const fresh = (): [Float32Array, Float32Array, Float32Array] => [
    new Float32Array(total * 4),
    new Float32Array(total * 4),
    new Float32Array(total * 4),
  ];
  const valid = new Uint8Array(total);
  let previous = fresh();
  function stored(channel: number, x: number, y: number, z: number, n: Vec3) {
    // Step off the surface so the lookup stays on the lit side of a thin wall.
    const gx = Math.min(
        nx - 1,
        Math.max(0, Math.round((x + n[0] * cell[0] * 0.6 - x0) / cell[0] - 0.5)),
      ),
      gy = Math.min(ny - 1, Math.max(0, Math.round((y + n[1] * cell[1] * 0.6) / cell[1] - 0.5))),
      gz = Math.min(
        nz - 1,
        Math.max(0, Math.round((z + n[2] * cell[2] * 0.6 - z0) / cell[2] - 0.5)),
      );
    const k = (gz * ny * nx + gy * nx + gx) * 4,
      v = previous[channel];
    return irradiance(v[k], v[k + 1], v[k + 2], v[k + 3], n);
  }
  const incoming: Vec3 = [0, 0, 0];
  /** Light leaving a surface point: sun, lamps and the previous bounce. */
  function leaving(x: number, y: number, z: number, n: Vec3, color: Vec3, outdoors: boolean) {
    let lit = roof ? 0 : n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2];
    const sx = x + n[0] * 0.003,
      sy = y + n[1] * 0.003,
      sz = z + n[2] * 0.003;
    if (lit > 0) {
      const blocked =
        roofed(sx, sy, sz, sun[0], sun[1], sun[2], 1e3) ||
        trace(sx, sy, sz, sun[0], sun[1], sun[2], 60, true);
      if (blocked) lit = 0;
    } else lit = 0;
    for (let c = 0; c < 3; c++) {
      const bounce = outdoors ? sky[c] * Math.PI * 0.8 : stored(c, x, y, z, n);
      incoming[c] = (color[c] / Math.PI) * (sunColor[c] * lit + bounce);
    }
  }
  function lampAt(l: LightScene['lamps'][number], x: number, y: number, z: number, n: Vec3 | null) {
    const dx = l.x - x,
      dy = l.y - y,
      dz = l.z - z,
      d = Math.max(0.15, Math.hypot(dx, dy, dz));
    if (d > 7) return 0;
    const facing = n ? (dx * n[0] + dy * n[1] + dz * n[2]) / d : 1;
    if (facing <= 0 || trace(x, y, z, dx / d, dy / d, dz / d, d - 0.05, true)) return 0;
    return facing / Math.max(0.2, d * d);
  }
  // Small windows and sun patches are too easy to miss with evenly spread rays,
  // which shows up as blotches. Under a roof they are sampled on purpose.
  const panes: { p: Vec3; n: Vec3; area: number }[] = [],
    patches: { p: Vec3; n: Vec3; power: Vec3 }[] = [];
  if (roof)
    for (const o of scene.portals) {
      const c = Math.cos(o.rotation),
        s = Math.sin(o.rotation),
        front = roomAt(o.x + s * 0.35, o.z + c * 0.35),
        back = roomAt(o.x - s * 0.35, o.z - c * 0.35);
      if (front < 0 === back < 0) continue;
      const out = front < 0 ? 1 : -1,
        n: Vec3 = [s * out, 0, c * out],
        across = Math.max(2, Math.round(o.width / 0.35)),
        up = Math.max(2, Math.round(o.height / 0.35)),
        area = (o.width * o.height) / (across * up);
      for (let i = 0; i < across; i++)
        for (let j = 0; j < up; j++) {
          const a = ((i + 0.5) / across - 0.5) * o.width,
            p: Vec3 = [o.x + c * a, o.y + ((j + 0.5) / up - 0.5) * o.height, o.z - s * a];
          panes.push({ p, n, area });
          const facing = n[0] * sun[0] + n[2] * sun[2];
          if (facing <= 0.05 || Math.max(...sunColor) <= 0) continue;
          // Follow the sunbeam inside to where it lands; that spot becomes a light.
          const far = p[1] / sun[1];
          if (trace(p[0], p[1], p[2], sun[0], sun[1], sun[2], 1.5, true)) continue;
          trace(p[0], p[1], p[2], -sun[0], -sun[1], -sun[2], far);
          const b = hitBox as Solid | null,
            t = hitT,
            q: Vec3 = [p[0] - sun[0] * t, p[1] - sun[1] * t, p[2] - sun[2] * t];
          let m: Vec3 = [0, 1, 0],
            color: Vec3;
          if (b) {
            color = b.color;
            if (hitAxis !== 1) {
              const e = hitAxis === 0 ? hitSign : 0,
                f = hitAxis === 2 ? hitSign : 0;
              m = [b.c * e + b.s * f, 0, -b.s * e + b.c * f];
            }
          } else {
            const room = roomAt(q[0], q[2]);
            if (room < 0) continue;
            color = rooms[room].color;
          }
          const flux = (area * facing) / Math.PI;
          patches.push({
            p: [q[0] + m[0] * 0.02, q[1] + m[1] * 0.02, q[2] + m[2] * 0.02],
            n: m,
            power: color.map((v, k) => v * sunColor[k] * flux) as Vec3,
          });
        }
    }
  const direct = fresh();
  function add(
    target: Float32Array[],
    i: number,
    k: number,
    dx: number,
    dy: number,
    dz: number,
    c: number,
  ) {
    const v = target[c];
    v[i * 4] += k / 4;
    v[i * 4 + 1] += (k * dx) / 2;
    v[i * 4 + 2] += (k * dy) / 2;
    v[i * 4 + 3] += (k * dz) / 2;
  }
  function gather(i: number, x: number, y: number, z: number) {
    for (const { p, n, area } of panes) {
      const dx = p[0] - x,
        dy = p[1] - y,
        dz = p[2] - z,
        d2 = Math.max(0.06, dx * dx + dy * dy + dz * dz),
        d = Math.sqrt(d2),
        cos = (dx * n[0] + dz * n[2]) / d;
      if (cos <= 0) continue;
      const solid = (area * cos) / d2;
      if (solid < 0.0006 || trace(x, y, z, dx / d, dy / d, dz / d, d - 0.12, true)) continue;
      const up = dy / d;
      for (let c = 0; c < 3; c++)
        add(
          direct,
          i,
          solid * sky[c] * (up > 0 ? 1.15 - 0.45 * up : 0.45 + 0.35 * up),
          dx / d,
          up,
          dz / d,
          c,
        );
    }
    for (const { p, n, power } of patches) {
      const dx = p[0] - x,
        dy = p[1] - y,
        dz = p[2] - z,
        d2 = Math.max(0.12, dx * dx + dy * dy + dz * dz),
        d = Math.sqrt(d2),
        cos = -(dx * n[0] + dy * n[1] + dz * n[2]) / d;
      if (cos <= 0 || (power[0] * cos) / d2 < 0.0008) continue;
      if (trace(x, y, z, dx / d, dy / d, dz / d, d - 0.03, true)) continue;
      for (let c = 0; c < 3; c++) add(direct, i, (power[c] * cos) / d2, dx / d, dy / d, dz / d, c);
    }
    for (const l of lamps) {
      const e = lampAt(l, x, y, z, null);
      if (!e) continue;
      const dx = l.x - x,
        dy = l.y - y,
        dz = l.z - z,
        d = Math.hypot(dx, dy, dz) || 1;
      for (let c = 0; c < 3; c++) add(direct, i, l.power[c] * e, dx / d, dy / d, dz / d, c);
    }
  }
  const dirs = directions(rays),
    normal: Vec3 = [0, 0, 0],
    UP: Vec3 = [0, 1, 0],
    DOWN: Vec3 = [0, -1, 0],
    GROUND: Vec3 = [0.2, 0.22, 0.13];
  for (let k = 0, i = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let h = 0; h < nx; h++, i++) {
        const x = x0 + (h + 0.5) * cell[0],
          y = (j + 0.5) * cell[1],
          z = z0 + (k + 0.5) * cell[2];
        if (roomAt(x, z) < 0) continue;
        valid[i] = solids.some((b) => {
          const px = x - b.x,
            pz = z - b.z;
          return (
            Math.abs(y - b.y) < b.hy &&
            Math.abs(b.c * px - b.s * pz) < b.hx &&
            Math.abs(b.s * px + b.c * pz) < b.hz
          );
        })
          ? 0
          : 1;
        if (valid[i]) gather(i, x, y, z);
      }
  previous = direct;
  for (let pass = 0; pass < bounces; pass++) {
    const next = fresh();
    for (let k = 0, i = 0; k < nz; k++)
      for (let j = 0; j < ny; j++)
        for (let h = 0; h < nx; h++, i++) {
          if (!valid[i]) continue;
          const x = x0 + (h + 0.5) * cell[0],
            y = (j + 0.5) * cell[1],
            z = z0 + (k + 0.5) * cell[2];
          for (const [dx, dy, dz] of dirs) {
            let far = 1e3,
              surface = 0;
            if (dy < 0) {
              far = -y / dy;
              surface = 1;
            } else if (roof && dy > 0) {
              const t = (top - y) / dy;
              if (roomAt(x + dx * t, z + dz * t) >= 0) {
                far = t;
                surface = 2;
              }
            }
            trace(x, y, z, dx, dy, dz, far);
            const t = hitT,
              b = hitBox as Solid | null,
              px = x + dx * t,
              py = y + dy * t,
              pz = z + dz * t;
            if (b) {
              if (hitAxis === 1) {
                normal[0] = normal[2] = 0;
                normal[1] = hitSign;
              } else {
                const a = hitAxis === 0 ? hitSign : 0,
                  e = hitAxis === 2 ? hitSign : 0;
                normal[0] = b.c * a + b.s * e;
                normal[1] = 0;
                normal[2] = -b.s * a + b.c * e;
              }
              leaving(px, py, pz, normal, b.color, false);
            } else if (surface === 1) {
              const room = roomAt(px, pz);
              leaving(px, 0, pz, UP, room < 0 ? GROUND : rooms[room].color, room < 0);
            } else if (surface === 2) leaving(px, top, pz, DOWN, CEILING, false);
            else {
              const glow = 1.15 - 0.45 * dy;
              for (let c = 0; c < 3; c++) incoming[c] = roof ? 0 : sky[c] * glow;
            }
            for (let c = 0; c < 3; c++) {
              const v = next[c],
                e = incoming[c];
              v[i * 4] += e;
              v[i * 4 + 1] += e * dx;
              v[i * 4 + 2] += e * dy;
              v[i * 4 + 3] += e * dz;
            }
          }
          for (let c = 0; c < 3; c++) {
            const v = next[c];
            v[i * 4] *= Math.PI / rays;
            for (let q = 1; q < 4; q++) v[i * 4 + q] *= (2 * Math.PI) / rays;
          }
          for (let c = 0; c < 3; c++)
            for (let q = i * 4; q < i * 4 + 4; q++) next[c][q] += direct[c][q];
        }
    // Probes inside solids or outdoors borrow from lit neighbours, so filtering
    // never pulls darkness or daylight through a wall.
    const known = valid.slice();
    for (let round = 0; round < 3; round++) {
      const before = known.slice();
      for (let k = 0, i = 0; k < nz; k++)
        for (let j = 0; j < ny; j++)
          for (let h = 0; h < nx; h++, i++) {
            if (before[i]) continue;
            let n = 0;
            for (const [a, b, c] of [
              [1, 0, 0],
              [-1, 0, 0],
              [0, 1, 0],
              [0, -1, 0],
              [0, 0, 1],
              [0, 0, -1],
            ]) {
              const x = h + a,
                y = j + b,
                z = k + c;
              if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
              const m = z * ny * nx + y * nx + x;
              if (!before[m]) continue;
              n++;
              for (const v of next) for (let q = 0; q < 4; q++) v[i * 4 + q] += v[m * 4 + q];
            }
            if (!n) continue;
            for (const v of next) for (let q = 0; q < 4; q++) v[i * 4 + q] /= n;
            known[i] = 1;
          }
    }
    previous = next;
  }
  return { size, min, cell, channels: previous };
}
/** Average brightness around a spot, used to adapt exposure like an eye would. */
export function brightnessAt(v: LightVolume, x: number, y: number, z: number) {
  const g = [x, y, z].map((p, i) =>
    Math.min(v.size[i] - 1, Math.max(0, Math.floor((p - v.min[i]) / v.cell[i]))),
  );
  const k = (g[2] * v.size[1] * v.size[0] + g[1] * v.size[0] + g[0]) * 4;
  return 0.2126 * v.channels[0][k] + 0.7152 * v.channels[1][k] + 0.0722 * v.channels[2][k];
}
