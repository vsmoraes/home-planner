# Home Planner

Mobile-first floor plan builder. Phase 1 provides the scale-accurate 2D editor; Phase 2 adds Three.js visualization; Phase 3 adds 3D interior finishes and custom wall cutouts.

## Start locally

Requires Node.js 18+ for the tests and Python 3 for the simple local HTTP server.

```sh
npm ci --ignore-scripts
npm test
npm start
```

Open http://localhost:8080. The static production app is in `dist/`. Run `npm run build` to validate the model and prepare pinned, locally served Three.js assets; deploy the resulting folder to any static web host. No API keys or database are needed. Vercel uses `vercel.json` in the repository root to install the locked dependency, run the tests and publish `dist/`. Do not open index.html via file://, because the browser may refuse to load ES modules.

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

## Phase 2 — Interactive 3D preview (original scope)

- Use the persistent **2D Edit / 3D View** switch in the toolbar at any time (keyboard: 2 or 3). The last selected view is remembered per browser.
- All edits happen in 2D. Undo/redo, editing tools and inspector remain unavailable in 3D; switching back restores the current plan and editing state.
- The 3D scene is derived from the exact same level, without modifying or migrating existing project files. Each wall and column uses its stored height (default 2.7 m), thickness, orientation and position. Wall solids are split around the actual door/window apertures; windows show glass and frames, doors show an open leaf corresponding to the 2D hinge and swing.
- Drag to orbit, scroll/pinch to zoom, right-drag or two-finger drag to pan. Buttons reset the camera, show the top view and zoom. This is a roofless architectural visualization, not a 3D editor.
- `dist/geometry3d.mjs` is a pure geometry projection; `dist/view3d.mjs` is a lazy-loaded Three.js viewport with OrbitControls. Three.js is pinned in the lockfile and bundled locally at build time, rather than loaded from a CDN. No network request is made for imported plan data.
- The platform is a rectangular ground reference, not a computed room floor, and room labels and dimension annotations remain 2D-only. WebGL is required; the 2D editor remains usable if 3D initialization fails.

## Phase 3 — Interior design

- Switch to **3D Design**. Tap a floor or wall, or use the accessible room/wall dropdowns. The Floors, Walls and Cutouts tools filter surface selection; Camera prevents selection while orbiting.
- Enclosed centreline wall networks automatically form rooms, including T-junctions and crossings. Room names use existing 2D labels; open boundaries do not become rooms. Floor patches follow the detected polygon (wall geometry covers the centreline edge).
- Apply oak, laminate, tile, marble, concrete or carpet, with editable color, repeat size in project units and pattern angle. Locally generated procedural patterns do not require a paid asset service.
- Each wall has independent left/right finishes (matte paint, satin paint, plaster, brick), adjustable color, and a room-wide finish action. Tap a wall face or use the face selector.
- Add/edit/remove rectangular or arched wall cutouts. Width, height, centre offset from wall start and sill height use the chosen measurement system. Cutouts remove actual solid geometry, without a leaf/frame, and appear as non-editable dashed markings in 2D. Arches use 32 narrow segments. Horizontal overlap with an existing opening is conservatively rejected; cutouts cannot extend beyond the wall.
- Finishes and cutouts share the existing project state, undo/redo, local autosave and editable JSON export. Existing v1 project files load without migration; a room finish uses a stable directed-wall boundary key while topology stays unchanged. Redrawing a boundary or splitting it into different rooms may require reapplying finishes.
- The mobile inspector is a collapsible bottom sheet; desktop has an adjacent inspector. Complex nested/disconnected room boundaries and coincident wall segments are not modeled as holes; room detection is based on closed centreline topology, not a survey-grade floor area calculation.
- Cutouts are renovation design proposals only; structural safety must be evaluated separately.

## Geometry contract

`dist/model.mjs` is the authoritative domain model. `dist/app.mjs` owns editor state, interaction, history and vector rendering. `dist/style.css` owns responsive layout. Unit tests use Node's native test runner.

