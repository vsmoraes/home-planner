/** Shrinks the models in the finished build: meshopt geometry and WebP textures.
 * Sources stay plain glTF, so contributors need no special tools, and the
 * development server keeps serving them untouched. */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  EXTTextureWebP,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../dist/assets/', import.meta.url));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
  .registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });
async function optimizeModel(source: Uint8Array): Promise<Uint8Array> {
  const document = (await io.readBinary(source)).setLogger(new Logger(Logger.Verbosity.WARN));
  await document.transform(
    dedup(),
    prune(),
    weld(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return io.writeBinary(document);
}
const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith('.glb'));
let before = 0,
  after = 0;
const queue = [...files];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let file = queue.pop(); file; file = queue.pop()) {
      const path = join(root, file),
        source = await readFile(path),
        result = await optimizeModel(source);
      before += source.length;
      // A model that does not get smaller is left alone.
      if (result.length < source.length) await writeFile(path, result);
      after += Math.min(source.length, result.length);
    }
  }),
);
const mb = (n: number) => (n / 1e6).toFixed(1) + ' MB';
console.log(`Optimized ${files.length} models: ${mb(before)} to ${mb(after)}.`);
