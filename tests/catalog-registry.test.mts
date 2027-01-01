import { test, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, mkdtemp, copyFile, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  collectCatalog,
  generateCatalog,
  renderCredits,
  validateGlb,
  imageDimensions,
} from '../scripts/catalog-registry.mjs';
import { CATALOG, createFurniture, getProduct, searchCatalog } from '../src/domain/furniture.mjs';
import { REALISTIC_ASSETS } from '../src/rendering/asset-manifest.mjs';
import { visualParts } from '../src/rendering/furniture-visuals.mjs';
import { creditGroups, licencesBody } from '../src/ui/licences.mjs';
import type { ObjectDefinition } from '../src/catalog/types';

const root = process.cwd();
const legacyIds = JSON.parse(
  await readFile(join(root, 'catalog/legacy-ids.json'), 'utf8'),
) as string[];
const baseline = JSON.parse(await readFile(join(root, 'catalog/legacy-baseline.json'), 'utf8')) as {
  productsSha256: string;
  modelsSha256: string;
};
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const originalModel = 'wooden_table_02.glb';
let fixture: string;
const definition: ObjectDefinition = {
  id: 'test-oak-table',
  name: 'Test oak table',
  category: 'Dining room',
  shape: 'table',
  dimensions: { width: 1800, depth: 900, height: 750 },
  material: 'wood',
  color: '#a78059',
  tags: ['fixture'],
};
async function add(value: unknown, folder = definition.id) {
  const dir = join(fixture, 'catalog/objects', folder);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'object.json'), JSON.stringify(value));
  return dir;
}
beforeEach(async () => {
  await mkdir(join(root, 'tmp'), { recursive: true });
  fixture = await mkdtemp(join(root, 'tmp/catalog-test-'));
  await mkdir(join(fixture, 'catalog/objects'), { recursive: true });
  await copyFile(join(root, 'catalog/schema.json'), join(fixture, 'catalog/schema.json'));
  await writeFile(join(fixture, 'catalog/legacy-ids.json'), '[]');
});
afterEach(async () => {
  await rm(fixture, { recursive: true, force: true });
});

