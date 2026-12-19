# Custom Home — home-planner

Mobile-first floor plan builder. Phase 1 is a working, dependency-free 2D editor that keeps exact geometry independent of the screen and lays the groundwork for furniture and 3D renovation planning.

## Start locally

Requires Node.js 18+ for the tests and Python 3 for the simple local HTTP server.

```sh
npm test
npm start
```

Open http://localhost:8080. The static production app is in `dist/`; deploy this folder to any static web host. No API keys, package installation, database, or build step are needed. Do not open index.html via file://, because the browser may refuse to load ES modules.

## Phase 1 — 2D floor plan editor

- Start from an example or a blank plan; rename and reopen multiple locally saved plans.
- Draw walls with two taps or a drag on desktop/touch. Edit start/end coordinates, length, angle, thickness and height. Enter exact walls from the Wall tool's Properties panel.
- Add wall-attached doors and windows: width, centre offset from wall start, height and (windows) sill height; doors also have swing direction and hinge side. Openings must fit within their wall and cannot overlap.
- Place rectangular structural columns with width, depth, centre, rotation and height.
- Add room text labels and two-point measurements. Wall dimensions, configurable grid spacing, grid/endpoint snapping and angle locking (Shift on desktop).
- Select, drag, reshape wall endpoints, delete, undo/redo; pan, pinch zoom, mouse-wheel zoom, fit to drawing.
- Metric (metres) and imperial (decimal feet in fields, feet/inches on drawing) units are exact conversions from one canonical millimetre geometry model. Switching units never changes model coordinates.
- Responsive layout: on narrow viewports tools are in a touch-friendly bottom dock and Properties is a collapsible bottom sheet. Desktop keeps the drawing tools and full-time inspector alongside the canvas.
- Browser-local autosave; import/export portable JSON, export SVG vector drawing and print current view using browser print/PDF.
- Nothing is sent to a remote data service. Browser storage is device/browser-specific; export JSON backups.

## Geometry contract

`dist/model.mjs` is the authoritative domain model. `dist/app.mjs` owns editor state, interaction, history and vector rendering. `dist/style.css` owns responsive layout. Unit tests use Node's native test runner.

- Project contains a version, unit preference, grid, construction defaults and a levels array.
- Each level defines elevation (mm), walls (centreline endpoints, thickness, height), openings (host wall ID, offset along wall, width, height, sill, swing/hinge), columns (centre, width/depth, rotation, height), labels, dimensions and a reserved furniture array.
- Geometry is in 2D world coordinates: x increases right, y increases down; all lengths in mm. Openings are relative to their host wall; offset is measured to opening centre.
- Saving retains full precision of the stored numbers. Decimal input fields round for presentation only; editing a rounded display value applies the newly entered value.
- Projects have stable IDs and schema version. Phase one intentionally supports a single active ground floor; future multi-level support can expand this without changing units.
- Shared wall endpoints can be snapped, but there is no topology solver or automatic junction healing. When editing an endpoint, adjust adjoining walls as needed.
- Display and vector output honour geometry, but print scaling and wall joins are not certified construction documents. No structural calculations, code compliance checks, or automatic room recognition are provided.

## Roadmap and acceptance criteria

| Phase | Deliverable | Mobile and desktop requirement |
| --- | --- | --- |
| 1 — Floor plan | 2D drawing, unit conversion, openings/columns, dimensions, files, local persistence | Touch drawing and pinch zoom; desktop mouse/keyboard editing; precise numeric inspector in both layouts |
| 2 — Furnishing | Furniture catalogue with configurable dimensions, drag/rotate, placement constraints, room naming and layout alternatives | Touch-friendly item picker and numeric controls, desktop drag and drop; same exact geometry and project format |
| 3 — 3D | Extruded walls and columns using saved heights, actual openings, floor/ceiling surfaces, furniture geometry and camera navigation | Performance-budgeted mobile viewport with touch orbit/pan; desktop orbit and keyboard/mouse support; shared 2D/3D model |
| 4 — Renovation | Existing vs proposed layouts, demolition/new-element layers, material estimates, multiple storeys and project synchronisation | Responsive revision comparison and project settings; optional account/backend; exports with clear units and assumptions |

### Phase 1 acceptance checks

- Place/edit a wall of precisely 4 metres; switch units and back without changing its internal length.
- Place correctly sized doors/windows on a wall; reject oversize/overlapping openings and a wall edit that invalidates them.
- Edit the size, height, rotation and position of a column.
- Add a measurement between two points; verify correct metric/imperial display.
- Confirm tool access, panning/zooming, property inputs and save/open on mobile touch and desktop mouse/keyboard.
- Save/reload, export/import, undo and redo changes. Keep data model portable to later 3D rendering.

### Testing

`npm test` exercises geometry, precision, grid snapping, opening collision/fit constraints, wall removal, and import schema checks. UI interaction tests should be expanded with real Android/iOS device tests before production use.

This is a renovation-planning tool, not a substitute for verified site measurements, engineering design or permit drawings.