- Project contains a version, unit preference, grid, construction defaults and a levels array.
- Each level defines elevation (mm), walls (centreline endpoints, thickness, height), openings (host wall ID, offset along wall, width, height, sill, swing/hinge), columns (centre, width/depth, rotation, height), labels, dimensions and a reserved furniture array.
- Geometry is in 2D world coordinates: x increases right, y increases down; all lengths in mm. Openings are relative to their host wall; offset is measured to opening centre.
- Saving retains full precision of the stored numbers. Decimal input fields round for presentation only; editing a rounded display value applies the newly entered value.
- Projects have stable IDs and schema version. Phase one intentionally supports a single active ground floor; future multi-level support can expand this without changing units.
- Shared wall endpoints can be snapped, but there is no topology solver or automatic junction healing. When editing an endpoint, adjust adjoining walls as needed.
- Display and vector output honour geometry, but print scaling and wall joins are not certified construction documents. No structural calculations or code compliance checks are provided. Room recognition is based on the planar centreline graph.

## Roadmap and acceptance criteria

| Phase | Deliverable | Mobile and desktop requirement |
| --- | --- | --- |
| 1 — Floor plan | 2D drawing, unit conversion, openings/columns, dimensions, files, local persistence | Touch drawing and pinch zoom; desktop mouse/keyboard editing; precise numeric inspector in both layouts |
| 2 — 3D preview | Read-only extruded walls, real openings, columns, and orbit/pan/zoom using saved dimensions | Touch orbit/pan and desktop mouse controls; shared 2D/3D model |
| 3 — Interior design | Room floors, independent wall-face finishes and editable cutouts | Tap/click surfaces, mobile bottom sheet, desktop inspector |
| 4 — Furnishing | Furniture catalogue with configurable dimensions, placement, rotation, 3D objects and layout alternatives | Touch-friendly item picker and numeric controls, desktop drag and drop; same exact geometry and project format |
| 5 — Renovation | Existing vs proposed layouts, demolition/new-element layers, material estimates, multiple storeys and project synchronisation | Responsive revision comparison and project settings; optional account/backend; exports with clear units and assumptions |

### Phase 1 acceptance checks

- Place/edit a wall of precisely 4 metres; switch units and back without changing its internal length.
- Place correctly sized doors/windows on a wall; reject oversize/overlapping openings and a wall edit that invalidates them.
- Edit the size, height, rotation and position of a column.
- Add a measurement between two points; verify correct metric/imperial display.
- Confirm tool access, panning/zooming, property inputs and save/open on mobile touch and desktop mouse/keyboard.
- Save/reload, export/import, undo and redo changes. Keep data model portable to later 3D rendering.

### Phase 2 acceptance checks

- Toggle between views on desktop and a mobile viewport; the plan and undo history stay intact.
- Change wall length, height, or thickness in 2D; check that the next 3D view reflects it.
- Inspect window sill and head heights, door swing and column rotation. Orbit, pan, zoom, reset and top view should work without mutating geometry.
- Try a blank project and a plan saved before Phase 2; 2D remains usable even on devices without WebGL.

### Testing

`npm test` exercises 2D geometry, precision, grid snapping, opening collision/fit constraints, wall removal, import schema checks, 3D aperture volume, angled wall projection, column dimensions, blank plans and immutability. Phase 3 tests cover room topology, stable finish IDs, independent wall faces, legacy imports, cutout volume and validation. Optional browser regression: install Playwright separately, then run `node scripts/browser-smoke.cjs` after the build (set `CHROMIUM_PATH` to an installed Chromium executable). It checks desktop and mobile layouts, material edits, cutouts, undo/redo, reload and view switching. Real iOS/Android device tests are still recommended.

This is a renovation-planning tool, not a substitute for verified site measurements, engineering design or permit drawings.

## Phase 3.1 — Contextual 3D editing

