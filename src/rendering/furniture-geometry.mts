import type * as Three from 'three';
import type { FurniturePart } from '../domain/domain-types';
interface RoleBuffer {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}
/** Shared unit meshes for live scenes and catalog rendering. All geometry is original. */
export function createFurnitureGeometries(T: typeof Three) {
  const v = new T.Vector3(),
    c = new T.Vector3();
  function softenedBox(segments: number, radius: number) {
    const g = new T.BoxGeometry(1, 1, 1, segments, segments, segments),
      pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.copy(v).clampScalar(-0.5 + radius, 0.5 - radius);
      v.sub(c).normalize().multiplyScalar(radius).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const roundbox = softenedBox(4, 0.13),
    softbox = softenedBox(6, 0.23);
  function vessel(profile: number[][], power = 1) {
    const pos = [],
      indices = [],
      n = 32;
    for (const [r, y] of profile)
      for (let i = 0; i <= n; i++) {
        const a = (2 * Math.PI * i) / n,
          cos = Math.cos(a),
          sin = Math.sin(a);
        pos.push(
          r * Math.sign(cos) * Math.abs(cos) ** power,
          y,
          r * Math.sign(sin) * Math.abs(sin) ** power,
        );
      }
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + n + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  const panel = softenedBox(3, 0.018);
  /** A closed grid sheet: `at` gives the outer skin for u, v in 0..1 on both sides. */
  function sheet(
    nu: number,
    nv: number,
    at: (u: number, v: number, side: number) => [number, number, number],
  ) {
    const pos: number[] = [],
      uvs: number[] = [],
      indices: number[] = [],
      row = nu + 1,
      count = row * (nv + 1);
    for (const side of [1, -1])
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          pos.push(...at(i / nu, j / nv, side));
          uvs.push(i / nu, j / nv);
        }
    for (const back of [0, 1])
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = back * count + j * row + i,
            b = a + 1,
            c = a + row,
            d = c + 1;
          if (back) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  // Cloth gathered at the rail: even pleats above, looser and uneven below.
  const drape = sheet(112, 8, (u, v, side) => {
    const loose = 1 - v,
      phase = u * Math.PI * 2 * 7 + loose * 0.55 * Math.sin(u * 17),
      wave = Math.sin(phase) * (0.3 + 0.1 * loose) + Math.sin(phase * 0.5 + 1) * 0.05 * loose;
    return [u - 0.5, v - 0.5, wave + side * 0.045];
  });
  // A filled pillow: full in the middle, thin at the seam, corners drawn out.
  const pillow = sheet(18, 14, (u, v, side) => {
    const x = 2 * u - 1,
      y = 2 * v - 1,
      full = Math.pow((1 - x ** 4) * (1 - y ** 4), 0.45),
      pinch = 1 - 0.07 * (1 - x * x) * y * y,
      pinchX = 1 - 0.07 * (1 - y * y) * x * x;
    return [0.5 * x * pinchX, 0.5 * side * full, -0.5 * y * pinch];
  });
  // A duvet falling over the mattress edge with a few soft folds.
  const duvet = sheet(44, 30, (u, v, side) => {
    const x = 2 * u - 1,
      z = 1 - 2 * v,
      edge = Math.max(Math.abs(x) ** 18, Math.max(0, z) ** 24),
      fold =
        Math.sin(x * 5 + z * 3) * 0.05 + Math.sin(x * 11 - z * 7) * 0.025 + Math.sin(z * 13) * 0.02,
      top = 0.38 - edge * 0.82 + fold * (1 - edge);
    return [0.5 * x, side > 0 ? top : Math.max(-0.5, top - 0.12), 0.5 * z];
  });
  // Hood body: full width below, chimney width above, flush with the wall.
  const taper = (() => {
    const corner = (x: number, z: number, y: number) =>
      y < 0 ? [x, -0.5, z] : [x * 0.36, 0.5, z < 0 ? -0.5 : 0.02];
    const quads = [
      [
        [-0.5, 0.5, -1],
        [0.5, 0.5, -1],
        [0.5, 0.5, 1],
        [-0.5, 0.5, 1],
      ],
      [
        [0.5, 0.5, -1],
        [0.5, -0.5, -1],
        [0.5, -0.5, 1],
        [0.5, 0.5, 1],
      ],
      [
        [0.5, -0.5, -1],
        [-0.5, -0.5, -1],
        [-0.5, -0.5, 1],
        [0.5, -0.5, 1],
      ],
      [
        [-0.5, -0.5, -1],
        [-0.5, 0.5, -1],
        [-0.5, 0.5, 1],
        [-0.5, -0.5, 1],
      ],
      [
        [-0.5, 0.5, 1],
        [0.5, 0.5, 1],
        [0.5, -0.5, 1],
        [-0.5, -0.5, 1],
      ],
      [
        [-0.5, -0.5, -1],
        [0.5, -0.5, -1],
        [0.5, 0.5, -1],
        [-0.5, 0.5, -1],
      ],
    ];
    const pos: number[] = [],
      uvs: number[] = [],
      indices: number[] = [];
    quads.forEach((q, i) => {
      q.forEach(([x, z, y], j) => {
        pos.push(...corner(x, z, y));
        uvs.push(j === 1 || j === 2 ? 1 : 0, j > 1 ? 1 : 0);
      });
      indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  })();
  const basin = [
    [0.001, -0.48],
    [0.28, -0.48],
    [0.37, -0.43],
    [0.46, -0.2],
    [0.5, 0.4],
    [0.5, 0.49],
    [0.44, 0.5],
    [0.41, 0.38],
    [0.35, -0.1],
    [0.26, -0.32],
    [0.001, -0.32],
  ];
  const bath = [
    [0.001, -0.5],
    [0.32, -0.5],
    [0.4, -0.42],
    [0.46, -0.1],
    [0.5, 0.42],
    [0.49, 0.5],
    [0.44, 0.5],
    [0.42, 0.42],
    [0.37, -0.16],
    [0.27, -0.35],
    [0.001, -0.35],
  ];
  const tapPath = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.43, -0.31),
    new T.Vector3(0, 0.29, -0.31),
    new T.Vector3(0, 0.39, -0.1),
    new T.Vector3(0, 0.35, 0.25),
    new T.Vector3(0, 0.17, 0.4),
  ]);
  const tap = new T.TubeGeometry(tapPath, 24, 0.065, 10, false);
  // Unit geometry for a circular door facing +Z.
  const leaf = new T.SphereGeometry(0.5, 12, 8);
  const leafPositions = leaf.attributes.position;
  for (let i = 0; i < leafPositions.count; i++) {
    const y = leafPositions.getY(i);
    leafPositions.setZ(i, leafPositions.getZ(i) * 0.45 + 0.18 * Math.sin((y + 0.5) * Math.PI));
  }
  leaf.computeVertexNormals();
  const disc = new T.CylinderGeometry(0.5, 0.5, 1, 32);
  disc.rotateX(Math.PI / 2);
  return {
    box: new T.BoxGeometry(1, 1, 1),
    roundbox,
    softbox,
    panel,
    drape,
    pillow,
    duvet,
    taper,
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 28),
    sphere: new T.SphereGeometry(0.5, 16, 12),
    leaf,
    disc,
    tap,
    bowl: vessel(basin),
    rectbowl: vessel(basin, 0.32),
    toiletbowl: vessel(bath),
    ovalbath: vessel(bath, 0.65),
    ring: vessel([
      [0.5, -0.5],
      [0.5, 0.35],
      [0.47, 0.5],
      [0.36, 0.5],
      [0.34, 0.25],
      [0.34, -0.5],
      [0.5, -0.5],
    ]),
    shade: vessel([
      [0.5, -0.5],
      [0.31, 0.5],
      [0.26, 0.5],
      [0.46, -0.5],
      [0.5, -0.5],
    ]),
    vase: vessel([
      [0.001, -0.5],
      [0.26, -0.5],
      [0.42, -0.34],
      [0.5, -0.05],
      [0.43, 0.2],
      [0.24, 0.36],
      [0.23, 0.5],
      [0.18, 0.5],
      [0.19, 0.33],
      [0.34, 0.16],
      [0.35, -0.15],
      [0.001, -0.35],
    ]),
    basket: vessel([
      [0.001, -0.5],
      [0.35, -0.5],
      [0.48, 0.42],
      [0.5, 0.5],
      [0.45, 0.5],
      [0.4, 0.42],
      [0.29, -0.38],
      [0.001, -0.38],
    ]),
  };
}

