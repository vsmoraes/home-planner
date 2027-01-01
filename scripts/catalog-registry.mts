import Ajv from 'ajv';
import { readFile, readdir, mkdir, writeFile, copyFile, rm, stat, lstat } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CollectedCatalog, ModelCredit, ObjectDefinition } from '../src/catalog/types';
import type { ModelAsset } from '../src/domain/domain-types';

const root = fileURLToPath(new URL('../', import.meta.url));
const maxModelBytes = 2_000_000;
const maxTriangles = 50_000;
const maxImageEdge = 1024;
const maxPreviewBytes = 500_000;
const readJSON = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, 'utf8'));
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected object');
  return value as Record<string, unknown>;
};
const array = (value: unknown): unknown[] => {
  if (!Array.isArray(value)) throw Error('Expected array');
  return value;
};
const integer = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw Error('Expected nonnegative integer');
  return value;
};
const requireCondition = (ok: unknown, message: string): void => {
  if (!ok) throw Error(message);
};

export function imageDimensions(bytes: Buffer): { width: number; height: number } {
  if (
    bytes.length >= 24 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    bytes.toString('ascii', 12, 16) === 'IHDR'
  ) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length >= 4 && bytes.readUInt16BE(0) === 0xffd8) {
    for (let at = 2; at + 4 <= bytes.length; ) {
      if (bytes[at++] !== 0xff) break;
      while (at < bytes.length && bytes[at] === 0xff) at++;
      const marker = bytes[at++];
      if (marker === 0xd9 || marker === 0xda || at + 2 > bytes.length) break;
      const length = bytes.readUInt16BE(at);
      if (length < 2 || at + length > bytes.length) break;
      if (
        [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
          marker,
        ) &&
        length >= 7
      )
        return { width: bytes.readUInt16BE(at + 5), height: bytes.readUInt16BE(at + 3) };
      at += length;
    }
  }
  throw Error('Image must be a readable PNG or JPEG');
}
function validateImage(bytes: Buffer) {
  const { width, height } = imageDimensions(bytes);
  requireCondition(
    width > 0 && height > 0 && width <= maxImageEdge && height <= maxImageEdge,
    'Image exceeds 1024 px per edge',
  );
}

/** Static, embedded glTF 2.0 models only. This is a conservative budget check,
 * not a substitute for human visual review or the GPU smoke test. */