Select a wall face or floor directly to open its inspector; select a window or cutout to edit elevation. Empty space and Close deselect. The global object chooser was removed in Phase 3.4 in favor of direct picking. Texture tiles are generated using the same procedural textures as the 3D materials; color swatches include a custom picker. Add cutouts from the selected wall's inspector. Select an opening and drag it vertically (a translucent preview follows the pointer, committed as one undoable edit on release), or use the height field, slider and raise/lower buttons. Dragging respects the wall bounds and snap preference (up to 50 mm); numeric elevation rejects out-of-wall values. Windows retain width, height and horizontal position editing in 2D; cutout geometry stays editable in 3D. A closeable desktop inspector and mobile bottom sheet keep the model visible. Existing saved plans require no migration.

## Phase 3.2 — Immediate updates and opening/column sizing

All design edits save immediately: material and palette swatches on click, color pickers on selection, numeric fields on Enter or blur, and elevation sliders on release (each completed edit is one undo step). The wall-context Add cutout action immediately creates a correctly sized cutout in a free segment, then opens its inspector. Windows and doors can be resized and repositioned along their host wall in 3D, with the same geometry validation as 2D; windows and cutouts retain elevation controls. Columns have editable width, depth and height and a wall-style finish applied to the entire column. Existing columns without a finish retain their original blue-grey paint. All geometry and finishes are shared by both views, with backward-compatible JSON and no new service dependencies.

## Phase 3.3 — Workspace navigation

The project-wide Metric/Imperial preference is available in Properties in both modes, even without selection. Changes are immediate, undoable and persisted; geometry stays in millimetres. Switch 2D/3D using the bottom navigation next to the zoom buttons. The navigation remains available when the mobile properties sheet or desktop inspector is open.

## Phase 3.4 — Restored properties and stable 3D rendering

Both Properties panels expose project units, grid spacing, display/snapping preferences, wall/column construction defaults and plan summary without object selection. Tool-specific and selected-element controls remain contextual. The global Choose object menu is removed; directly tap a wall, floor, column, window, door or cutout in 3D (a wall still lists its own openings).

The renderer builds only exposed faces of oriented solid boxes, assigning a deterministic owner to shared surfaces at joins and removing internal faces, without changing saved wall/opening dimensions. It avoids per-box wire outlines and invisible proxy draw calls, coalesces camera/resize renders into one animation frame, tightens perspective clipping to the plan's extent and camera depth, and retains meshes when only project settings change. Geometry and finish edits still update immediately.

## Phase 3.5 — Contextual measurements and sliders

Metric/Imperial is shown only in Project Properties, not when an object or drawing tool is selected. Use the Project properties action in the contextual inspector or deselect an object to return to the project settings. Each editable numeric dimension and angle has a paired accessible range slider; precise entry remains available outside suggested slider ranges where geometry permits. Ranges for openings reflect the host wall, neighbours and arch geometry; wall bounds preserve existing openings. Slider movement respects grid snapping for coordinates and wall length, finer increments for construction dimensions and exact valid endpoints. Numeric values and sliders use the project's display units while model values remain millimetres. Slider previews are throttled to animation frames; one completed gesture records one undo entry and autosaves. The former Raise/Lower buttons are removed; opening elevation can still be adjusted by a slider, numeric input or direct 3D dragging.

## Phase 4 — Furniture and appliances

Open **+ Furniture** in 3D. Search 57 original, dimensioned catalog items across bedroom, kitchen, living room, dining room, home office, bathroom, laundry, lighting and decoration. Thumbnails are generated locally from the same procedural model parts; these are generic furniture designs, not manufacturer-specific product files or official IKEA models. Select an item to add it at a suggested location, then drag it on the horizontal plane with mouse/touch or use the paired exact numeric and slider controls for size, X/Y position, rotation and elevation. Color and material swatches, duplicate and delete are contextual. The project snap preference controls grid and nearby-edge snapping. Conservative rotated-envelope collision notices include walls, columns and furniture, and respect elevation and rectangular opening gaps. Notices are advisory and do not prevent intentional overlap. Furniture is read-only in 2D and appears as rotated, correctly sized footprints in SVG exports too. Geometry is shared and scale transforms do not rebuild walls/floors; furniture appearance changes update only the affected item. Each placement, completed drag or slider gesture is one undoable change; JSON autosave retains furniture with backward compatibility for older empty plans.

