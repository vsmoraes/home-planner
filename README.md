# Home Planner

Home Planner is a browser-based, mobile-first floor plan and interior design application. Draw to scale, furnish rooms, and explore the result in interactive 3D. The application stores projects locally and does not require an account or backend.

## Features

- Precision 2D plans with architectural furniture silhouettes: walls, openings, columns, dimensions, multiple levels, snapping, undo/redo and metric/imperial units.
- Precision Studio responsive interface with a compact tool rail and property inspector, shaded 3D dollhouse, floor and wall materials, furniture and configurable objects.
- Furniture that can be selected, moved, turned, resized, duplicated and locked directly on the 2D plan, by touch, mouse or keyboard.
- A guided start for blank plans, including a rectangular room from two numbers.
- Walkthroughs with real daylight: light bounces between rooms, follows the time of day and the plan's north, and lamps come on in the evening. Move by tapping the floor, with WASD or arrow keys, or with the on-screen pad.
- Save any 3D view as an image.
- Alternative layouts and adaptive real-time graphics quality.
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

In the 3D editor, choose **View → Graphics quality**. Automatic adapts to your device; Performance reduces rendering cost; Balanced enables physical materials and shadows; Ultra uses higher texture/shadow budgets and optional ambient occlusion. The Reference grid setting is independent of the 2D plan and off by default. Rendering remains local. While you move, slow devices lower the resolution for a moment; the picture sharpens when you stop.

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
src/design-system/  Tokens and components shared by every control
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

Home Planner uses a single [design system](docs/design-system.md) across the 2D and 3D editors. On desktop, the drawing rail, expandable tools and property inspector have dedicated workspace space. On smaller screens the scene runs edge to edge and every control floats over it: a small header, a tool dock and a zoom pill. Nothing in the layout moves when an element is selected.

Selecting an element opens the context panel. It shows one property at a time with a row of names to switch between them, an exact value with step buttons, a slider and its limits. The chevron expands it to all properties, grouped in tabs, with Duplicate, Lock and Delete below. Close, Escape or tapping empty canvas deselects. Values that cannot be edited show a lock and the reason.

In 3D the quick actions sit on the object's outline and need no menu: drag an arrow to change width, depth or height, drag the rotate handle to turn the object or tap it for a quarter turn, and drag the object itself to move it. The matching property opens in the panel and follows live. A locked object shows a single badge that unlocks it. Selecting frames the object in the area above the panel, and closing the panel returns to the previous view unless you moved the camera. On the plan, drag the selected object to move it or its handle to turn it; tap again to reach an object underneath.

Settings, tools, rooms, view options, the object catalog and selected elements all use the same panel, one at a time. On a phone it opens above the dock, which stays visible; on its side it opens between the tools and the zoom buttons. On desktop, tools and lists open beside the rail, and properties on the right; the plan and the scene make room.

Every number, including positions, has a slider, step buttons and exact entry. Object positions travel between the walls of their room. A complete adjustment is one undo action; Escape cancels an uncommitted value. Deleting offers Undo in place. Controls support keyboard focus, explicit close actions, reduced motion and reduced transparency, and the editing commands, project format and undo history are shared by all layouts.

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

## License

The code is released under the [MIT license](LICENSE). 3D models, textures and lighting are not covered by it: each keeps the license its author gave it, listed in [CREDITS.md](CREDITS.md) and [public/assets/CREDITS.md](public/assets/CREDITS.md). Three.js is [MIT licensed](https://github.com/mrdoob/three.js/blob/r160/LICENSE). The app shows the same information under Project properties, Licences and credits.

Home Planner is not affiliated with or endorsed by IKEA or any other furniture brand.
