import type { Box } from '../domain/geometry3d.mjs';
export interface FaceVertex {
  position: number[];
  uv: number[];
}
export interface Face {
  materialIndex: number;
  normal: number[];
  vertices: FaceVertex[];
}
/** View-only skirting follows exposed wall faces, so openings and junctions
 * remain clear and no trim is added to the measured architectural model. */
export function skirtingFaces(
  box: Pick<Box, 'kind' | 'y' | 'height'>,
  faces: Face[],
  { height = 72, offset = 3 } = {},
) {
  if (box.kind !== 'wall' || box.y - box.height / 2 > 1) return [];
  const limit = height - box.y;
  return faces
    .filter((f) => f.materialIndex === 4 || f.materialIndex === 5)
    .flatMap((f) => {
      const vertices: FaceVertex[] = [];
      for (let i = 0; i < f.vertices.length; i++) {
        const a = f.vertices[i],
          b = f.vertices[(i + 1) % f.vertices.length],
          da = a.position[1] - limit,
          db = b.position[1] - limit;
        if (da <= 0) vertices.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          const t = da / (da - db);
          vertices.push({
            position: a.position.map((v, j) => v + (b.position[j] - v) * t),
            uv: a.uv.map((v, j) => v + (b.uv[j] - v) * t),
          });
        }
      }
      if (vertices.length < 3) return [];
      return [
        {
          ...f,
          materialIndex: 0,
          vertices: vertices.map((v) => ({
            ...v,
            position: v.position.map((x, j) => x + offset * f.normal[j]),
          })),
        },
      ];
    });
}