### Phase 4.1 – fixed-size furniture and improved fixtures

The catalog now contains 83 items, with distinct standard-size variants, dedicated
sanitaryware, sinks, mixers, showers and vanities. Product dimensions are fixed
after placement; existing saved dimensions and any legacy elevations are retained
rather than silently rescaled. Only non-floor mounting types expose elevation.
New floor-standing items are anchored to zero elevation. New wall fixtures try
a wall face, countertop/inset fixtures try compatible existing hosts, and warnings
distinguish intentional fixture overlap from unrelated collisions. This is a
visual planning aid, not plumbing or installation validation.

Previews are local PNGs baked from shared Three.js geometry using a software depth
buffer and studio lighting. They depict original generic real-world furniture
forms, not retailer photographs. Run `npm run build` to bake these previews as
well as the pinned Three.js vendor files. No third-party image URLs are required.

Select a wall, door, window, column, label or measurement in the 2D plan to reveal
the canvas Delete action. Deleting a wall also removes its attached openings;
undo restores them in a single action. Furniture remains read-only in 2D.

### Phase 4.2 – selection-first editing

Tap or click an object to select it before moving it. Selection has a teal
outline and contextual actions; Properties is opened manually and closing it
retains the selection. The project settings remain reachable when nothing is
selected. In 3D, architecture stays in its existing editing mode; only furniture
and selected window/cutout elevation use object dragging. Drag elsewhere to orbit.

Draw a wall by swiping or dragging from the start to the end; the live snapped
preview displays length, angle and thickness and does not change the saved model
until release. Tap-to-tap drawing remains available. Cancelled gestures do not
commit. New 2D elements automatically select themselves and return to Select,
with the inspector closed.

### Phase 4.3 – navigation and cutaway view

The Home Planner header and browser title use the product name. Properties
buttons display the active context (project, tool, or selected element type).
In 2D, Shift + drag in Select pans the view without changing the model; Shift
while drawing still locks the wall angle. Zoom uses - and +, with fit retained.

The 3D Object catalog is always available on the left on desktop. On mobile,
choose a category in the bottom tool strip or tap Add objects to expand the
searchable horizontal catalog. Placement closes the mobile tray and selects the
new object without opening its properties. All 83 catalog items remain available.

Automatic cutaway hides foreground walls and their attached openings in angled
views, restores walls as the camera orbits, and keeps the selected host visible
for editing. Near-vertical views show the complete plan. Use the wall icon next
to the 3D navigation controls to disable cutaway. This affects rendering and
picking only, not saved geometry, finishes, or history.

### Phase 4.4 – connected wall geometry

Wall centreline endpoints snap to existing endpoints and to the middle of
existing walls, forming L and T junctions. Free wall ends are flush at their
specified coordinates. At connected corners the wall outlines form a continuous
union, and the 2D drawing partitions the union into non-overlapping selectable
footprints. The 3D renderer uses the same corner cap rules and removes shared
internal and coincident surfaces. Properties distinguishes the editable
centreline length from the actual joined wall span.

Adding, moving and resizing walls rejects duplicate/overlapping spans,
unconnected thickness overlaps, and through-crossings (end the wall at the
junction and draw the next segment separately). A red live preview indicates
an invalid wall. Junctions also cannot obstruct attached openings; new cutouts
seek clear space away from junctions. Existing saved plans remain readable;
legacy overlap is rendered as one footprint without silently deleting walls.

### Phase 4.5 — Precision editing

- Object drags move in 0.01 m or 0.01 ft increments, independently of the drawing grid. Nearby physical edges and wall junctions magnetize within 75 mm; exact connection coordinates override rounding. Hold Shift while dragging an already-selected item to bypass magnets. Shift-drag empty space still pans.
- Dimension fields display two decimal places. Sliders use the active unit's hundredth-step, while internal millimetres retain full geometry precision to keep saved projects and exact joints intact.
- Wall length changes retain a connected endpoint, preserve attached openings and interior T junctions, and lock length/angle when both ends are connected. Opening dimensions maintain contacted edges. Column dimensions retain contacting faces and lock the relevant axis when both opposing faces are connected.
- Furniture remains fixed-size; the floor plan remains editable only in 2D and furniture/opening elevation edits follow the existing 3D interaction rules.