/** Bake normalized part transforms into shared role geometries. Use indexed
 * buffers to avoid duplicating vertices and retain each face's UV mapping. */
export function mergePartGeometries(
  T: typeof Three,
  geos: Record<string, Three.BufferGeometry>,
  parts: FurniturePart[],
  /** Real size in millimetres: box textures then keep one scale on every board. */
  size?: { width: number; depth: number; height: number },
) {
  const byRole = new Map<string, RoleBuffer>();
  for (const p of parts) {
    const g = geos[p.type];
    if (!g) throw Error('Unknown furniture geometry ' + p.type);
    if (!byRole.has(p.role))
      byRole.set(p.role, { positions: [], normals: [], uvs: [], indices: [] });
    const role = byRole.get(p.role)!,
      pos = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv,
      base = role.positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      role.positions.push(
        pos.getX(i) * p.w + p.x,
        pos.getY(i) * p.h + p.y,
        pos.getZ(i) * p.d + p.z,
      );
      const nx = n.getX(i) / p.w,
        ny = n.getY(i) / p.h,
        nz = n.getZ(i) / p.d,
        len = Math.hypot(nx, ny, nz) || 1;
      role.normals.push(nx / len, ny / len, nz / len);
      let u = uv ? uv.getX(i) : pos.getX(i) + 0.5,
        v = uv ? uv.getY(i) : pos.getZ(i) + 0.5;
      if (size && p.type === 'box') {
        const [w, h, d] = [p.w * size.width, p.h * size.height, p.d * size.depth];
        const [a, b] =
          Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
        // Grain runs along the board's longer side.
        [u, v] = b >= a ? [(u * a) / 1200, (v * b) / 1200] : [(v * b) / 1200, (u * a) / 1200];
      }
      role.uvs.push(u, v);
    }
    for (let i = 0; i < (g.index?.count ?? pos.count); i++)
      role.indices.push(base + (g.index ? g.index.getX(i) : i));
  }
  return new Map(
    [...byRole].map(([role, src]) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(src.positions, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(src.normals, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(src.uvs, 2));
      g.setIndex(src.indices);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return [role, g] as const;
    }),
  );
}
