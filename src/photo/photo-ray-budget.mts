export type DeviceProfile = { name: 'desktop' | 'mobile' | 'economy' };
export interface RayBudget {
  maxEdge: number;
  texture: number;
  maxTriangles: number;
  maxTextures: number;
  maxAtlasBytes: number;
  samples: { draft: number; balanced: number; fine: number };
  bounces: number;
}
/** Device-aware memory and quality limits. Do not rely on device labels alone. */
export function rayBudget(profile: DeviceProfile): RayBudget {
  const limits =
    profile.name === 'desktop'
      ? {
          maxEdge: 1600,
          texture: 512,
          maxTriangles: 750000,
          maxTextures: 160,
          maxAtlasBytes: 112 * 1024 ** 2,
          samples: { draft: 16, balanced: 96, fine: 256 },
          bounces: 8,
        }
      : profile.name === 'mobile'
        ? {
            maxEdge: 960,
            texture: 256,
            maxTriangles: 350000,
            maxTextures: 128,
            maxAtlasBytes: 36 * 1024 ** 2,
            samples: { draft: 8, balanced: 48, fine: 128 },
            bounces: 6,
          }
        : {
            maxEdge: 640,
            texture: 192,
            maxTriangles: 220000,
            maxTextures: 96,
            maxAtlasBytes: 20 * 1024 ** 2,
            samples: { draft: 8, balanced: 32, fine: 64 },
            bounces: 5,
          };
  return limits;
}
export function geometryBudget(
  { triangles, textures }: { triangles: number; textures: number },
  budget: RayBudget,
  cap: { size: number; layers: number },
): number | null {
  const maxLayers = Math.min(cap.layers, budget.maxTextures);
  if (
    !Number.isFinite(triangles) ||
    triangles > budget.maxTriangles ||
    triangles * 3 > cap.size ** 2 ||
    textures > maxLayers
  )
    return null;
  const maxDimension = Math.min(
    cap.size,
    budget.texture,
    Math.floor(Math.sqrt(budget.maxAtlasBytes / (Math.max(1, textures) * 4))),
  );
  if (maxDimension < 64) return null;
  return Math.floor(maxDimension / 16) * 16;
}