### Phase 4.6 — Internal room dimensions

- Closed-room dimensions are measured from inside wall face to inside wall face, not from centreline to centreline. Through walls show separate spans when a partition divides a room, with each partition thickness counted once.
- Room detection keeps its stable topology-based IDs, but derives the inside boundary using the thickness of each wall, including unequal and angled walls. Project and floor properties report internal room area.
- The Measure tool snaps to physical faces. Exact wall creation and wall length properties use clear length between connected wall faces (or a free endpoint); structural centreline length and coordinates remain available for reference. Both-end connection locks are unchanged.
- Example: 5.00 m internal width divided by a 0.15 m wall leaves 4.85 m total usable width, or 2.425 m per equal room. Two clear 2.50 m rooms require 5.15 m between the enclosing walls' inside faces.
- Saved plans are not moved or rescaled; corrected measurements are derived from existing geometry.

### Phase 4.7 — Junction-aware wall creation

- Entered wall lengths are clear spans. When a new wall forms a corner with a free endpoint, extend the existing wall along its own axis by the junction allowance, then add the new wall's allowance. Openings retain their world positions. The transaction is committed as a single undo action.
- Four 5.00 m walls drawn with exact placement create a 5.00 × 5.00 m inside square even with unequal wall thicknesses. Attached T junctions use the through wall's actual thickness without extending through walls.
- Shift locks drawing to horizontal or vertical. Near-orthogonal drags automatically align; magnets only snap a locked run to intersections on the locked axis. If an incompatible connection cannot be made without consuming an existing clear span, placement is rejected rather than silently creating a skewed corner.
- Wall Properties show structural centreline length separately and provide start/end junction allowances. When a single adjoining wall owns the allowance, editing it changes that wall's physical thickness, and room measurements update; ambiguous multi-wall junctions stay automatic.
- Existing projects retain their original geometry. For intentionally oblique/concave rooms, actual interior face lengths are derived from room boundaries; the editable clear wall run is measured along the wall axis.


## Warm Studio redesign (0.5.0)

- Compact desktop drawing rail and optional properties inspector. On phones, frequent tools are in the bottom bar, and More reveals the remaining tools.
- 3D Objects catalog opens on demand and can be closed without clearing the selected element. Existing visual material and color controls remain contextual.
- Project Properties offers System, Light and Dark appearance, saved independently in local storage. Both drawing colors and the 3D background adapt; project materials, measurements and undo history are unaffected.
- Catalog thumbnails use the existing corresponding model geometry on a warm studio background. No external image service or paid dependency is needed.
- The existing project file format is unchanged.


## Canvas-first object editing (0.5.1)

Select a furnishing in 3D to reveal the compact contextual action bar. Move by dragging the selected object, choose Rotate or Resize for projected editing handles, and use Height for eligible mounted items. Drag handles or use their arrow keys; resize is in the object's local axes, optional Lock preserves proportions, and rotation snaps near 15-degree increments (Shift bypasses angle snapping). A completed drag saves one history entry. Selected furniture retains the original catalog size initially but can be resized, with its footprints and collisions reflecting the actual dimensions. Structural objects do not receive these transform handles.

On mobile, Properties opens at a compact height; More details expands it, and closing preserves selection. 2D/3D and zoom controls remain available. No change to the saved-project schema.

## Canvas-first 3D catalog (0.5.2)
- Direct selection remains active in 3D: no Select tool or permanent two-button dock is required.
- The Objects launcher sits in the existing context bar. The closed catalog reserves no space; on desktop and compact landscape screens it opens at the left, while portrait phones retain the bottom catalog.
- Close the catalog or choose an item to immediately return to the unobstructed canvas; search and category state are kept.