test('legacy catalog IDs, original ordering, values and realistic model mappings are unchanged', async () => {
  const legacy = CATALOG.slice(0, legacyIds.length);
  expect(legacy.map((p) => p.id)).toEqual(legacyIds);
  expect(hash(legacy)).toBe(baseline.productsSha256);
  const oldModels = Object.fromEntries(
    Object.entries(REALISTIC_ASSETS.models)
      .filter(([id]) => legacyIds.includes(id))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  expect(hash(oldModels)).toBe(baseline.modelsSha256);
  expect((await collectCatalog()).products).toEqual(CATALOG);
  expect(searchCatalog('couch').map((p) => p.id)).toContain('sofa-3');
  expect(createFurniture(getProduct('bed-double')!, 0, 0, 'legacy').product).toBe('bed-double');
});
test('a single new JSON definition produces a catalog product and procedural geometry without code changes', async () => {
  await add(definition);
  const result = await generateCatalog(fixture);
  expect(result.products).toHaveLength(1);
  expect(result.products[0]).toMatchObject({
    id: definition.id,
    width: 1800,
    mount: 'floor',
    elevation: 0,
  });
  expect(result.tags[definition.id]).toEqual(['fixture']);
  expect(visualParts(result.products[0]).length).toBeGreaterThan(0);
  expect(await readFile(join(fixture, 'src/catalog/generated.mts'), 'utf8')).toContain(
    definition.id,
  );
});
test('custom GLB is validated and copied to a product-specific local asset path; preview is optional', async () => {
  const dir = await add({
    ...definition,
    model: {
      file: 'model.glb',
      author: 'Fixture',
      source: 'https://example.com/fixture',
      license: 'CC0-1.0',
    },
  });
  await copyFile(join(root, 'public/assets', originalModel), join(dir, 'model.glb'));
  const r = await generateCatalog(fixture);
  expect(r.models[definition.id]).toEqual({
    file: 'catalog/test-oak-table/model.glb',
    source: 'https://example.com/fixture',
    rotation: 0,
  });
  expect(
    (await stat(join(fixture, 'public/assets/catalog/test-oak-table/model.glb'))).size,
  ).toBeGreaterThan(0);
});
test('invalid dimensions, unknown shapes, typos and mount defaults fail the schema or validation', async () => {
  for (const bad of [
    { ...definition, dimensions: { ...definition.dimensions, width: 0 } },
    { ...definition, shape: 'unknown' },
    { ...definition, colour: '#fff' },
    { ...definition, elevation: 10 },
  ]) {
    await add(bad);
    await expect(collectCatalog(fixture)).rejects.toThrow(definition.id);
  }
});
test('duplicate/mismatched IDs and removal of permanent IDs fail validation', async () => {
  await add(definition);
  await add(definition, 'other-id');
  await expect(collectCatalog(fixture)).rejects.toThrow('ID must be unique');
  await rm(join(fixture, 'catalog/objects/other-id'), { recursive: true });
  await writeFile(join(fixture, 'catalog/legacy-ids.json'), '["permanent-id"]');
  await expect(collectCatalog(fixture)).rejects.toThrow('Missing legacy object');
});
test('custom models must have valid licensing metadata, local paths and embedded asset bytes', async () => {
  for (const model of [
    {
      file: '../model.glb',
      author: 'Fixture',
      source: 'https://example.com/model',
      license: 'CC0-1.0',
    },
    {
      file: 'model.glb',
      author: 'Fixture',
      source: 'https://example.com/model',
      license: 'unknown',
    },
    {
      file: 'model.glb',
      author: 'Fixture',
      source: 'http://example.com/model',
      license: 'CC0-1.0',
    },
  ]) {
    await add({ ...definition, model });
    await expect(collectCatalog(fixture)).rejects.toThrow(definition.id);
  }
  const dir = await add({
    ...definition,
    model: {
      file: 'model.glb',
      author: 'Fixture',
      source: 'https://example.com/model',
      license: 'CC0-1.0',
    },
  });
  await expect(collectCatalog(fixture)).rejects.toThrow('model.glb');
  await writeFile(join(dir, 'model.glb'), 'not a model');
  await expect(collectCatalog(fixture)).rejects.toThrow('GLB must be at most 2 MB');
});
test('GLB checks reject oversized and corrupted header; preview dimensions recognize existing assets', async () => {
  const glb = await readFile(join(root, 'public/assets', originalModel));
  expect(validateGlb(glb)).toBeGreaterThan(0);
  const broken = Buffer.from(glb);
  broken.writeUInt32LE(1, 4);
  expect(() => validateGlb(broken)).toThrow('Invalid GLB 2.0 header');
  expect(() => validateGlb(Buffer.alloc(2_000_001))).toThrow('2 MB');
  expect(
    imageDimensions(await readFile(join(root, 'public/assets/wooden_table_02-preview.jpg'))),
  ).toEqual({ width: 288, height: 208 });
  expect(() => imageDimensions(Buffer.alloc(128))).toThrow('PNG or JPEG');
});
test('models name their author; CC BY also needs the original title and the changes made', async () => {
  const model = { file: 'model.glb', source: 'https://example.com/model', license: 'CC-BY-4.0' };
  const full = { ...model, title: 'Cube <shelf>', author: 'A. Maker', changes: 'Simplified' };
  for (const bad of [
    { ...model, license: 'CC0-1.0' },
    { ...full, author: undefined },
    { ...full, title: undefined },
    { ...full, changes: undefined },
    { ...full, license: 'CC-BY-NC-4.0' },
    { ...full, license: 'CC-BY-SA-4.0' },
  ]) {
    await add({ ...definition, model: bad });
    await expect(collectCatalog(fixture)).rejects.toThrow(definition.id);
  }
  const dir = await add({ ...definition, model: full });
  await copyFile(join(root, 'public/assets', originalModel), join(dir, 'model.glb'));
  const { credits } = await generateCatalog(fixture);
  expect(credits).toEqual([
    {
      id: definition.id,
      name: definition.name,
      title: 'Cube <shelf>',
      author: 'A. Maker',
      source: 'https://example.com/model',
      license: 'CC-BY-4.0',
      changes: 'Simplified',
    },
  ]);
  expect(await readFile(join(fixture, 'CREDITS.md'), 'utf8')).toContain('by A. Maker, [CC-BY-4.0]');
});
test('every model in the app is credited in CREDITS.md and in the licences window', async () => {
  const { credits } = await collectCatalog();
  expect(credits.map((c) => c.id).sort()).toEqual(Object.keys(REALISTIC_ASSETS.models).sort());
  expect(await readFile(join(root, 'CREDITS.md'), 'utf8')).toBe(renderCredits(credits));
  const escape = (v: string) => v.replace(/</g, '&lt;');
  const all = licencesBody(escape);
  for (const c of credits) expect(all).toContain(c.source);
  expect(creditGroups()[0][0]).toBe('Poly Haven');
  const by = licencesBody(escape, [
    { ...credits[0], title: 'Cube <shelf>', author: 'A. Maker', license: 'CC-BY-4.0' },
  ]);
  expect(by).toContain('Cube &lt;shelf>');
  expect(by).toContain('A. Maker');
  expect(by).toContain('https://creativecommons.org/licenses/by/4.0/');
});