export function validateGlb(bytes: Buffer) {
  requireCondition(bytes.length >= 28 && bytes.length <= maxModelBytes, 'GLB must be at most 2 MB');
  requireCondition(
    bytes.toString('ascii', 0, 4) === 'glTF' &&
      bytes.readUInt32LE(4) === 2 &&
      bytes.readUInt32LE(8) === bytes.length,
    'Invalid GLB 2.0 header',
  );
  const jsonSize = bytes.readUInt32LE(12);
  requireCondition(
    jsonSize % 4 === 0 &&
      bytes.toString('ascii', 16, 20) === 'JSON' &&
      20 + jsonSize + 8 <= bytes.length,
    'Invalid GLB JSON chunk',
  );
  const doc = record(JSON.parse(bytes.toString('utf8', 20, 20 + jsonSize)));
  requireCondition(record(doc.asset).version === '2.0', 'Expected glTF 2.0');
  const binStart = 20 + jsonSize;
  const binSize = bytes.readUInt32LE(binStart);
  requireCondition(
    bytes.toString('ascii', binStart + 4, binStart + 8) === 'BIN\0' &&
      binStart + 8 + binSize === bytes.length,
    'Expected one embedded binary chunk',
  );
  const bin = bytes.subarray(binStart + 8);
  const buffers = array(doc.buffers);
  requireCondition(
    buffers.length === 1 &&
      !('uri' in record(buffers[0])) &&
      integer(record(buffers[0]).byteLength) <= bin.length,
    'External buffers are not permitted',
  );
  requireCondition(!doc.animations && !doc.skins, 'Animated or skinned models are not supported');
  requireCondition(
    (!doc.extensionsRequired || array(doc.extensionsRequired).length === 0) &&
      (!doc.extensionsUsed || array(doc.extensionsUsed).length === 0),
    'glTF extensions are not supported; export plain glTF 2.0',
  );
  const accessors = array(doc.accessors);
  const views = array(doc.bufferViews);
  for (const raw of views) {
    const view = record(raw);
    requireCondition(
      view.buffer === 0 && integer(view.byteOffset ?? 0) + integer(view.byteLength) <= bin.length,
      'GLB buffer view outside embedded data',
    );
  }
  for (const raw of accessors) {
    const a = record(raw);
    const count = integer(a.count);
    const componentBytes: Record<number, number> = {
      5120: 1,
      5121: 1,
      5122: 2,
      5123: 2,
      5125: 4,
      5126: 4,
    };
    const components: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const elementSize = componentBytes[integer(a.componentType)] * components[String(a.type)];
    requireCondition(
      !a.sparse && count > 0 && count <= 150000 && Number.isFinite(elementSize),
      'Unsupported or oversized accessor',
    );
    const view = record(views[integer(a.bufferView)]);
    const stride = integer(view.byteStride ?? elementSize);
    requireCondition(
      stride >= elementSize &&
        integer(a.byteOffset ?? 0) + (count - 1) * stride + elementSize <= integer(view.byteLength),
      'Accessor outside buffer view',
    );
  }
  for (const image of array(doc.images ?? [])) {
    const info = record(image);
    requireCondition(
      !('uri' in info) && ['image/png', 'image/jpeg'].includes(String(info.mimeType)),
      'Textures must be embedded PNG/JPEG',
    );
    const view = record(views[integer(info.bufferView)]),
      offset = integer(view.byteOffset ?? 0),
      len = integer(view.byteLength);
    validateImage(bin.subarray(offset, offset + len));
  }
  const meshes = array(doc.meshes);
  requireCondition(meshes.length > 0, 'GLB contains no meshes');
  const triangleCounts = meshes.map((raw) => {
    let triangles = 0;
    for (const primitive of array(record(raw).primitives)) {
      const p = record(primitive);
      requireCondition(
        (p.mode ?? 4) === 4 && !p.targets,
        'Only static triangle primitives are supported',
      );
      const pos = record(accessors[integer(record(p.attributes).POSITION)]);
      requireCondition(
        pos.type === 'VEC3' && pos.componentType === 5126 && integer(pos.count) > 0,
        'Invalid position accessor',
      );
      const count = integer(
        p.indices === undefined ? pos.count : record(accessors[integer(p.indices)]).count,
      );
      requireCondition(count > 0 && count % 3 === 0, 'Invalid triangle count');
      triangles += count / 3;
    }
    return triangles;
  });
  const nodes = array(doc.nodes ?? []);
  requireCondition(nodes.length <= 512, 'GLB exceeds 512 nodes');
  const visited = new Set<number>(),
    visiting = new Set<number>();
  const parents = new Set<number>();
  for (const raw of nodes)
    for (const child of array(record(raw).children ?? [])) {
      const i = integer(child);
      requireCondition(i < nodes.length && !parents.has(i), 'Invalid or repeated node reference');
      parents.add(i);
    }
  function visit(i: number) {
    requireCondition(!visiting.has(i), 'Cyclic GLB node graph');
    if (visited.has(i)) return;
    visiting.add(i);
    for (const child of array(record(nodes[i]).children ?? [])) visit(integer(child));
    visiting.delete(i);
    visited.add(i);
  }
  nodes.forEach((_, i) => visit(i));
  let total = 0;
  for (const raw of nodes) {
    const node = record(raw);
    requireCondition(
      node.camera === undefined &&
        node.skin === undefined &&
        !record(node.extensions ?? {}).KHR_lights_punctual,
      'Embedded cameras, skins and lights are not permitted',
    );
    if (node.mesh !== undefined) {
      const triangles = triangleCounts[integer(node.mesh)];
      requireCondition(triangles !== undefined, 'Invalid mesh reference');
      total += triangles;
    }
  }
  requireCondition(
    total > 0 && total <= maxTriangles,
    'GLB model exceeds 50,000 triangles or has no instances',
  );
  return total;
}

async function safeFile(path: string) {
  const meta = await lstat(path);
  if (!meta.isFile() || meta.isSymbolicLink()) throw Error('Expected regular file: ' + path);
  return meta;
}