## Furnished example home (0.5.3)
Project → Load example creates a new, editable 100.0 m² net-area plan (excluding wall thickness), with 80 independently selectable catalog objects. Eight named spaces include an open living/dining/kitchen, two bedrooms, entrance hall, home office, two bathrooms and laundry. Room floors, wall finishes, doors, windows and a wide passage are preconfigured. The furnished example is also the starting plan for new visitors; previously saved plans are not replaced. Every explicit load has a new project ID and can be undone.

## Flush placement and faster 2D rendering (0.5.4)
- The 100 m² example now places wall-backed items on the actual inner wall face, not near it. Wall-facing catalog models have full-depth backs or mounting plates, and common wall-backed items prefer exact wall placement when added. Drag magnets prioritize wall-face contact; Shift still bypasses magnets.
- The 2D editor retains separate grid, architecture, furniture, labels, measurements and preview SVG layers. Panning updates the viewport without recreating model DOM; zoom adjusts furniture strokes and labels through inherited CSS variables; wall/room geometry is memoized and pointer events are coalesced per animation frame.
- Existing saved plans remain unchanged. Reload the example to see the revised layout.

## Refinement release (0.5.5)
This release deliberately retains the same Three.js version, interactive WebGL renderer, camera, cutaway and structural model. No image rendering, compatibility graphics or path tracing is included.
- 95 local catalog items (12 additional everyday variants) and improved search aliases; generated 288 × 208 catalog cards use the exact same normalized geometry and role finishes as the live objects. Cards lazy-load; search has clearer empty-state and reset actions.
- Original models now have product-specific cushions, pillows and duvets, cupboard handles, recessed cabinet details, appliance screens and control panels, shower hardware, lighting and plants. Existing IDs, default sizes and positioning envelopes are unchanged.
- Textures include distinct wood grain, plank seams, fabric weave, leather, brushed metal, marble, brick and plaster patterns. No remote asset requests, extra lighting passes or new render targets.
- Furniture meshes are merged by material role, cached per product and reused across instances. Per-object transforms, raycast IDs, emissive selection and editable colors are retained; reference-counted furniture texture maps are shared and disposed when unused. The furnished example reduces furniture mesh draw calls from 437 to 240 (the final count may vary slightly by asset details). This is a geometry-level proxy, not a measured phone FPS improvement.
- All existing local project data and the 2D layer cache remain compatible. The 3D catalog and property sheets retain their portrait, landscape and desktop layouts; Escape closes the active panel before deselecting.
- Preview release first: verify on a real touch device before production promotion. The offline catalog preview generation is build-time only, not a new end-user renderer.

### 0.5.6 — Canvas-first mobile refinement

- Single mobile dock: drawing shortcuts or Add objects, view switch, and zoom. Secondary project, camera and drawing settings live in the header menu.
- Catalog and property drawers support collapsed, compact and expanded heights; drag the grip or use the expand button. Landscape uses side panels.
- Existing object selection, catalog, keyboard shortcuts, autosave and undo remain unchanged.
- Warm physically based lighting and a single bounded CPU-generated contact-shadow texture add visual depth without path tracing, post-processing, shadow maps or additional GPU render passes. Contact shadows update only when the model changes.

## 1.0.0 — Stable Home Planner

The feature set and mobile-first interface of 0.5.6 are promoted unchanged to the first stable release. The existing scale-accurate 2D editor, interactive 3D viewer, catalog, contextual properties, local project storage and undo/redo remain the baseline. This is a version milestone, not a change to the project file format or renderer. Future high-fidelity rendering research must preserve this known working baseline and be evaluated independently before replacing the production viewer.

## 1.1 — Realistic 3D experiment (not a production release)

