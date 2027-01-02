# Engineering guide

## Architecture and migration

Vite bundles a single static HTML entry point for the planner. The editor and renderer share the same project schema. All 40 original first-party application modules have been migrated to strict TypeScript (.mts or .ts), including the editor, design inspector and interactive 3D renderer. Domain and project model modules live in `src/domain/`; shared Three.js rendering in `src/rendering/`; localization in `src/i18n/`; DOM and interaction helpers in `src/ui/`. The planner entry point and editor controllers remain at the source root. Existing `.mjs` import specifiers use ESM output conventions; Vite, Vitest and TSX resolve them to the TypeScript source files.

The TypeScript configuration is strict and does not allow JavaScript application sources. Validate imported unknown data before treating it as typed. Avoid `any`, blanket assertions and suppression directives. Keep renderer-specific Three.js types out of domain state. The pinned Three.js renderer version is preserved; Photo Studio and its dedicated path-tracing dependencies have been removed.

`public/assets/` contains the checked-in source assets. `scripts/prepare-vendor.mjs` generates pinned vendor modules under `src/vendor/`; `scripts/prepare-catalog.mjs` generates the catalog under `public/catalog/`. Neither generated directory nor `dist/` should be committed. Relative asset URLs must work in the Vite build, not just development.

## Object catalog

`catalog/objects/<id>/object.json` is the canonical definition of each object. `scripts/catalog-registry.mts` validates the JSON Schema and asset budgets, generates a typed registry under `src/catalog/`, and copies optional model assets to a product-specific local folder. `scripts/prepare-catalog.mjs` generates procedural thumbnails. Both generated output directories are ignored by Git. The same product registry feeds the editor and generated thumbnails. Existing IDs, defaults, search aliases and model mappings are checked against the migration baseline. Read the [object contribution guide](../catalog/README.md) before adding or editing entries.

## Data compatibility

Retain the version 1 project schema, millimetre geometry, IDs, localStorage keys, defaults and export format. Test legacy imports, JSON round trips, reload, undo/redo, levels and variation handling before changing persistence. Do not add migrations merely to change internal types. Keep scene derivation separate from persisted data.

## Quality gates

Run typecheck, lint, formatting, unit tests with coverage and production build before submitting changes. Run Playwright against that build, then the extended browser smoke script. The Playwright matrix covers desktop Chromium, Firefox and WebKit and representative mobile Chromium/WebKit. GPU checks may depend on the CI software-rendering environment; failures must be investigated rather than suppressed. Coverage is collected for first-party modules, not generated vendor code. Static lint and CI act as free automated review checks; a pinned CodeQL workflow adds JavaScript/TypeScript security analysis for this public repository; human review is still required for behavior and rendering changes. Formatting applies to TypeScript and config/documentation; generated vendor files and legacy diagnostic scripts are not reformatted. Vitest includes a domain project and a real Chromium browser integration project. Install Playwright browsers before running the full suite.

## Release and automation policy

`v2.0.0` / `stable/2.0.0` point at the owner-confirmed working baseline `e5b799869f7fbed98a9dedec5ce2e6ea424fdf08`. Preserve `stable/1.5.0`, `stable/2.0.0`, `stable/2.1.0` and experimental branches. Development occurs directly on `main`; the former `refactor/typescript` branch is retained as a historical checkpoint. The owner has authorized automatic production deployments from `main`. CI builds artifacts without invoking Vercel directly.

Dependabot is configured for `main`, with development patch updates grouped. Renderer dependencies are excluded from routine automation because they require targeted GPU validation. The privileged auto-merge workflow is disabled by default, must only target `main` and must never check out PR code. Before activating it, the owner must verify the repository's rules, required quality/browser checks, default-branch configuration and Vercel production mapping. Do not enable repository-wide auto-merge or install third-party review apps without verifying eligibility and permissions. Ordinary commits to `main` and their automatic deployments are authorized; keep deployment promotion, rollback and production configuration changes separate.

## Precision Studio

The header has one mode switch; viewport-dependent controls are moved, never cloned. The mobile canvas fills the whole screen behind the floating header and dock. Furniture symbols are derived from normalized catalogue geometry with an unknown-product fallback; they preserve object position, dimensions, and rotation and are shared by the SVG export. The 3D reference grid is optional and defaults to off.

### Editing on the plan

Furniture behaves like every other plan element: `planTarget` in `src/app.mts` picks the object under the pointer (ceiling lights last; a second tap reaches the next one in a stack) and `src/domain/plan-edit.mts` holds the pure rules for moving, turning and resizing one object or its group with the same magnets as in 3D. Materials stay in 3D. With the plan focused, Page Up and Page Down step through the elements, arrow keys move the selection (Shift for ten times the step) and Enter opens its properties; `#plan-status` announces the selection. `src/ui/panel-focus.mts` moves focus into a panel opened from the keyboard, closes it with Escape from anywhere and returns focus.

### Visual acceptance criteria

