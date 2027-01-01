# Contribute an object

You do not need to know TypeScript, Three.js or the renderer to contribute furniture or decorations. Each object lives in its own folder and the catalog is discovered automatically at build time.

## 1. Add a parametric object

Create `catalog/objects/oak-dining-table/object.json`:

```json
{
  "$schema": "../../schema.json",
  "id": "oak-dining-table",
  "name": "Oak dining table",
  "category": "Dining room",
  "shape": "table",
  "dimensions": {
    "width": 1800,
    "depth": 900,
    "height": 750
  },
  "material": "wood",
  "color": "#a78059",
  "tags": ["table", "oak", "dining"]
}
```

All measurements are in millimetres. Use a unique lowercase kebab-case ID matching the directory name (IDs are permanent, because saved project files use them). Existing categories, shapes and materials are listed in [the JSON schema](schema.json); use the schema link for autocomplete and validation in editors such as VS Code. Optional tags improve search. Names not yet translated appear in English. The app builds the same procedural model and generates its preview without any additional files.

Floor-standing objects have zero elevation by default. For wall-mounted, ceiling, countertop or built-in objects, use `"mount": "wall"`, `"ceiling"`, `"countertop"` or `"inset"` and set `"elevation"` to the desired height above the floor in millimetres. Choose the closest procedural shape for an accurate fallback and footprint.

## 2. Optionally add a custom 3D model

Place an embedded, static GLB 2.0 file and optional JPEG or PNG preview in the same folder:

```text
catalog/objects/oak-dining-table/
├── object.json
├── model.glb
└── preview.jpg
```

Add the `model` property to the definition:

```json
"model": {
  "file": "model.glb",
  "preview": "preview.jpg",
  "author": "Your name",
  "source": "https://example.com/my-original-model",
  "license": "CC0-1.0",
  "rotation": 0
}
```

Replace the example URL with the actual public provenance or author page. Only use your own original assets, or existing assets whose license you have verified. Accepted licenses are `CC0-1.0`, `CC-BY-3.0` and `CC-BY-4.0`. `author` is always required, and CC BY models also need `title` (the name the author gave the work) and `changes` (what you altered). Non-commercial, share-alike, no-derivatives and unlicensed models are not accepted: crediting the author does not replace permission. Keep brand names out of the object name. The URL is provenance metadata, not a runtime download. A contributor must have rights to the model, textures and optional preview; the validator checks the presence and format of license information, not legal ownership.

- GLB: maximum **2 MB**, **50,000 triangles** (including repeated mesh instances), **512 nodes**, static triangle meshes, embedded PNG/JPEG textures up to **1024 × 1024**. Export plain glTF 2.0 without animation, skinning, lights, compression or extensions.
- Preview: optional PNG/JPEG, maximum **500 KB**, **1024 px** per edge. A 288 × 208 image fits the catalog; use a neutral background. Without a preview, the automatically generated procedural-shape preview is shown (not an exact image of the GLB).
- The renderer normalizes the model to the specified millimetre envelope, with Y up, centered X/Z and bottom at Y=0. Rotation is the correction in degrees about Y. Verify the object's proportions and orientation in the editor.
- If the model cannot load, the procedural shape remains available for the interactive viewer, including lower-powered devices.

Existing legacy objects reuse shared model files under `public/assets/` using `"shared": true`. New contributions should keep their own model and preview in the object folder.

## Modular wardrobes and kitchen units

Wardrobes and kitchen cabinets need no model file. Add a `layout` and the app builds the boards, fronts, drawers, shelves and rails at their real thickness, at any size the user chooses:

```json
"layout": {
  "family": "base",
  "plinth": 100,
  "columns": [
    { "rows": [{ "height": 200, "front": "drawer" }, { "front": "door", "cols": 2 }] }
  ]
}
```

- `family` is `base`, `upper` or `wardrobe`. Modules of one family snap together. Kitchen units are 900 mm high without the worktop, so they line up with the existing appliances.
- `columns` go left to right and `rows` top to bottom. A column without `width`, or a row without `height`, takes the space that is left.
- `front` is `open`, `door`, `drawer`, `glass`, `mirror`, `flap`, `pull`, `blank`, `oven` or `microwave`. Open and glass cells can show `shelves`, a `rail`, `drawers` or `shoes`.
- `"fronts": false` makes an open frame, `"style": "shaker"` gives framed fronts, `"sliding": 2` adds sliding doors (with `"mirror": true` for a mirrored one), and `corner` is the arm depth of an L-shaped corner unit.

## 3. Validate and open a PR

From the repository root:

```sh
npm ci --ignore-scripts
npm run catalog:validate
npm run dev
```

If you edit a definition while Vite is running, rerun `npm run prepare:catalog` or restart the development server so the registry and thumbnails are regenerated. Search for your object in the 3D furniture catalog, place it, resize/rotate it and confirm its 2D footprint. Run `npm run test:unit` and `npm run build` before submitting. If testing a custom model, attach screenshots from the 2D plan and 3D editor to your PR so reviewers can assess rendering and appearance.

A typical contribution changes only one directory in `catalog/objects/`. No registry list edit, application code or handwritten thumbnail is necessary for parametric objects. An object with a model also updates the generated `CREDITS.md`, which the validator checks. GitHub Actions validates schema, unique directory IDs, model/texture budgets, builds generated previews and runs domain, browser and GPU smoke regression checks. Human reviewers still inspect appearance, model rights and actual performance before merging.

## Compatibility and maintenance

Do not rename, remove or reuse published IDs. The initial 99 objects and 15 realistic model mappings are protected by a migration baseline test. Existing catalog order is retained by `legacy-ids.json`; newly added IDs are sorted automatically after them. Intentional changes to legacy definitions require a separately reviewed baseline update. Generated registry source and generated assets are ignored by Git; do not edit or commit them.

Normal source-of-truth files are `objects/*/object.json`. The legacy shared asset manifest and credits record the original imported assets; the model mapping used at runtime is generated from object definitions. The generated registry has no runtime filesystem scan or external model fetch.