- 15 catalog entries use 13 unique locally packaged CC0 glTF models; all 95 products retain their fixed canonical dimensions, IDs, 2D footprints and original geometry fallback. Credits and source manifest are in `dist/assets/`.
- Nine photographed PBR surface sets (tinted diffuse, normal, roughness), an indoor HDR environment, shadow-mapped sunlight and existing contact shadows. No path tracing, separate compatibility renderer, external runtime requests or paid rendering.
- Desktop, mobile and economy profiles automatically cap decoded texture size, device pixel ratio, concurrent model downloads and shadow resolution. Low-capability touch devices skip shadow maps and environment lighting. Rendering is still on demand; shadow maps are only refreshed when the project geometry or cutaway changes.
- Assets are committed and served locally; optional developer-only regeneration uses `python3 scripts/prepare-realistic-assets.py` (Pillow and curl). No asset preparation service is required for deployment.
- `npm test` validates asset integrity, scale and fallback in addition to the existing regressions. Run `node scripts/realism-smoke.cjs` after building, with Playwright and a Chromium executable available, to test the full furnished example on three viewport sizes.
- Optional rendering comparison: install `@babylonjs/core@9.40.0 @babylonjs/loaders@9.40.0 esbuild` separately for development, expose these dependencies to `scripts/benchmark/`, and bundle each of `scripts/benchmark/{three,babylon}.mjs` using esbuild with `--bundle --format=esm --outfile=dist/benchmark/ENGINE.js`. Create matching `dist/benchmark/ENGINE.html` files containing `<canvas width="800" height="600"></canvas><script type="module" src="ENGINE.js"></script>`, then run `node scripts/benchmark-run.cjs`. This is a shared-geometry, same-camera benchmark, not a feature-complete Babylon port. Babylon is never bundled in production.

### Initial renderer comparison (software WebGL)

Chromium 158 with SwiftShader, 800 × 600, the same four packaged models, three architectural boxes, camera path and 1024-pixel shadow map; 8 warm-up frames and 30 measured synchronous frames (`gl.finish()`). Three.js 0.160.1: median 7.9 ms, p95 16.8 ms. Babylon.js 9.40.0: median 24.2 ms, p95 82.5 ms. Renderer material/lighting defaults and internal implementations differ; this is a small synthetic scene, not a mobile GPU measurement or an app-wide FPS claim. Keep the existing Three.js architecture; require real-device verification before merging to main.

### Object insertion and Locate

The catalog still adds an object with one tap. Its initial position prefers the room and area currently viewed, with compatible wall/fixture mounting, snapping and collision-free candidates where available. In a crowded room it can choose another available location; the camera immediately centers and frames the newly selected object with a small "New object" marker. The selected object's label doubles as Locate, allowing it to be recentered after navigating away. Duplicates receive the same reveal, Properties stays closed, and insertion is one undoable mutation. If no free candidate exists, the normal collision warning remains available. No changes were made to the project format or graphics pipeline.

`node scripts/placement-smoke.cjs` checks the furnished 100 m² example at desktop, phone portrait and phone landscape sizes using local geometry fallback.

## 1.2.0 — Precision Interior Design

In the 3D view, open **Precision** for centimeter (or 0.01 ft) nudges, turn increments, alignment, selection by name, and live clearance guides. Select an object first; the guides measure horizontal gaps from its actual rotated footprint to nearby wall faces and vertically overlapping objects. Alignment magnets preserve physical contact snapping; Shift bypasses magnets while dragging. Compatible countertop items can snap to a fitting support at the correct height.

Use Multi-select on touch or Ctrl/Cmd-click on desktop, then Group to preserve a set as a unit. Move, rotate, duplicate, align, ungroup or lock the selection; locked items cannot be accidentally transformed or deleted. Group membership and locks are optional fields in the existing project format, and each action is undoable. Use the room picker or a selected floor's Focus room action to show its furniture and boundary walls (shared walls may extend beyond the room). The view filter doesn't change your project. All rooms restores the whole plan.

The established Three.js renderer remains in place. The precision tools are a compact optional overlay, not a new full-screen drawer. No external rendering services or new paid dependencies are required. 
Run `npm test` and `node scripts/precision-smoke.cjs` after building (Playwright and Chromium required for the latter). 

## 1.5.0 — Stable multilingual release

This is the stable rollback baseline for Home Planner. For future emergency rollbacks, restore the exact 1.5.0 release commit rather than older renderer experiments or the 1.0 baseline. Keep the stable reference unchanged. Changes beyond 1.5 should preserve the existing project file format, mobile and desktop support, and the tested Three.js workflow.