export async function collectCatalog(
  base = root,
  publishAssets = false,
): Promise<CollectedCatalog> {
  const schema = await readJSON(join(base, 'catalog/schema.json'));
  const check = new Ajv({ allErrors: true, schemaId: 'auto' }).compile(schema as object);
  const legacy = await readJSON(join(base, 'catalog/legacy-ids.json'));
  if (
    !Array.isArray(legacy) ||
    !legacy.every((id) => typeof id === 'string') ||
    new Set(legacy).size !== legacy.length
  )
    throw Error('Invalid legacy ID list');
  const folder = join(base, 'catalog/objects');
  const entries = await readdir(folder, { withFileTypes: true });
  const definitions = new Map<string, ObjectDefinition>();
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || entry.isSymbolicLink())
      throw Error('Expected object directory: ' + entry.name);
    try {
      const file = join(folder, entry.name, 'object.json');
      await safeFile(file);
      const data = await readJSON(file);
      if (!check(data)) throw Error(new Ajv().errorsText(check.errors, { separator: '; ' }));
      const d = data as ObjectDefinition;
      if (d.id !== entry.name || definitions.has(d.id))
        throw Error('ID must be unique and match its directory');
      if ((d.mount ?? 'floor') === 'floor' && (d.elevation ?? 0) !== 0)
        throw Error('Floor-standing objects must have elevation 0');
      definitions.set(d.id, d);
    } catch (error) {
      throw Error(entry.name + ': ' + (error instanceof Error ? error.message : String(error)));
    }
  }
  for (const id of legacy)
    if (!definitions.has(id)) throw Error('Missing legacy object: ' + id + ' (IDs are permanent)');
  const order = [...legacy, ...[...definitions.keys()].filter((id) => !legacy.includes(id)).sort()];
  const products: CollectedCatalog['products'] = [],
    credits: ModelCredit[] = [],
    tags: CollectedCatalog['tags'] = Object.create(null),
    models: CollectedCatalog['models'] = Object.create(null);
  const destination = join(base, 'public/assets/catalog');
  // Validate every object before publishing generated files.
  const copies: Array<[string, string]> = [];
  for (const id of order) {
    const d = definitions.get(id)!;
    products.push({
      id: d.id,
      name: d.name,
      category: d.category,
      shape: d.shape,
      width: d.dimensions.width,
      depth: d.dimensions.depth,
      height: d.dimensions.height,
      color: d.color,
      material: d.material,
      elevation: d.elevation ?? 0,
      mount: d.mount ?? 'floor',
      ...(d.layout && { layout: d.layout }),
    });
    if (d.tags) tags[id] = d.tags;
    if (!d.model) continue;
    try {
      const m = d.model;
      const prefix = m.shared ? '' : `catalog/${id}/`;
      const location = m.shared ? join(base, 'public/assets') : join(folder, id);
      const modelFile = join(location, m.file);
      const meta = await safeFile(modelFile);
      requireCondition(meta.size <= maxModelBytes, 'GLB file exceeds 2 MB');
      validateGlb(await readFile(modelFile));
      const model: ModelAsset = {
        file: prefix + m.file,
        source: m.source,
        rotation: m.rotation ?? 0,
      };
      if (m.preview) {
        const preview = join(location, m.preview);
        requireCondition(
          (await safeFile(preview)).size <= maxPreviewBytes,
          'Preview exceeds 500 KB',
        );
        validateImage(await readFile(preview));
        model.preview = prefix + m.preview;
        if (!m.shared) copies.push([preview, join(destination, id, m.preview)]);
      }
      if (!m.shared) copies.push([modelFile, join(destination, id, m.file)]);
      models[id] = model;
      credits.push({
        id,
        name: d.name,
        ...(m.title && { title: m.title }),
        author: m.author,
        source: m.source,
        license: m.license,
        ...(m.changes && { changes: m.changes }),
      });
    } catch (error) {
      throw Error(id + ': ' + (error instanceof Error ? error.message : String(error)));
    }
  }
  if (publishAssets) {
    await rm(destination, { recursive: true, force: true });
    for (const [from, to] of copies) {
      await mkdir(dirname(to), { recursive: true });
      await copyFile(from, to);
    }
  }
  return { products, tags, models, credits };
}

const licenseUrls: Record<ModelCredit['license'], string> = {
  'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC-BY-3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/',
};
/** Credits for people reading the repository. The app shows the same list. */
export function renderCredits(credits: ModelCredit[]) {
  const rows = credits.map(
    (c) =>
      `- [${c.title ?? c.name}](${c.source}) by ${c.author}, [${c.license}](${licenseUrls[c.license]})` +
      (c.changes ? `. ${c.changes}.` : '.') +
      ` Used as \`${c.id}\`.`,
  );
  return (
    '# 3D model credits\n\n' +
    'Generated from `catalog/objects` by `npm run catalog:generate`. Do not edit.\n\n' +
    'The MIT license in this repository covers the code only. Each model below keeps the license its author gave it. ' +
    'Textures and lighting are credited in [public/assets/CREDITS.md](public/assets/CREDITS.md).\n\n' +
    'Home Planner is not affiliated with or endorsed by IKEA, any other furniture brand, or the authors listed here.\n\n' +
    rows.join('\n') +
    '\n'
  );
}
async function writeIfChanged(target: string, source: string) {
  await mkdir(dirname(target), { recursive: true });
  // Avoid invalidating Vite's watcher when content is unchanged.
  if (!(await stat(target).catch(() => null)) || (await readFile(target, 'utf8')) !== source)
    await writeFile(target, source);
}

export async function generateCatalog(base = root) {
  const { credits, ...registry } = await collectCatalog(base, true);
  const banner = '// Generated from catalog/objects by npm run catalog:generate. Do not edit.\n';
  await writeIfChanged(
    join(base, 'src/catalog/generated.mts'),
    banner +
      'import type { CatalogRegistry } from "./types";\nexport const registry: CatalogRegistry = ' +
      JSON.stringify(registry, null, 2) +
      ';\n',
  );
  // Separate file: only the licences window loads it.
  await writeIfChanged(
    join(base, 'src/catalog/generated-credits.mts'),
    banner +
      'import type { ModelCredit } from "./types";\nexport const credits: ModelCredit[] = ' +
      JSON.stringify(credits, null, 2) +
      ';\n',
  );
  await writeIfChanged(join(base, 'CREDITS.md'), renderCredits(credits));
  return { ...registry, credits };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checking = process.argv.includes('--check');
  const registry = checking ? await collectCatalog() : await generateCatalog();
  if (
    checking &&
    (await readFile(join(root, 'CREDITS.md'), 'utf8').catch(() => '')) !==
      renderCredits(registry.credits)
  )
    throw Error('CREDITS.md is out of date: run npm run catalog:generate and commit it');
  console.log(
    `Validated ${registry.products.length} catalog objects and ${Object.keys(registry.models).length} model mappings.`,
  );
}