Precision Studio is a design specification, not merely a color palette. The 2D and 3D desktop editors use the same compact header, a narrow tool rail, a contiguous property inspector and a canvas footer. The mobile editor runs the scene edge to edge under one floating header, dock and zoom pill, with a context panel for the selection. The architectural 2D renderer draws quiet room paper, overhead furniture symbols, named areas, clear internal spans and overall envelope dimensions. The 3D dollhouse frames the actual geometry nearly front-on, shortens camera-facing walls without altering the plan, and uses a soft grounding shadow. Switch off automatic cutaway to see all wall heights and overhead fixtures; they remain stored and editable, including via the precision object picker.

The look of every control and surface lives in `src/design-system/`; `src/layout.css` only places things. Read the [design system reference](design-system.md) before changing either. The context panel (`src/ui/property-panel.mts`) never duplicates a field: it reveals the original control of the active property. On-object actions are drawn by `src/view3d.mts` in screen space from the pure geometry in `src/ui/selection-outline.mts`. A handle drag previews through `onFurniturePreview`, so panel values follow without touching the project, and commits one undoable change on release.

Use actual browser screenshots at 1440×900 and 390×844, with and without a selection, to review every design iteration. The Playwright workspace acceptance test asserts header/dock proportions, visible envelope dimensions, and access to secondary tools; its screenshot attachments are actual renderings, not conceptual mockups. The Chromium graphics regression also records the 3D workspace. These are structural checks, not a claim of pixel equivalence to a concept image. Projects differ in layout, assets and finishes; never change a saved project to make a screenshot look like the reference.

## Graphics quality

The editor uses a single WebGL renderer with device-aware limits. Performance disables expensive lighting and shadows, Balanced prioritizes responsive editing, and Ultra increases asset and shadow-map budgets and optionally enables screen-space ambient occlusion. The renderer falls back to direct rendering if the postprocessing pipeline cannot run. Graphics preferences are local device settings, separate from project JSON.

## Daylight and walkthrough

`src/domain/light-volume.mts` bakes bounced light into a coarse grid of probes from the same boxes the 3D view is built from, without Three.js or the DOM. `src/rendering/light-worker.mts` runs it off the main thread, first as a quick draft and then in full, and `src/rendering/bounced-light.mts` replaces the constant ambient term of the standard materials with a lookup in that grid. Only physical quality profiles use it. Windows, sun patches and lamps are sampled directly, because evenly spread rays miss them and leave blotches.

`src/domain/sun.mts` places the sun from the time of day and the optional project field `sun` (`north`, and `hemisphere` when southern). It assumes a mid-season day at a middle latitude and is not a solar study. The time of day is a device preference. The dollhouse keeps an overhead studio sun. `walkPath` in `src/domain/walkthrough.mts` plans the route to a tapped spot; keys always take over from it.

## Build-time model compression

`scripts/optimize-dist.mts` runs after Vite and compresses the models in `dist/` with meshopt and WebP. Sources stay plain glTF, which the catalog validator requires.

## Regression evidence and remaining work

- Strict application compilation and ESLint pass. After the community catalog migration, 154/154 Vitest tests passed across 29 files, with 70.49% lines, 68.36% statements, 71.42% functions and 55.62% branches. The 99 legacy IDs and 15 original model mappings passed compatibility checks; new contribution validation exercises JSON-only objects, embedded models, bad inputs and size limits. Coverage includes the editor, 3D controller and historical Photo Studio composition preview (removed in v3.0). Minimum enforced coverage is 68% lines, 65% statements, 69% functions and 53% branches. Further accessibility, GPU and edge-case tests are planned.
- Playwright desktop and mobile Chromium plus Firefox: 9/9 passed on the production build, including the dedicated SVG identity regression. Desktop and mobile WebKit were blocked before launch locally by missing system libraries (GTK4, Graphene and WOFF2). CI initially failed installing browsers on Ubuntu 26.04; the runner is now pinned to Ubuntu 24.04 for Playwright 1.56.1. The subsequent GitHub Actions run at `94e1329` passed the full Playwright matrix, quality gates, CodeQL and GPU smoke. The extended legacy browser regression remained red at that earlier commit; corrected tests now pass locally on desktop and mobile.
- The original extended browser smoke failed at SVG node identity after panning on both the stable source and the Vite refactor. The planner now performs its first fit synchronously, avoiding a delayed scale change during the first pan. The new Playwright regression passes locally in all three tested browser profiles. The extended test also contained outdated expectations for catalog size, double-bed search and placement orientation; these now compare with the current catalog and initial placement. The extended test now uses the visible wall inspector to select openings hidden by automatic cutaway and asserts the configured slider quantum rather than a hard-coded step. The extended suite passed its desktop scenario and its mobile scenario (rerun separately), including 3D finishes, cutout, undo/redo, persistence, view switching and layout. Mobile camera commands are exercised through the mobile menu. Direct opening picking on visible walls and cutaway behavior remain important regression areas.
- Historical v2.1 Photo Studio path-tracing smoke passed: 305,484 triangles, 16 samples, 320×180 denoised output in 33.9–46.5 seconds across local software-rendering runs (40.4 seconds in the final run), plus cancellation and editor recovery. This is not a hardware performance target. A Canvas2D readback warning suggests a profiling opportunity. Runtime npm audit reported zero known vulnerabilities at the time of the check.