- Project Properties contains a language selector: English, Español (Spain), and Português (Brasil).
- The preference is stored on the device independently of the measurement system and saved project; switching languages preserves the current plan and editing history.
- Drawing tools, contextual properties, precision controls, catalog names and categories, material names, help, notifications and accessible control labels are localized. Catalog search accepts English, Spanish and Portuguese with accent-insensitive matching.
- Stored measurements, product IDs, project file compatibility, and project names are unchanged. Standard room and furniture labels are translated at display time.
- Run `npm test` and `node scripts/i18n-smoke.cjs` after building to exercise language changes, search and persistence on desktop, mobile portrait and mobile landscape.

## 2.0.0 — Immersive interior planning

Home Planner remains a single-floor planner. Use **View** in 3D to choose daylight or evening lighting, enter an immersive orbit view, or start a walkthrough. Drag to look, use WASD/arrow keys or the touch movement pad, and use the room picker to reposition. The walkthrough uses an approximate human-sized collision footprint, avoids walls, columns and furniture, and respects passable openings; it does not edit the project. Exiting restores the orbit camera. Light and trim improvements use the existing real-time Three.js pipeline and local assets, with capped lighting on mobile and no extra local lights in economy mode.

Select a compatible cabinet, wardrobe, shelving or laundry module and use **Extend modules** to connect another catalog variant to either side. Modular magnets align compatible side faces during dragging; Shift bypasses them. Select contiguous base units together to add a continuous countertop. Placements and countertop insertion reject overlapping obstacles and remain undoable.

Open Project files → **Design variations** to create and switch independent saved copies of a plan. The original, its variants and their names are retained in the local project library; switching variants starts a separate undo history. These copies are local, not cloud-synchronized. Old project files remain readable. All new controls are translated into Spanish and Brazilian Portuguese.

`npm test` includes walkthrough, modular join, countertop, variant-copy and visual trim geometry regressions. Run `node scripts/version2-smoke.cjs` with Playwright and Chromium after the build to exercise the 2.0 workflow in desktop, phone portrait and phone landscape viewports. Software WebGL browser checks do not replace testing on physical phones. The v1.5.0 stable rollback reference remains unchanged.

## Experimental Photo Studio (separate branch)

Open **Project files → Photo Studio** on either the 2D or 3D screen. The editor saves its current plan and undo/redo history for the return trip, explicitly releases its WebGL context, and navigates to a separate read-only document. The interactive renderer is not used to generate photos. The studio shares the original scale-accurate wall faces, openings, columns, floor finishes, catalog geometry and locally packaged CC0 assets. No AI, path tracing, remote renderer, uploads or paid services are required.

- Frame an overview by orbiting or choose the current 3D camera or one of four room camera positions. Interior shots include provisional flat ceilings at the room's lowest boundary wall height; roofs and ceilings are not editable project elements. Adjust look direction, pitch, exposure, daylight/evening/night and aspect ratio.
- Generate a progressive PNG using distributed camera/soft-shadow samples. This is a real-time physically based raster renderer, not a full global-illumination/path-tracing simulation. On supported desktop GPUs, exports up to 1600 px use a bounded, lower-resolution GTAO pass; unsupported hardware, economy/mobile and larger exports skip that pass. Local texture/model assets are the same assets already shipped with the app, with procedural fallback for missing models.
- Device tiers cap the longest output dimension at 960, 1600 or 2560 px and use 4, 8 or 16 samples, respectively. Cancel is available between samples; returning to the editor releases studio resources and recreates the normal view. A lost WebGL context displays an error with the Back to planner action still available.
- Photos are generated in the browser and can be saved as PNG. They do not modify the plan or persist by default. Camera composition and lighting are temporary presentation settings. Browser storage limits may prevent opening the studio if the current undo/redo session cannot be saved safely.
- Run `npm test`, `npm run build`, and `node scripts/photo-smoke.cjs` with Playwright/Chromium. Verify actual iOS and Android GPUs before merging; software WebGL tests are not physical-phone stability or professional photorealism certification. The production branch and 1.5.0 rollback reference remain unchanged while this experiment is evaluated.
