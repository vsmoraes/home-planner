# Home Planner

Home Planner is a browser-based, mobile-first floor plan and interior design application. Draw to scale, furnish rooms, and explore the result in interactive 3D. The application stores projects locally and does not require an account or backend.

## Features

- Precision 2D plans with architectural furniture silhouettes: walls, openings, columns, dimensions, multiple levels, snapping, undo/redo and metric/imperial units.
- Precision Studio responsive interface with a compact tool rail and property inspector, shaded 3D dollhouse, floor and wall materials, furniture and configurable objects.
- Alternative layouts, walkthroughs and adaptive real-time graphics quality.
- Local autosave, portable JSON project import/export, SVG and print output.
- Responsive desktop and touch controls; WebGL features depend on device capabilities.

## Getting started

Requires Node.js 22.12+ and npm. Use the lockfile rather than installing unpinned versions.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the URL printed by Vite. No API credentials are required. Generated vendor and catalog assets are prepared automatically. Export JSON backups before clearing browser storage; project data is specific to the browser and origin.

## Graphics quality

In the 3D editor, choose **View → Graphics quality**. Automatic adapts to your device; Performance reduces rendering cost; Balanced enables physical materials and shadows; Ultra uses higher texture/shadow budgets and optional ambient occlusion. The Reference grid setting is independent of the 2D plan and off by default. Rendering remains local.

## Contribute an object

Home Planner's catalog is data-driven: anyone can add furniture or decor with a small pull request. Create an `object.json` file in `catalog/objects/<unique-id>/`, choose an existing shape, category, dimensions and material, and the app generates its catalog preview automatically. No TypeScript or rendering code is required. Optional self-contained CC0 GLB models and PNG/JPEG previews support realistic 3D.

See the [object contribution guide](catalog/README.md) for a copyable JSON example, 3D model limits, validation commands and PR checklist. Run `npm run catalog:validate` before opening your PR.

## Engineering commands

| Command                       | Purpose                                                         |
| ----------------------------- | --------------------------------------------------------------- |
| `npm run catalog:validate`    | Validate all object definitions, assets and model budgets       |
| `npm run typecheck`           | Strict checks for all application TypeScript modules            |
| `npm run lint`                | ESLint across source, scripts and tests                         |
| `npm run format:check`        | Check formatting for TypeScript and configuration/documentation |
| `npm test`                    | Vitest domain and browser integration suite                     |
| `npm run test:coverage`       | V8 coverage across first-party application modules              |
| `npm run build`               | Generate assets, type-check and create production bundle        |
| `npm run preview`             | Serve the built `dist/` locally                                 |
| `npm run test:e2e`            | Playwright desktop and mobile regression tests (build first)    |
| `npm run test:legacy-browser` | Extended planner browser regression (build first)               |

For domain-only testing without a browser, use `npm run test:unit`. Install browser binaries with `npx playwright install chromium firefox webkit` before running the full Vitest and Playwright suites. See [engineering documentation](docs/engineering.md) for architecture, migration scope and release policy.

## Directory structure

```text
src/            App entry points, controllers and styles
src/domain/     Project model, geometry, precision and furniture catalog
src/rendering/  Shared Three.js assets, materials and rendering helpers
src/ui/         DOM, layout, controls and interaction helpers
src/i18n/       Translations and localization
catalog/        Community object definitions, schema and contribution guide
public/assets/  Versioned models, textures and other static assets
scripts/        Asset generation and extended browser diagnostics
tests/          Unit and browser regression tests
docs/           Architecture and engineering guidance
.github/        CI, CodeQL and dependency automation configuration
dist/           Generated deployment output (not committed)
```

## Precision Studio controls

Home Planner uses a single control system across the 2D and 3D editors. On desktop, the drawing rail, expandable tools and property inspector have dedicated workspace space. On smaller screens, a fixed five-slot tool dock and an automatically displayed 230 × 50 pixel floating property inspector preserve the full canvas. When an element is selected, the inspector attaches near its projected bounds, without a separate selection bar. Select the property by tapping its name, tap its value to edit, or drag a numeric value horizontally for quick adjustments. Drag the name to reposition the pill. Tap the three dots to open the full tabbed properties editor, with live diagrams and element-specific actions, then use Done to return to the pill. Tap empty canvas or press Escape to deselect. The original property controls, restrictions and history are shared by both views. The catalog still uses a sheet or a reserved side column in short landscape layouts. Applicable primary object actions are directly available in the full editor; other actions have their own tab. Only the full properties body, transient property list or complex editor, and catalog grid scroll.

The 2D and 3D inspectors share dimension controls: type an exact value, focus a dimension field to reveal its slider and adjust it with a pointer or keyboard, or use the adjacent step buttons. A complete adjustment is one undo action; Escape cancels an uncommitted typed value. Position and junction fields stay exact-entry-only, and constrained dimensions are read-only. The editing commands, project format and undo history remain shared across layouts. Controls support keyboard focus, explicit close actions and reduced-motion preferences. The layout regression tests exercise panel separation, viewport overflow, catalog filtering, numeric entry, slider history, mobile project navigation and selection actions.

## Roadmap

- [x] Establish the immutable v2.0.0 rollback checkpoint.
- [x] Introduce Vite, strict TypeScript for core geometry, domain and walkthrough modules, and Vitest.
- [x] Migrate canonical project state, furniture, materials, dimensions and rendering to strict TypeScript.
- [x] Migrate the editor, design and interactive 3D controllers; remove the JavaScript migration bridge.
- [x] Expand measured application coverage with real browser integrations and CI gates.
- [ ] Extend desktop/mobile GPU fidelity and performance regression coverage.
- [x] Replace Photo Studio with a focused two-view workspace.
- [x] Move view switching to one responsive header and render architectural furniture silhouettes.
- [x] Introduce automatic, performance, balanced and ultra rendering profiles.
- [ ] Benchmark Ultra ambient occlusion and improve models and materials against reference screenshots.
- [x] Organize application modules into domain, rendering, UI and localization directories.
- [x] Add an extensible, validated furniture catalog and community object contribution workflow.
- [ ] Explore a visual object-definition editor and automated visual previews of custom GLB models.
- [ ] Extract the remaining editor state, persistence and UI controller responsibilities behind typed interfaces.
- [ ] Review protected-branch and dependency automation settings before enabling automatic merges.

## Project compatibility

Geometry is represented in millimetres. Existing version 1 project files and browser storage keys remain unchanged. Preserve unknown or optional properties when editing project data, and maintain backwards-compatible defaults. Do not treat this tool as a structural engineering or survey-grade design system.

The previous stable release and rollback are available at [v2.1.0](https://github.com/vsmoraes/home-planner/releases/tag/v2.1.0). The older `stable/1.5.0` and experimental branches remain available. Development is on `main`; commits on `main` may automatically deploy to production. The owner has authorized this workflow. The stable checkpoints remain available for rollback.
