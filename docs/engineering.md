# Engineering guide

## Architecture and migration

Vite bundles two static HTML entry points: the planner and Photo Studio. The existing editor and renderer share the same project schema. `src/domain-types.ts` describes shared domain entities; the migrated `.mts` modules implement pure geometry, appearance, variations, interaction, mobile layout, wall junctions, surface geometry, walkthrough, photo camera and ray-budget logic, the canonical project model, furniture catalog, precision design, wall drawing, room measurements, localization data and asset manifest. 25 of the original 40 application modules are now strict TypeScript. Existing `.mjs` specifiers are retained to preserve ESM conventions; Vite, Vitest and TSX resolve them to the migrated source files.

The TypeScript configuration is strict, but the remaining JavaScript modules are temporarily included with `checkJs: false`. This is an incremental migration, not a fully typed application. Migrate each dependency boundary with tests, validate imported unknown data before treating it as typed, and remove `allowJs` only once every application module has been converted. Avoid `any`, blanket assertions and suppression directives. Keep renderer-specific Three.js types out of domain state. The original renderer versions and vendor patch logic are intentionally preserved.

`public/assets/` contains the checked-in source assets. `scripts/prepare-vendor.mjs` generates pinned, patched vendor modules under `src/vendor/`; `scripts/prepare-catalog.mjs` generates the catalog under `public/catalog/`. Neither generated directory nor `dist/` should be committed. Relative asset URLs must work in the Vite build, not just development.

## Data compatibility

Retain the version 1 project schema, millimetre geometry, IDs, localStorage keys, defaults and export format. Test legacy imports, JSON round trips, reload, undo/redo, levels and variation handling before changing persistence. Do not add migrations merely to change internal types. Keep scene derivation separate from persisted data.

## Quality gates

Run typecheck, lint, formatting, unit tests with coverage and production build before submitting changes. Run Playwright against that build, then the extended browser and Photo Studio smoke scripts. The Playwright matrix covers desktop Chromium, Firefox and WebKit and representative mobile Chromium/WebKit. GPU checks may depend on the CI software-rendering environment; failures must be investigated rather than suppressed. Coverage is collected for first-party modules, not generated vendor code. Static lint and CI act as free automated review checks; a pinned CodeQL workflow adds JavaScript/TypeScript security analysis for this public repository; human review is still required for behavior and rendering changes. Formatting currently applies to migrated TypeScript and config/documentation, not the untouched legacy JavaScript.

## Release and automation policy

`v2.0.0` / `stable/2.0.0` point at the owner-confirmed working baseline `e5b799869f7fbed98a9dedec5ce2e6ea424fdf08`. Preserve `stable/1.5.0`, `stable/2.0.0` and experimental branches. Development occurs directly on `main`; the former `refactor/typescript` branch is retained as a historical checkpoint. The owner has authorized automatic production deployments from `main`. CI builds artifacts without invoking Vercel directly.

Dependabot is configured for `main`, with development patch updates grouped. Renderer dependencies are excluded from routine automation because they require targeted GPU validation. The privileged auto-merge workflow is disabled by default, must only target `main` and must never check out PR code. Before activating it, the owner must verify the repository's rules, required quality/browser checks, default-branch configuration and Vercel production mapping. Do not enable repository-wide auto-merge or install third-party review apps without verifying eligibility and permissions. Ordinary commits to `main` and their automatic deployments are authorized; keep deployment promotion, rollback and production configuration changes separate.

## Photo Studio regression priorities

Compare interactive preview and saved image against the stable baseline on identical camera, materials, lights and project. Capture GPU capabilities, time to first sample, convergence time, memory and UI responsiveness. Test transitions between raster/path tracing, cancellation, resolution changes, context loss and low-powered mobile devices. Establish visual tolerances and performance budgets before tuning quality or changing pinned renderer dependencies. The Vite build currently reports a large Three.js bundle; measure lazy loading and chunking before modifying the renderer.

## Initial regression evidence

- 145/145 Vitest tests passed (26 files). Latest measured coverage: 62.84% lines, 38.72% statements, 44.68% functions and 36.89% branches. Thresholds preserve the original migration baseline; coverage is not yet comprehensive.
- Playwright desktop and mobile Chromium: 4/4 passed on the production build. Firefox also passed 2/2. Desktop and mobile WebKit were blocked before launch locally by missing system libraries (GTK4, Graphene and WOFF2). CI initially failed installing browsers on Ubuntu 26.04; the runner is now pinned to Ubuntu 24.04 for Playwright 1.56.1.
- The original extended browser smoke fails at line 35 (SVG node identity after panning) on both the stable source and the Vite refactor using the same Chromium binary. Keep this failure visible and investigate rendering invalidation; later assertions are not verified.
- Desktop Photo Studio path-tracing smoke passed: 305,484 triangles, 16 samples, 320×180 denoised output in 38.5–46.5 seconds across two local software-rendering runs, plus cancellation and editor recovery. This is not a hardware performance target. A Canvas2D readback warning suggests a profiling opportunity. Runtime npm audit reported zero known vulnerabilities at the time of the check.
