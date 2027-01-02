import { clampHour, DEFAULT_SUN, formatHour, isEvening } from './domain/sun.mjs';
import {
  dragFurniture,
  editFurniture,
  rectangleRoom,
  stackingOrder,
  stepElement,
  travellingWith,
} from './domain/plan-edit.mjs';
import { planarBounds } from './domain/precision-design.mjs';
import { canElevate, collisions, roomSpan } from './domain/furniture.mjs';
import { focusInto, installPanelFocus } from './ui/panel-focus.mjs';
import { canvasControlBounds } from './ui/canvas-controls.mjs';
import type {
  Project,
  ProjectIdentity,
  Point,
  Wall,
  Opening,
  PlanElement,
  Dimension,
  Endpoint,
  Furniture,
} from './domain/domain-types';
import type { Appearance } from './ui/appearance.mjs';
import type { SheetLevel } from './ui/mobile-layout.mjs';
import type { makeViewer } from './view3d.mjs';
type Viewer = Awaited<ReturnType<typeof makeViewer>>;
type Camera2D = Point & { s: number };
type Tool = 'select' | 'wall' | 'door' | 'window' | 'column' | 'label' | 'measure' | 'pan';
type OpeningTool = 'door' | 'window';
type ToolState = {
  defaultOpening: Record<OpeningTool, number>;
  defaultColumn: { width: number; depth: number };
  wallDraw: { x: number; y: number; length: number; angle: number };
  draft: Point | null;
};
type HistoryEntry = Project | { project: Project; ui: ToolState };
interface Drag {
  pid: number;
  start: Point;
  screen: Point;
  last: Point;
  target: SVGElement | null;
  id: string | undefined;
  handle: Endpoint | 'rotate' | undefined;
  mode: ReturnType<typeof planGesture>;
  before: Project | null;
  obj: PlanElement | null;
  moved: boolean;
  preview: { a: Point; b: Point } | null;
}
interface CatalogEntry {
  id: string;
  updatedAt: string;
  project: ProjectIdentity;
}
type PlanPart = 'architecture' | 'furniture' | 'labels' | 'dimensions' | 'preview';
type WallPlacement = ReturnType<typeof planWallPlacement>;
type Direction = 'forward' | 'back' | 'left' | 'right';
function required<T extends Element = HTMLElement>(s: string): T {
  const el = document.querySelector<T>(s);
  if (!el) throw Error('Missing planner element: ' + s);
  return el;
}
function eventElement(e: Event) {
  return e.target instanceof Element ? e.target : null;
}
function fieldControl(s: string) {
  const el = required(s);
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement))
    throw Error('Missing form field: ' + s);
  return el;
}
function isOpening(obj: PlanElement | null | undefined): obj is Opening {
  return !!obj && (obj.kind === 'window' || obj.kind === 'door' || obj.kind === 'cutout');
}
function isOpeningTool(t: Tool): t is OpeningTool {
  return t === 'door' || t === 'window';
}
function isTool(t: unknown): t is Tool {
  return typeof t === 'string' && TOOL.some((x) => x.id === t);
}
function isProjectNumber(key: string): key is 'grid' | 'defaultWallThickness' | 'defaultHeight' {
  return key === 'grid' || key === 'defaultWallThickness' || key === 'defaultHeight';
}
function isProjectToggle(key: string): key is 'showGrid' | 'snap' | 'showDimensions' {
  return key === 'showGrid' || key === 'snap' || key === 'showDimensions';
}
function isDirection(value: unknown): value is Direction {
  return value === 'forward' || value === 'back' || value === 'left' || value === 'right';
}
function isCatalogEntry(v: unknown): v is CatalogEntry {
  return (
    !!v &&
    typeof v === 'object' &&
    'id' in v &&
    typeof v.id === 'string' &&
    'updatedAt' in v &&
    typeof v.updatedAt === 'string' &&
    'project' in v &&
    !!v.project &&
    typeof v.project === 'object' &&
    'id' in v.project &&
    typeof v.project.id === 'string' &&
    'name' in v.project &&
    typeof v.project.name === 'string'
  );
}
import { createVariation, relatedVariations, variationRoot } from './domain/variations.mjs';
import { installLocalization, t, getLocale, originalText } from './i18n/i18n.mjs';
import {
  bindSheetGrip,
  installMobileLayout,
  sheetLevel,
  isCompactLayout,
} from './ui/mobile-layout.mjs';
import {
  installSlidingSegments,
  installDockLens,
  sheetAction,
  standardizeModal,
} from './ui/window-chrome.mjs';
import { installStudioControls } from './ui/studio-controls.mjs';
import {
  appearanceKey,
  normalizeAppearance,
  resolveAppearance,
  palettes,
  themeDrawing,
} from './ui/appearance.mjs';
import {
  planWallPlacement,
  snapDrawingEnd,
  junctionOptions,
  resizeJunction,
} from './domain/wall-drawing.mjs';
import { containsPoint, detectRooms } from './domain/interior.mjs';
import { clearWallSpan, snapMeasurement } from './domain/room-measurements.mjs';
import {
  moveWall,
  moveRect,
  moveOpening,
  wallConnections,
  movePoint,
} from './domain/precision.mjs';
import {
  snapWallPoint,
  wallPlacementError,
  wallFootprints,
  wallPolygon,
} from './domain/wall-junctions.mjs';
import { planGesture, previewEndpoints } from './ui/interactions.mjs';
import { normalizeQuality } from './rendering/realistic-assets.mjs';
import { planFurnitureSymbol } from './ui/furniture-symbol.mjs';
import { dimensionFieldMarkup, patchProperties, bindSliders, setScrub } from './ui/dimensions.mjs';
import { installPropertyPills } from './ui/property-pill.mjs';
import { previewData } from './ui/inspector-editor.mjs';
import { cancelDismiss, dismissWithMotion } from './ui/motion.mjs';
import * as M from './domain/model.mjs';
import { createDesign } from './design.mjs';
import { planLayerKeys, geometryMemo, frameScheduler } from './ui/plan-render.mjs';
const $ = required,
  $$ = (s: string) => [...document.querySelectorAll<HTMLElement>(s)],
  svg = $<SVGSVGElement>('#plan'),
  storageKey = 'custom-home.project.v1',
  catalogKey = 'custom-home.catalog.v1';
const icons: Record<string, string> = {
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4V7Z"/><circle cx="12" cy="13" r="4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  room: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M12 9v6M9 12h6"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="m8 21 3-7 3 2 3 5M5 11l5-3 3 4 5 1M10 8l1 6"/>',
  vertical: '<path d="M12 3v18M8 7l4-4 4 4m-8 10 4 4 4-4"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  box: '<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 10 9-5m-9 5-9-5m9 5v8"/>',
  select: '<path d="m5 3 14 9-7 1.5L9 20 5 3Z"/>',
  wall: '<path d="M4 20V4h16v16H4Zm0-8h16M12 4v8M9 12v8"/>',
  door: '<path d="M5 21h14M7 21V4h10v17M7 4l8 3v14"/><circle cx="12" cy="14" r=".7"/>',
  window: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>',
  column:
    '<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M3 3h4M3 3v4m14-4h4v4M3 17v4h4m10 0h4v-4"/>',
  label: '<path d="M3 6V3h18v3M12 3v18M8 21h8"/>',
  measure: '<path d="m3 16 13-13 5 5L8 21l-5-5Zm4-4 3 3m1-7 2 2m2-6 3 3"/>',
  move: '<path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4"/>',
  pan: '<path d="M9 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-3a1.5 1.5 0 0 1 3 0v5c0 5-3 8-7 8-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-2l2 2"/>',
  undo: '<path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',
  redo: '<path d="m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  'chevron-up': '<path d="m6 15 6-6 6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  shield: '<path d="M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  sliders:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/><circle cx="11" cy="18" r="2" fill="white"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  magnet: '<path d="M5 4v10a7 7 0 0 0 14 0V4h-5v10a2 2 0 0 1-4 0V4H5Zm0 5h5m4 0h5"/>',
  ruler: '<path d="m3 16 13-13 5 5L8 21l-5-5Zm4-4 3 3m1-7 2 2m2-6 3 3"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  save: '<path d="M4 3h13l4 4v14H3V3h1ZM7 3v6h10V3M7 21v-8h10v8"/>',
  minimize: '<path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/>',
  maximize: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',
  file: '<path d="M5 3h10l4 4v14H5V3Zm10 0v5h4M8 13h8m-8 4h6"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m3 16 6-6 4 4 3-3 5 5"/><circle cx="16" cy="8" r="2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  rotate: '<path d="M20 5v5h-5M20 10a8 8 0 1 0-1 8"/>',
};
const I = (name: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  (icons[name] || '') +
  '</svg>';
function applyIcons(root = document) {
  root
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((x) => (x.innerHTML = I(x.dataset.icon ?? '')));
}
applyIcons();
const TOOL: { id: Tool; title: string; key: string }[] = [
  {
    id: 'select',
    title: 'Select',
    key: 'V',
  },
  {
    id: 'wall',
    title: 'Wall',
    key: 'W',
  },
  {
    id: 'door',
    title: 'Door',
    key: 'D',
  },
  { id: 'window', title: 'Window', key: 'N' },
  { id: 'column', title: 'Column', key: 'C' },
  {
    id: 'label',
    title: 'Label',
    key: 'L',
  },
  {
    id: 'measure',
    title: 'Measure',
    key: 'M',
  },
  {
    id: 'pan',
    title: 'Pan',
    key: 'H',
  },
];
$('#tool-list').innerHTML = TOOL.map(
  (t) =>
    '<button class="tool" data-tool="' +
    t.id +
    '" aria-label="' +
    t.title +
    ' tool" title="' +
    t.title +
    ' (' +
    t.key +
    ')">' +
    I(t.id) +
    '<span>' +
    t.title +
    '</span></button>',
).join('');
const safe = (v: unknown) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (s) =>
      (
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }) as Record<
          string,
          string
        >
      )[s],
  );
let project: Project;
try {
  const stored = localStorage.getItem(storageKey);
  project = stored ? M.validateProject(JSON.parse(stored)) : M.furnishedSample();
} catch {
  project = M.furnishedSample();
}
let tool: Tool = 'select',
  selected: string | null = null,
  draft: Point | null = null,
  hover: Point | null = null,
  undoStack: HistoryEntry[] = [],
  redoStack: HistoryEntry[] = [],
  space = false,
  drag: Drag | null = null,
  toastTimer: ReturnType<typeof setTimeout> | undefined,
  defaultOpening = { door: 900, window: 1200 },
  defaultColumn = { width: 350, depth: 350 },
  wallDraw = { x: 0, y: 0, length: 3000, angle: 0 };
const camera: Camera2D = { x: 0, y: 0, s: 0.06 };
let lastFit: Camera2D | null = null;
const level = () => project.levels[project.activeLevel];
let viewMode: '2d' | '3d' = '2d',
  viewer: Viewer | null = null,
  viewerPromise: Promise<Viewer> | null = null,
  walking = false,
  immersive = false;

let lighting = 'day',
  sunHour = 15;
try {
  lighting = localStorage.getItem('home-planner.lighting.v1') === 'evening' ? 'evening' : 'day';
  const saved = localStorage.getItem('home-planner.hour.v1');
  sunHour = clampHour(saved === null ? NaN : Number(saved));
  if (isEvening(sunHour) !== (lighting === 'evening')) sunHour = lighting === 'evening' ? 20 : 15;
} catch {}
const updateMobileLayout = installMobileLayout({ getMode: () => viewMode });
const systemAppearance = matchMedia('(prefers-color-scheme: dark)');
const transparencyKey = 'home-planner.reduce-transparency.v1';
let reduceTransparency = false;
try {
  reduceTransparency = localStorage.getItem(transparencyKey) === 'true';
} catch {}
function applyTransparency() {
  document.documentElement.dataset.reduceTransparency = String(reduceTransparency);
  document.querySelectorAll<HTMLInputElement>('[data-reduce-transparency]').forEach((input) => {
    input.checked = reduceTransparency;
  });
}
document.querySelectorAll<HTMLInputElement>('[data-reduce-transparency]').forEach((input) => {
  input.addEventListener('change', () => {
    reduceTransparency = input.checked;
    try {
      localStorage.setItem(transparencyKey, String(reduceTransparency));
    } catch {}
    applyTransparency();
  });
});
applyTransparency();

let appearance: Appearance = 'system';
try {
  appearance = normalizeAppearance(localStorage.getItem(appearanceKey));
} catch {}
let resolvedAppearance = resolveAppearance(appearance, systemAppearance.matches);
function applyAppearance() {
  resolvedAppearance = resolveAppearance(appearance, systemAppearance.matches);
  document.documentElement.dataset.appearance = resolvedAppearance;
  $<HTMLMetaElement>('meta[name=theme-color]').content = palettes[resolvedAppearance].paper;
  $$('button[data-appearance]').forEach((b) => {
    b.classList.toggle('active', b.dataset.appearance === appearance);
    b.setAttribute('aria-pressed', String(b.dataset.appearance === appearance));
  });
  if (viewMode === '2d') renderCanvas();
  else viewer?.setAppearance(resolvedAppearance);
}
$$('button[data-appearance]').forEach(
  (b) =>
    (b.onclick = () => {
      appearance = normalizeAppearance(b.dataset.appearance);
      try {
        localStorage.setItem(appearanceKey, appearance);
      } catch {}
      applyAppearance();
    }),
);
systemAppearance.addEventListener('change', () => {
  if (appearance === 'system') applyAppearance();
});

const design = createDesign({
  level,
  unit: () => project.unit,
  mutate,
  viewer: () => viewer,
  toast,
  projectProperties: () => generalProperties('3d-'),
  updateProjectField,
  updateProjectToggle,
  grid: () => project.grid,
  snap: () => project.snap,
});
function viewStatus(message: string) {
  $('#three-status').textContent = message;
  $('#view3d').classList.toggle('needs-status', !/^Tap to select/.test(message));
}
function viewButtons() {
  [
    'three-cutaway',
    'three-top',
    'three-reset',
    'three-minus',
    'three-plus',
    'walk-start',
    'immersive-start',
    'graphics-quality',
  ].forEach((id) => ($<HTMLButtonElement>('#' + id).disabled = !viewer));
}
let enterTimer: ReturnType<typeof setTimeout> | undefined;
async function setView(mode: unknown) {
  if (mode !== '2d' && mode !== '3d') return;
  if (mode !== viewMode)
    for (const root of ['#properties', '#design-properties'])
      $(root).dispatchEvent(new Event('planner:finish-edit'));
  if (mode === '2d') {
    viewer?.stopWalk();
    setImmersive(false);
    closeViewOptions();
  }
  if (mode !== viewMode) {
    if (drag?.before) project = drag.before;
    drag = null;
    draft = null;
    hover = null;
    pointers.clear();
    pinch = null;
    svg.classList.remove('panning');
  }
  if (mode !== viewMode && initialized) {
    $('#app').classList.add('view-entering');
    clearTimeout(enterTimer);
    enterTimer = setTimeout(() => $('#app').classList.remove('view-entering'), 800);
  }
  viewMode = mode;
  try {
    localStorage.setItem('custom-home.view.v1', mode);
  } catch {}
  $('#app').classList.toggle('is-3d', mode === '3d');
  $('#view3d').hidden = mode !== '3d';
  updateMobileLayout();
  $('.object-panel').hidden = mode !== '3d';
  $$('[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === mode);
    b.setAttribute('aria-pressed', String(b.dataset.view === mode));
  });
  if (mode === '2d') {
    design.reset();
    viewer?.hide();
    renderAll();
    return;
  }
  panel2D(false);
  design.render();
  if (!viewer) {
    viewStatus('Preparing 3D renderer…');
    viewButtons();
    try {
      viewerPromise ??= import('./view3d.mjs').then((m) =>
        m.makeViewer($('#three-canvas'), {
          status: viewStatus,
          onPick: design.pick,
          onElevation: design.editElevation,
          onFurnitureMove: design.moveFurniture,
          onFurnitureTransform: design.transformFurniture,
          onFurniturePreview: design.previewFurniture,
          onHandleProperty: design.showProperty,
          onUnlock: design.unlockSelection,
          getUnit: () => project.unit,
          getMoveStep: () => M.moveStep(project.unit),
          getMagnets: () => project.snap,
          onWalkChange: walkChanged,
        }),
      );
      viewer = await viewerPromise;
      viewButtons();
    } catch (error) {
      viewerPromise = null;
      viewStatus('3D is unavailable on this device. Return to 2D to edit your plan.');
      console.error('3D viewer:', error);
      return;
    }
  }
  if (viewMode !== '3d') {
    viewer.hide();
    return;
  }
  viewer.setAppearance(resolvedAppearance);
  viewer.setLighting(lighting);
  renderSun();
  viewer.show();
  viewer.model(level());
  design.render();
}
$$('[data-view]').forEach((b) => (b.onclick = () => setView(b.dataset.view)));
$('#three-properties').onclick = design.showProperties;
$('#studio-select').onclick = () => design.clearSelection();
$('#studio-materials').onclick = () => {
  if (!$('#design-inspector').classList.contains('open')) design.showProperties();
  if (isCompactLayout()) $('#design-inspector').dataset.quickIntent = 'material';
  else if (!$('#design-tabs').hidden) $('[data-design-section="material"]').click();
};
$('#studio-more').onclick = () => $('#view-options').click();
$('#studio-precision').onclick = () => {
  closeViewOptions();
  $('#precision-toggle').click();
};
$('#three-cutaway').onclick = () => {
  const b = $('#three-cutaway'),
    enabled = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(enabled));
  b.classList.toggle('active', enabled);
  viewer?.setCutaway(enabled);
};
$('#three-reset').onclick = () => {
  closeViewOptions();
  viewer?.reset();
};
$('#three-top').onclick = () => {
  closeViewOptions();
  viewer?.reset(true);
};
$('#three-minus').onclick = () => viewer?.zoom(1.22);
$('#three-plus').onclick = () => viewer?.zoom(0.82);
function closeViewOptions() {
  const wasOpen = !$('#view-options-panel').hidden;
  $('#view-options-panel').hidden = true;
  $('#view-options').setAttribute('aria-expanded', 'false');
  $('#studio-more').setAttribute('aria-expanded', 'false');
  if (
    wasOpen &&
    viewMode === '3d' &&
    isCompactLayout() &&
    !$('#object-panel').classList.contains('catalog-open') &&
    $('#precision-panel').hidden &&
    $('#view3d').classList.contains('has-selection') &&
    !$('#design-inspector').classList.contains('open')
  )
    design.showProperties();
}
$('#view-options').onclick = () => {
  const open = $('#view-options-panel').hidden;
  if (!open) {
    closeViewOptions();
    return;
  }
  design.close();
  design.render();
  $('#view-options-panel').hidden = !open;
  $('#view-options').setAttribute('aria-expanded', String(open));
  $('#studio-more').setAttribute('aria-expanded', String(open));
};
$('#view-options-close').onclick = closeViewOptions;
const referenceGrid = $('#three-grid');
let showReferenceGrid = false;
try {
  showReferenceGrid = localStorage.getItem('home-planner.reference-grid.v1') === 'true';
} catch {}
referenceGrid.setAttribute('aria-pressed', String(showReferenceGrid));
referenceGrid.onclick = () => {
  showReferenceGrid = !showReferenceGrid;
  referenceGrid.setAttribute('aria-pressed', String(showReferenceGrid));
  try {
    localStorage.setItem('home-planner.reference-grid.v1', String(showReferenceGrid));
  } catch {}
  viewer?.setReferenceGrid(showReferenceGrid);
};
const graphics = $<HTMLSelectElement>('#graphics-quality');
try {
  graphics.value = normalizeQuality(localStorage.getItem('home-planner.graphics.v1'));
} catch {}
document.documentElement.dataset.glassPerformance = String(graphics.value === 'performance');
graphics.onchange = async () => {
  document.documentElement.dataset.glassPerformance = String(graphics.value === 'performance');
  if (!viewer) return;
  try {
    localStorage.setItem('home-planner.graphics.v1', normalizeQuality(graphics.value));
  } catch {}
  closeViewOptions();
  viewer.dispose();
  viewer = null;
  viewerPromise = null;
  await setView('3d');
};
function renderLighting() {
  viewer?.setLighting(lighting);
}
/** One clock drives everything: lamps come on when the sun is down. */
function setHour(value: number) {
  sunHour = clampHour(value);
  const next = isEvening(sunHour) ? 'evening' : 'day',
    changed = next !== lighting;
  lighting = next;
  try {
    localStorage.setItem('home-planner.lighting.v1', lighting);
    localStorage.setItem('home-planner.hour.v1', String(sunHour));
  } catch {}
  renderSun();
  if (changed) renderLighting();
}
function renderSun() {
  const sun = project.sun ?? DEFAULT_SUN;
  for (const id of ['#sun-time', '#walk-time']) fieldControl(id).value = String(sunHour);
  for (const o of $$('[data-sun-time]')) o.textContent = formatHour(sunHour);
  fieldControl('#sun-north').value = String(sun.north);
  $('#sun-north-value').textContent = sun.north + '°';
  $('.sun-compass i').style.transform = 'rotate(' + sun.north + 'deg)';
  fieldControl('#sun-hemisphere').value = sun.hemisphere === 'south' ? 'south' : 'north';
  viewer?.setSun(sunHour, sun);
}
for (const id of ['#sun-time', '#walk-time'])
  $(id).addEventListener('input', () => setHour(Number(fieldControl(id).value)));
// The compass turns while dragging; the plan changes once, on release.
$('#sun-north').addEventListener('input', () => {
  const north = Number(fieldControl('#sun-north').value);
  $('#sun-north-value').textContent = north + '°';
  $('.sun-compass i').style.transform = 'rotate(' + north + 'deg)';
});
for (const id of ['#sun-north', '#sun-hemisphere'])
  $(id).addEventListener('change', () => {
    const south = fieldControl('#sun-hemisphere').value === 'south',
      north = Number(fieldControl('#sun-north').value) % 360;
    mutate(() => (project.sun = { north, ...(south && { hemisphere: 'south' as const }) }));
    renderSun();
  });
async function saveImage() {
  const blob = await viewer?.capture().catch(() => null);
  if (!blob) {
    toast('The image could not be saved.');
    return;
  }
  const file = new File([blob], filename() + '.png', { type: 'image/png' });
  // Phones get the share sheet, which includes Photos; desktops a download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Image saved');
}
$$('[data-save-image]').forEach((b) => (b.onclick = () => void saveImage()));
renderLighting();
renderSun();
function walkChanged(value: boolean) {
  walking = value;
  $('#app').classList.toggle('walking', value);
  $('#walk-toolbar').hidden = !value;
  if (value) {
    $('#walk-room').innerHTML =
      '<option value="">Go to room</option>' +
      detectRooms(level())
        .map(
          (r, i) =>
            '<option value="' + safe(r.id) + '">' + safe(r.name || 'Room ' + (i + 1)) + '</option>',
        )
        .join('');
  } else fieldControl('#walk-room').value = '';
}
$('#walk-start').onclick = () => {
  closeViewOptions();
  design.reset();
  if (!viewer?.startWalk()) toast('Draw a room with clear walking space first.');
};
$('#walk-exit').onclick = () => viewer?.stopWalk();
$('#walk-room').onchange = (e) => {
  if (!(e.target instanceof HTMLSelectElement)) return;
  if (e.target.value && !viewer?.goWalkRoom(e.target.value))
    toast('No clear walking space in this room.');
  e.target.value = '';
};
for (const b of $$('[data-walk]')) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (isDirection(b.dataset.walk)) viewer?.walkInput(b.dataset.walk, true);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(
      name,
      () => isDirection(b.dataset.walk) && viewer?.walkInput(b.dataset.walk, false),
    );
  b.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (isDirection(b.dataset.walk)) viewer?.walkInput(b.dataset.walk, true);
    }
  });
  b.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter')
      if (isDirection(b.dataset.walk)) viewer?.walkInput(b.dataset.walk, false);
  });
}
function setImmersive(value: boolean) {
  immersive = !!value;
  $('#app').classList.toggle('immersive', immersive);
  $('#immersive-exit').hidden = !immersive;
  viewer?.setPresentation(immersive);
}
$('#immersive-start').onclick = () => {
  closeViewOptions();
  design.reset();
  setImmersive(true);
};
$('#immersive-exit').onclick = () => setImmersive(false);
document.addEventListener(
  'keydown',
  (e) => {
    if (walking) {
      if (!eventElement(e)?.matches('input,textarea,select') && viewer?.walkKeyboard(e, true))
        e.preventDefault();
      e.stopPropagation();
    } else if (immersive) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setImmersive(false);
      }
      e.stopPropagation();
    } else if (e.key === 'Escape' && !$('#view-options-panel').hidden) {
      closeViewOptions();
      e.stopPropagation();
    }
  },
  true,
);
document.addEventListener('pointerdown', (e) => {
  if (
    !$('#view-options-panel').hidden &&
    !eventElement(e)?.closest<HTMLElement>('#view-options-panel,#view-options,#studio-more')
  )
    closeViewOptions();
});
document.addEventListener(
  'keyup',
  (e) => {
    if (walking && viewer?.walkKeyboard(e, false)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
window.addEventListener('blur', () => viewer?.stopWalkingInput());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) viewer?.stopWalkingInput();
});
let initialized = false,
  oldSize = { w: 0, h: 0 };
const pointers = new Map<number, Point>();
let pinch: { d: number; mid: Point; cam: Camera2D } | null = null;
function size() {
  return { w: Math.max(1, svg.clientWidth), h: Math.max(1, svg.clientHeight) };
}
function catalog() {
  try {
    const value = JSON.parse(localStorage.getItem(catalogKey) || '[]');
    return Array.isArray(value) ? value.filter(isCatalogEntry) : [];
  } catch {
    return [];
  }
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(project));
    const existing = catalog().filter((entry) => entry.id !== project.id);
    localStorage.setItem(
      catalogKey,
      JSON.stringify([
        { id: project.id, updatedAt: new Date().toISOString(), project },
        ...existing,
      ]),
    );
    $('#save-status').innerHTML = '<i></i> Saved locally';
  } catch {
    $('#save-status').textContent = 'Not saved — export JSON';
  }
}
function snapshot() {
  return M.clone(project);
}
function remember(before: HistoryEntry) {
  undoStack.push(before);
  if (undoStack.length > 80) undoStack.shift();
  redoStack = [];
  save();
}
let sliderGesture: { before: Project; ui: ToolState } | null = null;
const toolState = () => M.clone({ defaultOpening, defaultColumn, wallDraw, draft });
function beginSlider() {
  if (!sliderGesture) sliderGesture = { before: snapshot(), ui: toolState() };
}
function endSlider() {
  if (!sliderGesture) return;
  const { before, ui } = sliderGesture;
  sliderGesture = null;
  if (
    JSON.stringify(before) !== JSON.stringify(project) ||
    JSON.stringify(ui) !== JSON.stringify(toolState())
  )
    remember({ project: before, ui });
}
function cancelSlider() {
  if (!sliderGesture) return;
  const { before, ui } = sliderGesture;
  sliderGesture = null;
  project = before;
  ({ defaultOpening, defaultColumn, wallDraw, draft } = ui);
}
function restoreHistory(entry: HistoryEntry) {
  if ('project' in entry) {
    project = entry.project;
    ({ defaultOpening, defaultColumn, wallDraw, draft } = entry.ui);
  } else {
    project = entry;
    draft = null;
  }
}
function historyNow(entry: HistoryEntry) {
  return 'project' in entry ? { project: snapshot(), ui: toolState() } : snapshot();
}
function mutate(fn: () => unknown) {
  const before = snapshot();
  try {
    fn();
  } catch (e) {
    project = before;
    if (!sliderGesture) toast(e instanceof Error ? e.message : 'Unable to edit');
    renderAll();
    return false;
  }
  if (!sliderGesture && JSON.stringify(before) !== JSON.stringify(project)) remember(before);
  renderAll();
  return true;
}
function preserveHistorySelection(previousProject: string) {
  if (previousProject !== project.id || (selected && !current())) {
    if (selected) panel2D(false);
    selected = null;
    if (previousProject !== project.id) design.reset();
  }
}
function undo() {
  planSliders.finish();
  designSliders.finish();
  if (!undoStack.length) return;
  const entry = undoStack.pop();
  if (!entry) return;
  const previousProject = project.id;
  redoStack.push(historyNow(entry));
  restoreHistory(entry);
  preserveHistorySelection(previousProject);
  save();
  renderAll();
}
function redo() {
  planSliders.finish();
  designSliders.finish();
  if (!redoStack.length) return;
  const entry = redoStack.pop();
  if (!entry) return;
  const previousProject = project.id;
  undoStack.push(historyNow(entry));
  restoreHistory(entry);
  preserveHistorySelection(previousProject);
  save();
  renderAll();
}
function toast(msg: string, withUndo = false) {
  const t = $('#toast');
  t.textContent = msg;
  if (withUndo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Undo';
    button.onclick = () => {
      t.classList.remove('show');
      undo();
    };
    t.append(button);
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), withUndo ? 5000 : 2600);
}
function fit() {
  const b = M.bounds(level()),
    { w, h } = size(),
    box = svg.getBoundingClientRect(),
    safe = canvasControlBounds(svg),
    aw = safe.right - safe.left,
    ah = safe.bottom - safe.top,
    padX = w < 550 ? 36 : 42,
    padY = h < 450 ? 32 : 42;
  const sx = Math.max(80, aw - 2 * padX) / b.width,
    sy = Math.max(80, ah - 2 * padY) / b.height;
  camera.s = M.clamp(Math.min(sx, sy), 0.006, 0.6);
  camera.x = b.x + b.width / 2 - ((safe.left + safe.right) / 2 - box.left) / camera.s;
  camera.y = b.y + b.height / 2 - ((safe.top + safe.bottom) / 2 - box.top) / camera.s;
  lastFit = { ...camera };
  renderCanvas();
}
function zoom(f: number, cx?: number, cy?: number, defer = false) {
  const { w, h } = size();
  cx = cx ?? w / 2;
  cy = cy ?? h / 2;
  const ns = M.clamp(camera.s * f, 0.004, 1.4);
  camera.x += cx / camera.s - cx / ns;
  camera.y += cy / camera.s - cy / ns;
  camera.s = ns;
  if (defer) canvasFrames.schedule();
  else renderCanvas();
}
function world(e: MouseEvent) {
  const r = svg.getBoundingClientRect();
  return {
    x: camera.x + (e.clientX - r.left) / camera.s,
    y: camera.y + (e.clientY - r.top) / camera.s,
  };
}
function screen(e: MouseEvent) {
  const r = svg.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function snap(p: Point, origin: Point | null = null, shift = false, skip: string | null = null) {
  let q = { ...p };
  if (tool === 'wall' && origin)
    return snapDrawingEnd(level().walls, p, origin, {
      grid: project.grid,
      tolerance: Math.min(120, 15 / camera.s),
      magnet: project.snap,
      shift,
    });

  if (tool === 'measure') {
    if (!project.snap) return q;
    const l = level(),
      rooms = cachedRooms(l),
      inside = rooms.flatMap((r) => r.segments),
      covered = new Set(inside.map((s) => s.wallId));
    const outside = l.walls
      .filter((w) => !covered.has(w.id))
      .flatMap((w) => {
        const poly = wallPolygon(w);
        return poly.map((a, i) => ({ a, b: poly[(i + 1) % poly.length] }));
      });
    q = M.snapPoint(p, project.grid);
    const hit = snapMeasurement(p, [...inside, ...outside], 15 / camera.s, q);
    if (hit) return hit;
    if (origin && shift) {
      const d = M.distance(origin, q),
        a = (Math.round(Math.atan2(q.y - origin.y, q.x - origin.x) / (Math.PI / 4)) * Math.PI) / 4;
      return { x: origin.x + Math.cos(a) * d, y: origin.y + Math.sin(a) * d };
    }
    return q;
  }
  if (project.snap) {
    q = M.snapPoint(q, project.grid);
    let near = null,
      best = 15 / camera.s;
    for (const w of level().walls) {
      if (w.id === skip) continue;
      for (const v of [w.a, w.b]) {
        const d = M.distance(v, p);
        if (d < best) {
          best = d;
          near = v;
        }
      }
    }
    if (near) q = { ...near };
  }
  if (project.snap && (tool === 'wall' || skip)) {
    const joint = snapWallPoint(
      level().walls,
      p,
      15 / camera.s,
      skip ?? undefined,
      M.snapPoint(p, project.grid),
    );
    if (joint) return joint;
  }
  if (origin) {
    const d = M.distance(origin, q);
    if (d && shift) {
      const a =
        (Math.round(Math.atan2(q.y - origin.y, q.x - origin.x) / (Math.PI / 4)) * Math.PI) / 4;
      q = { x: origin.x + Math.cos(a) * d, y: origin.y + Math.sin(a) * d };
    }
  }
  return q;
}
function nearestWall(p: Point) {
  let best = null;
  for (const w of level().walls) {
    const hit = M.projectPoint(w, p);
    if (
      hit.distance < Math.max(w.thickness / 2 + 12 / camera.s, 18 / camera.s) &&
      (!best || hit.distance < best.distance)
    )
      best = { ...hit, w };
  }
  return best;
}
function setSheet2D(value: SheetLevel) {
  const panel = $('#inspector');
  value = sheetLevel(value);
  panel.dataset.sheet = value;
  panel.classList.toggle('expanded', value === 'expanded');
  panel.classList.toggle('collapsed', value === 'collapsed');
  sheetAction($('#inspector-expand'), value === 'expanded');
}
function panel2D(open: boolean) {
  const panel = $('#inspector');
  cancelDismiss(panel);
  if (!open || !panel.classList.contains('open')) setSheet2D('compact');
  panel.classList.toggle('open', open);
  $('#inspector-toggle').setAttribute('aria-expanded', String(open));
}
function placed(id: string) {
  tool = 'select';
  selected = id;
  draft = null;
  hover = null;
  svg.dataset.tool = tool;
  panel2D(isCompactLayout());
  $('.tools-panel').classList.remove('more-open');
  $('#more-tools').setAttribute('aria-expanded', 'false');
}
function wallPlan(a: Point, b: Point, requested: number | null = null, id = '__preview__') {
  return planWallPlacement(level(), {
    a,
    b,
    requested,
    id,
    thickness: project.defaultWallThickness,
    height: project.defaultHeight,
    tolerance: project.snap ? Math.min(120, 15 / camera.s) : 0.001,
  });
}
function addWall(a: Point, b: Point, requested: number | null = null) {
  const result = wallPlan(a, b, requested, M.uid());
  if (!result.wall || !result.walls || !result.openings) {
    toast(result.error ?? 'Unable to place wall');
    return;
  }
  const { wall: w, walls, openings } = result;
  mutate(() => {
    level().walls = walls;
    level().openings = openings;
    placed(w.id);
  });
}
function addOpening(p: Point) {
  if (!isOpeningTool(tool)) return;
  const hit = nearestWall(p);
  if (!hit) {
    toast('Tap directly on a wall to add an opening.');
    return;
  }
  const offset = project.snap ? Math.round(hit.t / project.grid) * project.grid : hit.t;
  const o = M.createOpening(hit.w, tool, offset, defaultOpening[tool]);
  if (!M.canPlaceOpening(level(), o)) {
    toast('Opening must fit without overlapping another opening or a wall junction.');
    return;
  }
  mutate(() => {
    level().openings.push(o);
    placed(o.id);
  });
  if (isCompactLayout()) toast('Opening added. Adjust its exact size in the inspector.');
}
function setTool(t: unknown) {
  if (!isTool(t)) return;
  $('#properties').dispatchEvent(new Event('planner:finish-edit'));
  $('.tools-panel').classList.remove('more-open');
  $('#more-tools').setAttribute(
    'aria-expanded',
    String($('.tools-panel').classList.contains('more-open')),
  );
  if (drag?.before) project = drag.before;
  tool = t;
  selected = null;
  draft = null;
  hover = null;
  drag = null;
  panel2D(false);
  svg.dataset.tool = tool;
  renderAll();
}
function select(id: string | null) {
  if (selected !== id) planSliders.finish();
  if (selected !== id || !id || !$('#inspector').classList.contains('open')) panel2D(!!id);
  selected = id;
  renderAll();
}
function current() {
  const obj = selected ? M.findElement(level(), selected) : null;
  return obj;
}
function renderAll() {
  if (selected && !current()) selected = null;
  renderSun();
  $('#project-name').textContent = project.name;
  $<HTMLButtonElement>('#undo').disabled = !undoStack.length;
  $<HTMLButtonElement>('#redo').disabled = !redoStack.length;
  $$('[data-unit]').forEach((b) => {
    b.classList.toggle('active', b.dataset.unit === project.unit);
    b.setAttribute('aria-pressed', String(b.dataset.unit === project.unit));
  });
  $$('.tool[data-tool]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === tool);
    b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  });
  $('#inspector-toggle').classList.toggle('active', !!selected);
  if (viewMode === '3d') {
    viewer?.model(level(), { preserveCamera: true });
    design.render();
  } else {
    renderCanvas();
    renderInspector();
  }
}

function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  width: number,
  more = '',
) {
  return (
    '<line x1="' +
    x1 +
    '" y1="' +
    y1 +
    '" x2="' +
    x2 +
    '" y2="' +
    y2 +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    width +
    '" ' +
    more +
    '/>'
  );
}
function text(x: number, y: number, value: unknown, sz: number, color = '#47606f', more = '') {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    sz +
    '" fill="' +
    color +
    '" font-family="Inter, Arial, sans-serif" text-anchor="middle" dominant-baseline="central" ' +
    more +
    '>' +
    safe(value) +
    '</text>'
  );
}
function dimension(a: Point, b: Point, offset: number, colour: string, sz: number) {
  const len = M.distance(a, b);
  if (len < 2) return '';
  const ang = Math.atan2(b.y - a.y, b.x - a.x),
    nx = -Math.sin(ang),
    ny = Math.cos(ang),
    p = { x: a.x + nx * offset, y: a.y + ny * offset },
    q = { x: b.x + nx * offset, y: b.y + ny * offset },
    mx = (p.x + q.x) / 2,
    my = (p.y + q.y) / 2,
    stroke = 1 / camera.s,
    tick = 5 / camera.s,
    rot = (ang * 180) / Math.PI;
  const label = M.formatDistance(len, project.unit),
    displayAngle = rot > 90 ? rot - 180 : rot < -90 ? rot + 180 : rot;
  return (
    '<g pointer-events="none">' +
    line(a.x, a.y, p.x + nx * tick, p.y + ny * tick, colour, stroke) +
    line(b.x, b.y, q.x + nx * tick, q.y + ny * tick, colour, stroke) +
    line(p.x, p.y, q.x, q.y, colour, stroke) +
    line(
      p.x - nx * tick - Math.cos(ang) * tick,
      p.y - ny * tick - Math.sin(ang) * tick,
      p.x + nx * tick + Math.cos(ang) * tick,
      p.y + ny * tick + Math.sin(ang) * tick,
      colour,
      stroke,
    ) +
    line(
      q.x - nx * tick - Math.cos(ang) * tick,
      q.y - ny * tick - Math.sin(ang) * tick,
      q.x + nx * tick + Math.cos(ang) * tick,
      q.y + ny * tick + Math.sin(ang) * tick,
      colour,
      stroke,
    ) +
    text(
      mx,
      my,
      label,
      sz,
      colour,
      'transform="rotate(' +
        displayAngle +
        ' ' +
        mx +
        ' ' +
        my +
        ')" paint-order="stroke" stroke="#f8fafb" stroke-width="' +
        4 / camera.s +
        '" font-weight="600"',
    ) +
    '</g>'
  );
}
function openingMarkup(o: Opening, w: Wall, sel = false, ghost = false) {
  const ang = (M.angle(w) * 180) / Math.PI,
    p = M.at(w, o.offset),
    half = o.width / 2,
    t = w.thickness / 2,
    st = Math.max(14, 1.3 / camera.s),
    color = sel ? '#008d82' : o.kind === 'window' ? '#438b94' : '#35505b',
    bg = ghost ? '#d8fbf2' : '#f8fafb',
    common = 'stroke="' + color + '" stroke-width="' + st + '" fill="none"';
  let s =
    '<g data-id="' +
    safe(o.id) +
    '"' +
    (sel ? ' data-selected="true"' : '') +
    ' transform="translate(' +
    p.x +
    ' ' +
    p.y +
    ') rotate(' +
    ang +
    ')" ' +
    (ghost ? 'opacity=".72" pointer-events="none"' : '') +
    '><rect x="' +
    -half +
    '" y="' +
    (-t - 3) +
    '" width="' +
    o.width +
    '" height="' +
    (t * 2 + 6) +
    '" fill="' +
    bg +
    '"/>';
  if (o.kind === 'window') {
    s +=
      '<rect x="' +
      -half +
      '" y="' +
      -t +
      '" width="' +
      o.width +
      '" height="' +
      t * 2 +
      '" fill="#d9eff1" ' +
      common +
      '/>' +
      line(-half, 0, half, 0, color, st) +
      line(-half, -t * 0.58, half, -t * 0.58, color, st * 0.7) +
      line(-half, t * 0.58, half, t * 0.58, color, st * 0.7);
  } else {
    const h = o.hinge === 'end' ? half : -half,
      other = -h,
      dy = (o.swing ?? 1) * o.width,
      swp = (o.hinge === 'end') === (o.swing === 1) ? 0 : 1;
    s +=
      line(-half, -t, -half, t, color, st * 1.35) +
      line(half, -t, half, t, color, st * 1.35) +
      line(h, 0, h, dy, color, st * 1.6) +
      '<path d="M ' +
      other +
      ' 0 A ' +
      o.width +
      ' ' +
      o.width +
      ' 0 0 ' +
      swp +
      ' ' +
      h +
      ' ' +
      dy +
      '" ' +
      common +
      ' opacity=".65"/>';
  }
  if (sel)
    s +=
      '<rect x="' +
      (-half - 15) +
      '" y="' +
      (-t - 15) +
      '" width="' +
      (o.width + 30) +
      '" height="' +
      (2 * t + 30) +
      '" fill="none" stroke="#00a698" stroke-width="' +
      2 / camera.s +
      '" stroke-dasharray="' +
      5 / camera.s +
      ' ' +
      3 / camera.s +
      '"/>';
  s +=
    '<rect x="' +
    -half +
    '" y="' +
    -Math.max(t, 10 / camera.s) +
    '" width="' +
    o.width +
    '" height="' +
    Math.max(t, 10 / camera.s) * 2 +
    '" fill="transparent"/></g>';
  return s;
}
const cachedRooms = geometryMemo(detectRooms, (l) => JSON.stringify([l.walls, l.labels]));
const cachedFootprints = geometryMemo(wallFootprints, (walls) => JSON.stringify(walls));
function planMarkup({
  exporting = false,
  part = 'all',
  previewResult,
}: { exporting?: boolean; part?: PlanPart | 'all'; previewResult?: WallPlacement | null } = {}) {
  const l = level(),
    sz = M.clamp(11 / camera.s, 100, 310);
  let s = '';
  const has = (name: PlanPart) => part === 'all' || part === name;
  if (has('architecture')) {
    const footprints = cachedFootprints(l.walls);
    for (const room of cachedRooms(l)) {
      s +=
        '<polygon data-room-paper="" pointer-events="none" fill="#fdfcf9" points="' +
        room.points.map((p) => p.x + ',' + p.y).join(' ') +
        '"/>';
    }
    for (const w of l.walls) {
      const sel = !exporting && selected === w.id,
        col = sel ? '#087f77' : '#40545d',
        pieces = footprints.get(w.id) || [];
      s +=
        '<g data-id="' +
        safe(w.id) +
        '"' +
        (sel ? ' data-selected="true"' : '') +
        '>' +
        pieces
          .map(
            (poly) =>
              '<polygon points="' +
              poly.map((p) => p.x + ',' + p.y).join(' ') +
              '" fill="' +
              col +
              '"' +
              (sel
                ? ' stroke="#32c6b3" stroke-width="' + 2 / camera.s + '" stroke-linejoin="round"'
                : '') +
              '/>',
          )
          .join('') +
        line(
          w.a.x,
          w.a.y,
          w.b.x,
          w.b.y,
          'transparent',
          Math.max(1, Math.min(w.thickness, 20 / camera.s)),
          'stroke-linecap="butt"',
        ) +
        '</g>';
    }
    for (const o of l.openings) {
      const w = l.walls.find((x) => x.id === o.wallId);
      if (w && o.kind === 'cutout') {
        const a = M.at(w, o.offset - o.width / 2),
          b = M.at(w, o.offset + o.width / 2);
        s +=
          '<g data-id="' +
          safe(o.id) +
          '"' +
          (!exporting && selected === o.id ? ' data-selected="true"' : '') +
          '>' +
          line(
            a.x,
            a.y,
            b.x,
            b.y,
            !exporting && selected === o.id ? 'var(--accent)' : 'transparent',
            Math.max(w.thickness, 16 / camera.s),
          ) +
          line(
            a.x,
            a.y,
            b.x,
            b.y,
            '#f8fafb',
            w.thickness * 0.76,
            'stroke-dasharray="' +
              Math.max(30, 5 / camera.s) +
              ' ' +
              Math.max(20, 3 / camera.s) +
              '"',
          ) +
          line(
            a.x,
            a.y,
            b.x,
            b.y,
            '#008d82',
            Math.max(12, 1 / camera.s),
            'stroke-dasharray="' +
              Math.max(30, 5 / camera.s) +
              ' ' +
              Math.max(20, 3 / camera.s) +
              '"',
          ) +
          '</g>';
      } else if (w) s += openingMarkup(o, w, !exporting && selected === o.id);
    }
    for (const c of l.columns) {
      const sel = !exporting && selected === c.id;
      s +=
        '<g data-id="' +
        safe(c.id) +
        '"' +
        (sel ? ' data-selected="true"' : '') +
        ' transform="translate(' +
        c.x +
        ' ' +
        c.y +
        ') rotate(' +
        c.rotation +
        ')"><rect x="' +
        -c.width / 2 +
        '" y="' +
        -c.depth / 2 +
        '" width="' +
        c.width +
        '" height="' +
        c.depth +
        '" fill="' +
        (sel ? '#219e91' : '#283e48') +
        '" stroke="' +
        (sel ? '#00c7ac' : '#172f3a') +
        '" stroke-width="' +
        Math.max(12, (sel ? 3 : 1) / camera.s) +
        '"/>' +
        line(
          -c.width / 2,
          -c.depth / 2,
          c.width / 2,
          c.depth / 2,
          '#bbd7da',
          Math.max(9, 0.7 / camera.s),
        ) +
        line(
          c.width / 2,
          -c.depth / 2,
          -c.width / 2,
          c.depth / 2,
          '#bbd7da',
          Math.max(9, 0.7 / camera.s),
        ) +
        '</g>';
    }
  }
  if (has('furniture'))
    for (const f of stackingOrder(l.furniture || []))
      s += planFurnitureSymbol(
        f,
        exporting ? 'light' : resolvedAppearance,
        exporting ? Math.max(9, 1 / camera.s) : 'var(--furniture-stroke)',
        t(f.name),
        safe,
        !exporting && selected === f.id,
      );
  if (has('dimensions'))
    for (const d of l.dimensions) {
      s +=
        '<g data-id="' +
        safe(d.id) +
        '"' +
        (!exporting && selected === d.id ? ' data-selected="true"' : '') +
        '>' +
        (!exporting && selected === d.id
          ? line(
              d.a.x,
              d.a.y,
              d.b.x,
              d.b.y,
              '#32c6b3',
              5 / camera.s,
              'stroke-linecap="round" opacity=".55" pointer-events="none"',
            )
          : '') +
        dimension(d.a, d.b, 0, !exporting && selected === d.id ? '#087f77' : '#607e89', sz) +
        line(d.a.x, d.a.y, d.b.x, d.b.y, 'transparent', Math.max(150, 16 / camera.s)) +
        '</g>';
    }
  if (has('dimensions') && project.showDimensions) {
    const rooms = cachedRooms(l),
      covered = new Set();
    for (const room of rooms) {
      for (const seg of room.segments) {
        covered.add(seg.wallId);
        const width = M.formatDistance(seg.length, project.unit).length * sz * camera.s * 0.48 + 10;
        if (
          seg.length < 50 ||
          seg.length * camera.s < (exporting || selected === seg.wallId ? 38 : Math.max(38, width))
        )
          continue;
        s +=
          '<g data-room-dimension="' +
          safe(room.id) +
          '">' +
          dimension(
            seg.a,
            seg.b,
            Math.min(180, 12 / camera.s),
            selected === seg.wallId && !exporting ? '#087f77' : '#607e89',
            sz * 0.84,
          ) +
          '</g>';
      }
    }
    // Overall envelope dimensions are useful at a glance and never alter the plan.
    if (l.walls.length && rooms.length) {
      const b = M.bounds(l, { includeFurniture: false });
      const offset = Math.max(220, 22 / camera.s);
      s +=
        '<g data-envelope-dimensions="">' +
        dimension({ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y }, -offset, '#607e89', sz) +
        dimension({ x: b.x, y: b.y }, { x: b.x, y: b.y + b.height }, offset, '#607e89', sz) +
        '</g>';
    }
    // Walls not enclosing a room still show the clear span between joined faces.
    for (const w of l.walls) {
      if (covered.has(w.id)) continue;
      const span = clearWallSpan(w, l.walls);
      const width = M.formatDistance(span.length, project.unit).length * sz * camera.s * 0.5 + 10;
      if (
        span.length < 50 ||
        span.length * camera.s < (exporting || selected === w.id ? 38 : Math.max(38, width))
      )
        continue;
      const center = M.bounds(l, { includeFurniture: false }),
        a = M.angle(w),
        mid = M.at(w, M.length(w) / 2),
        nx = -Math.sin(a),
        ny = Math.cos(a),
        bc = { x: center.x + center.width / 2, y: center.y + center.height / 2 },
        dot = (bc.x - mid.x) * nx + (bc.y - mid.y) * ny;
      const off = (dot > 0 ? -1 : 1) * (w.thickness / 2 + Math.max(180, 18 / camera.s));
      s += dimension(
        span.a,
        span.b,
        off,
        selected === w.id && !exporting ? '#087f77' : '#80929d',
        sz * 0.88,
      );
    }
  }

  if (has('labels'))
    for (const a of l.labels) {
      const sel = !exporting && selected === a.id;
      s +=
        '<g data-id="' +
        safe(a.id) +
        '"' +
        (sel ? ' data-selected="true"' : '') +
        ' style="cursor:' +
        (sel ? 'move' : 'pointer') +
        '">' +
        (sel
          ? '<rect x="' +
            (a.x - Math.max(sz, a.name.length * sz * 0.32)) +
            '" y="' +
            (a.y - sz * 0.85) +
            '" width="' +
            2 * Math.max(sz, a.name.length * sz * 0.32) +
            '" height="' +
            sz * 1.7 +
            '" rx="' +
            5 / camera.s +
            '" fill="#d5f7f1" stroke="#079a8a" stroke-width="' +
            2 / camera.s +
            '" pointer-events="none"/>'
          : '') +
        (() => {
          const room = cachedRooms(l).find((r) => containsPoint(r.points, a));
          const label = t(a.name);
          const width = room
            ? Math.max(...room.points.map((p) => p.x)) - Math.min(...room.points.map((p) => p.x))
            : Infinity;
          // Keep clear of the dimensions that run along the walls.
          const usable = project.showDimensions ? width - 2 * (12 / camera.s + sz * 0.5) : width;
          const limit = Math.max(6, Math.floor(usable / (sz * 0.63)));
          const lines: string[] = [];
          for (const word of label.split(/\s+/)) {
            const previous = lines.at(-1);
            if (previous && previous.length + word.length + 1 <= limit)
              lines[lines.length - 1] = previous + ' ' + word;
            else lines.push(word);
          }
          if (room) lines.push(M.formatArea(room.area, project.unit));
          return lines
            .map((value, i) =>
              text(
                a.x,
                a.y + (i - (lines.length - 1) / 2) * sz * 1.12,
                value,
                i === lines.length - 1 && room ? sz * 0.88 : sz * 1.05,
                sel ? '#087f77' : '#56717d',
                'font-weight="700" paint-order="stroke" stroke="#fdfcf9" stroke-width="' +
                  2.2 / camera.s +
                  '"',
              ),
            )
            .join('');
        })() +
        '</g>';
    }
  if (has('preview') && !exporting) {
    const w = current();
    if (w?.kind === 'wall' || w?.kind === 'dimension') {
      for (const k of ['a', 'b'] as const) {
        const p = w[k];
        const hit = Math.min(20, Math.max(10, (M.distance(w.a, w.b) * camera.s) / 3));
        s +=
          '<g data-id="' +
          safe(w.id) +
          '" data-handle="' +
          k +
          '" class="plan-endpoint" style="cursor:move">' +
          '<circle cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r="' +
          hit / camera.s +
          '" fill="transparent"/>' +
          '<circle cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r="' +
          8 / camera.s +
          '" fill="var(--glass-solid)" stroke="var(--accent)" stroke-width="' +
          2 / camera.s +
          '"/></g>';
      }
    }
    if (w?.kind === 'column' || (w?.kind === 'furniture' && !w.locked)) {
      const a = (w.rotation * Math.PI) / 180;
      const distance = w.depth / 2 + 25 / camera.s;
      const px = w.x + Math.sin(a) * distance,
        py = w.y - Math.cos(a) * distance;
      s +=
        line(
          w.x + (Math.sin(a) * w.depth) / 2,
          w.y - (Math.cos(a) * w.depth) / 2,
          px,
          py,
          'var(--accent)',
          1.5 / camera.s,
          'pointer-events="none"',
        ) +
        '<g data-id="' +
        safe(w.id) +
        '" data-handle="rotate" class="plan-rotate" style="cursor:grab" transform="translate(' +
        px +
        ' ' +
        py +
        ') scale(' +
        1 / camera.s +
        ')">' +
        '<circle r="20" fill="transparent"/><circle r="12" fill="var(--glass-solid)" stroke="var(--accent)" stroke-width="1.5"/>' +
        '<path d="M5 -4A7 7 0 1 0 6 3M5 -8V-3H0" fill="none" stroke="var(--accent)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>';
    }
    const preview = drag?.mode === 'draw' && drag.moved ? drag.preview : null;
    const previewA = preview?.a ?? draft,
      previewB = preview?.b ?? hover;
    if (previewA && previewB && M.distance(previewA, previewB) > 2) {
      const result = tool === 'wall' ? (previewResult ?? wallPlan(previewA, previewB)) : null,
        conflict = result?.error;
      const a = result?.wall?.a ?? previewA,
        b = result?.wall?.b ?? previewB;
      s +=
        '<g data-draw-preview="true" pointer-events="none">' +
        line(
          a.x,
          a.y,
          b.x,
          b.y,
          conflict ? '#bf4036' : '#079a8a',
          tool === 'wall' ? project.defaultWallThickness : 2 / camera.s,
          'stroke-linecap="butt" opacity=".65" stroke-dasharray="' +
            (tool === 'wall' ? 'none' : 7 / camera.s + ' ' + 4 / camera.s) +
            '"',
        );
      if (result?.wall)
        for (const next of result.walls) {
          const old = l.walls.find((w) => w.id === next.id);
          if (!old) continue;
          for (const k of ['a', 'b'] as const)
            if (M.distance(old[k], next[k]) > 0.001)
              s += line(
                old[k].x,
                old[k].y,
                next[k].x,
                next[k].y,
                '#079a8a',
                next.thickness,
                'stroke-linecap="butt" opacity=".65"',
              );
        }
      const d = result?.span ?? { a, b };
      if (!('length' in d) || d.length > 0)
        s += dimension(d.a, d.b, -Math.max(170, 15 / camera.s), '#087f77', sz);
      s += '</g>';
    }
    if (previewA) {
      s +=
        '<circle cx="' +
        previewA.x +
        '" cy="' +
        previewA.y +
        '" r="' +
        5 / camera.s +
        '" fill="#087f77" stroke="#fff" stroke-width="' +
        1.4 / camera.s +
        '" pointer-events="none"/>';
    }
    if (hover && isOpeningTool(tool)) {
      const hit = nearestWall(hover);
      if (hit) {
        const o = M.createOpening(hit.w, tool, hit.t, defaultOpening[tool]);
        if (M.canPlaceOpening(l, o)) s += openingMarkup(o, hit.w, false, true);
      }
    }
    if (hover && tool === 'column') {
      const d = defaultColumn;
      s +=
        '<rect x="' +
        (hover.x - d.width / 2) +
        '" y="' +
        (hover.y - d.depth / 2) +
        '" width="' +
        d.width +
        '" height="' +
        d.depth +
        '" rx="10" fill="#087f7740" stroke="#087f77" stroke-width="' +
        2 / camera.s +
        '" pointer-events="none"/>';
    }
  }
  return s;
}
const planParts: PlanPart[] = ['architecture', 'furniture', 'dimensions', 'labels', 'preview'];
let layerKeys: Partial<Record<PlanPart, string>> = {},
  gridKey = '',
  lastLiveKey = '',
  lastLiveResult: WallPlacement | null = null;
function ensurePlanLayers() {
  if (svg.querySelector('[data-plan-layer="preview"]')) return;
  svg.innerHTML =
    '<g data-plan-layer="grid"></g>' +
    planParts.map((p) => '<g data-plan-layer="' + p + '"></g>').join('');
  layerKeys = {};
  gridKey = '';
  lastLiveKey = '';
  lastLiveResult = null;
}
const setText = (el: Element, value: string) => {
  if (originalText(el) !== value) el.textContent = value;
};
function paintCanvas() {
  if (viewMode === '3d') return;
  ensurePlanLayers();
  const { w, h } = size(),
    vw = w / camera.s,
    vh = h / camera.s,
    l = level();
  svg.setAttribute('viewBox', [camera.x, camera.y, vw, vh].join(' '));
  const sx = 1 / camera.s;
  let gridStep = project.grid;
  while (gridStep * camera.s < 8) gridStep *= 2;
  const big = gridStep * 4;
  const nextGrid = JSON.stringify([gridStep, camera.s, project.showGrid, resolvedAppearance]);
  const gridLayer = svg.querySelector<SVGGElement>('[data-plan-layer="grid"]')!;
  if (nextGrid !== gridKey) {
    // The background is the SVG's CSS paper color. The repeating grid needs
    // only one viewport-sized rectangle, not regenerated plan geometry.
    gridLayer.innerHTML = project.showGrid
      ? themeDrawing(
          '<defs><pattern id="grid-minor" width="' +
            gridStep +
            '" height="' +
            gridStep +
            '" patternUnits="userSpaceOnUse"><path d="M ' +
            gridStep +
            ' 0 H 0 V ' +
            gridStep +
            '" fill="none" stroke="#e5ebee" stroke-width="' +
            sx * 0.65 +
            '"/></pattern><pattern id="grid-major" width="' +
            big +
            '" height="' +
            big +
            '" patternUnits="userSpaceOnUse"><rect width="' +
            big +
            '" height="' +
            big +
            '" fill="url(#grid-minor)"/><path d="M ' +
            big +
            ' 0 H 0 V ' +
            big +
            '" fill="none" stroke="#d3dfe4" stroke-width="' +
            sx +
            '"/></pattern></defs><rect data-grid-viewport="" fill="url(#grid-major)"/>',
          resolvedAppearance,
        )
      : '';
    gridKey = nextGrid;
  }
  const furnitureLayer = svg.querySelector<SVGGElement>('[data-plan-layer="furniture"]')!;
  // Screen-scaled furniture strokes/text change through inherited variables,
  // avoiding the replacement of 80+ footprint nodes during pinch or wheel zoom.
  const fStyle = furnitureLayer.style,
    cap = M.clamp(11 / camera.s, 100, 310) * 0.8;
  const fVars = {
    '--furniture-stroke': Math.max(9, sx) + 'px',
    '--furniture-dash': 5 * sx + 'px ' + 3 * sx + 'px',
    '--furniture-font-cap': cap + 'px',
    '--furniture-label-stroke': 2 * sx + 'px',
  };
  for (const [k, v] of Object.entries(fVars))
    if (fStyle.getPropertyValue(k) !== v) fStyle.setProperty(k, v);
  const rect = gridLayer.querySelector('[data-grid-viewport]');
  if (rect)
    for (const [k, v] of Object.entries({ x: camera.x, y: camera.y, width: vw, height: vh }))
      rect.setAttribute(k, String(v));
  const live = drag?.mode === 'draw' && drag.moved ? drag.preview : null;
  const keys = planLayerKeys(l, {
    scale: camera.s,
    appearance: resolvedAppearance,
    selected,
    unit: project.unit,
    showDimensions: project.showDimensions,
    tool,
    draft,
    hover,
    preview: live,
    wallThickness: project.defaultWallThickness,
    wallHeight: project.defaultHeight,
    grid: project.grid,
    snap: project.snap,
    openingWidth: isOpeningTool(tool) ? defaultOpening[tool] : undefined,
    column: defaultColumn,
  });
  const liveKey = tool === 'wall' && live ? keys.preview : '';
  if (liveKey !== lastLiveKey) {
    lastLiveKey = liveKey;
    lastLiveResult = liveKey && live ? wallPlan(live.a, live.b) : null;
  }
  for (const part of planParts)
    if (layerKeys[part] !== keys[part]) {
      svg.querySelector('[data-plan-layer="' + part + '"]')!.innerHTML = themeDrawing(
        planMarkup({ part, previewResult: lastLiveResult }),
        resolvedAppearance,
      );
      layerKeys[part] = keys[part];
    }
  const n = l.walls.length + l.openings.length + l.columns.length;
  $('#blank-start').hidden = !isBlank() || tool !== 'select';
  setText($('#element-count'), n + (n === 1 ? ' element' : ' elements'));
  const scaleLength = project.unit === 'metric' ? 1000 : 3 * M.MM_PER_FT;
  let visible = scaleLength;
  while (visible * camera.s > 120) visible /= 2;
  while (visible * camera.s < 38) visible *= 2;
  $('.scale-line').style.width = visible * camera.s + 'px';
  setText($('#scale small'), M.formatDistance(visible, project.unit));
  $('#grid-toggle').classList.toggle('active', project.showGrid);
  $('#snap-toggle').classList.toggle('active', project.snap);
  $('#dim-toggle').classList.toggle('active', project.showDimensions);
  ['grid-toggle', 'snap-toggle', 'dim-toggle'].forEach((id) =>
    $('#' + id).setAttribute('aria-pressed', String($('#' + id).classList.contains('active'))),
  );
  const liveWall = lastLiveResult;
  setText(
    $('#instruction'),
    live && tool === 'wall'
      ? M.formatDistance(liveWall?.span?.length ?? M.distance(live.a, live.b), project.unit) +
          ' · ' +
          Math.round((Math.atan2(live.b.y - live.a.y, live.b.x - live.a.x) * 180) / Math.PI) +
          '° · ' +
          M.formatDistance(project.defaultWallThickness, project.unit) +
          ' thick'
      : tool === 'wall'
        ? draft
          ? 'Tap endpoint • Shift locks horizontal / vertical'
          : 'Drag a wall or tap its start'
        : tool === 'measure'
          ? draft
            ? 'Tap second point'
            : 'Tap first measurement point'
          : tool === 'door' || tool === 'window'
            ? 'Tap a wall to place ' + tool
            : tool === 'column'
              ? 'Tap to place a column'
              : tool === 'label'
                ? 'Tap to place a room label'
                : '',
  );
}
const canvasFrames = frameScheduler(
  paintCanvas,
  (cb) => requestAnimationFrame(cb),
  (id) => cancelAnimationFrame(id),
);
function renderCanvas() {
  canvasFrames.flush();
}
function field(
  key: string,
  label: string,
  val: unknown,
  suffix = M.unitName(project.unit),
  type = 'number',
  step = 'any',
  canonical: number | null = null,
  limits: {
    lockedReason?: string;
    extent?: { min: number; max: number };
    notes?: [string, string];
  } = {},
) {
  return dimensionFieldMarkup({
    id: 'f-' + key,
    key,
    label,
    display: val,
    value: canonical ?? Number(val),
    unit: project.unit,
    level: level(),
    obj: current(),
    grid: project.grid,
    snap: project.snap,
    angle: suffix === '°',
    suffix,
    fieldKey: key,
    type,
    inputStep: step,
    ...limits,
  });
}
const dimField = (key: string, label: string, val: number) =>
  field(
    key,
    label,
    M.editableDistance(val, project.unit),
    M.unitName(project.unit),
    'number',
    'any',
    val,
  );
const row = (...fields: string[]) => '<div class="field-row">' + fields.join('') + '</div>';
const section = (title: string, body: string) =>
  '<div class="property-section" data-editor-section="' +
  safe(title) +
  '"><h3 class="section-title">' +
  title +
  '</h3>' +
  body +
  '</div>';
const button = (id: string, label: string, icon = 'plus', cls = 'subtle') =>
  '<button id="' + id + '" class="button full ' + cls + '">' + I(icon) + safe(label) + '</button>';
const toggle = (key: string, name: string, val: boolean) =>
  '<div class="toggle-row"><span>' +
  name +
  '</span><button aria-label="' +
  name +
  '" role="switch" aria-checked="' +
  val +
  '" data-toggle="' +
  key +
  '" class="toggle ' +
  (val ? 'active' : '') +
  '"></button></div>';
const selectField = (key: string, label: string, val: unknown, opts: [string | number, string][]) =>
  '<div class="field"><label for="f-' +
  key +
  '">' +
  label +
  '</label><select data-field="' +
  key +
  '" id="f-' +
  key +
  '">' +
  opts
    .map(
      ([v, t]) =>
        '<option value="' +
        safe(v) +
        '" ' +
        (String(val) === String(v) ? 'selected' : '') +
        '>' +
        safe(t) +
        '</option>',
    )
    .join('') +
  '</select></div>';
// The same project controls in both inspectors, with unique input IDs.
function generalProperties(prefix = '', includeDefaults = true) {
  const l = level(),
    dim = (key: string, label: string, value: number) =>
      dimField(key, label, value).replaceAll('f-' + key, prefix + 'f-' + key);
  return (
    section(
      'Drawing setup',
      dim('grid', 'Grid spacing', project.grid) +
        toggle('showGrid', 'Show grid', project.showGrid) +
        toggle('snap', 'Drawing grid & movement magnets', project.snap) +
        toggle('showDimensions', 'Wall dimensions', project.showDimensions),
    ) +
    (includeDefaults
      ? section(
          'Wall defaults',
          dim('defaultWallThickness', 'Wall thickness', project.defaultWallThickness) +
            dim('defaultHeight', 'Wall / column height', project.defaultHeight),
        )
      : '') +
    section(
      'Plan summary',
      '<div class="stats">' +
        [
          ['Walls', l.walls.length],
          ['Doors', l.openings.filter((o) => o.kind === 'door').length],
          ['Windows', l.openings.filter((o) => o.kind === 'window').length],
          ['Columns', l.columns.length],
          ['Cutouts', l.openings.filter((o) => o.kind === 'cutout').length],
          ['Furniture', l.furniture.length],
        ]
          .map(
            ([k, v]) => '<div class="stat"><span>' + k + '</span><strong>' + v + '</strong></div>',
          )
          .join('') +
        '</div>',
    ) +
    (cachedRooms(l).length
      ? section(
          'Internal room areas',
          cachedRooms(l)
            .map(
              (r) =>
                '<div class="stat"><span>' +
                safe(r.name) +
                '</span><strong>' +
                M.formatArea(r.area, project.unit) +
                '</strong></div>',
            )
            .join(''),
        )
      : '')
  );
}
function updateProjectField(key: string, raw: string, canonical?: number) {
  if (!isProjectNumber(key)) return false;
  const val = canonical ?? M.parseEditableDistance(Number(raw), project.unit);
  if (!String(raw).trim() || !Number.isFinite(val) || val <= 0) {
    if (!sliderGesture) toast('Dimension must be positive.');
    renderAll();
    return false;
  }
  if (project[key] !== val) return mutate(() => (project[key] = val));
  return true;
}
function updateProjectToggle(key: string) {
  if (isProjectToggle(key)) mutate(() => (project[key] = !project[key]));
}
let inspectorKey = '';
const planNotes: Record<'x' | 'y', [string, string]> = {
  x: ['Against left wall', 'Against right wall'],
  y: ['Against top wall', 'Against bottom wall'],
};
/** Size and placement, as in 3D. Materials need the scene, so they stay there. */
function furnitureFields(o: Furniture) {
  const members = travellingWith(level(), o.id),
    locked = members.some((f) => f.locked),
    grouped = members.length > 1,
    hits = collisions(level(), o);
  const lock = locked ? 'Locked in place. Unlock it to change it.' : undefined;
  const value = (key: 'width' | 'depth' | 'height' | 'elevation', name: string) =>
    field(
      key,
      name,
      M.editableDistance(o[key], project.unit),
      M.unitName(project.unit),
      'number',
      'any',
      o[key],
      { lockedReason: lock ?? (grouped ? 'Ungroup in 3D to change one object.' : undefined) },
    );
  const place = (axis: 'x' | 'y') => {
    const extent = grouped ? undefined : roomSpan(cachedRooms(level()), o, axis);
    return field(
      axis,
      axis === 'x' ? 'Centre X' : 'Centre Y',
      M.editableDistance(o[axis], project.unit),
      M.unitName(project.unit),
      'number',
      'any',
      o[axis],
      { lockedReason: lock, ...(extent && { extent, notes: planNotes[axis] }) },
    );
  };
  return (
    section(
      'Position',
      row(place('x'), place('y')) +
        field('rotation', 'Rotation', o.rotation, '°', 'number', 'any', null, {
          lockedReason: lock,
        }) +
        (canElevate(o) ? value('elevation', 'Elevation') : ''),
    ) +
    section(
      'Dimensions',
      row(value('width', 'Width'), value('depth', 'Depth')) + value('height', 'Height'),
    ) +
    section(
      'Actions',
      (hits.length
        ? '<p class="collision-warning" role="status">Possible overlap: ' +
          safe(hits.map((n) => t(n)).join(', ')) +
          '. Check spacing.</p>'
        : '') +
        button('duplicate-object', 'Duplicate', 'copy') +
        button('lock-object', locked ? 'Unlock object' : 'Lock object', 'lock') +
        button('edit-in-3d', 'Change finishes in 3D', 'layers'),
    )
  );
}
const elementName = (kind: string) => kind[0].toUpperCase() + kind.slice(1);
function planObject() {
  const o = current();
  return o?.kind === 'furniture' ? o : null;
}
function duplicateObject() {
  const o = planObject();
  if (!o) return;
  const members = travellingWith(level(), o.id),
    box = planarBounds(members);
  if (!box) return;
  const group = members.length > 1 ? M.uid() : null;
  const copies = members.map((f) => {
    const copy: Furniture = { ...f, id: M.uid(), x: f.x + box.right - box.left + 100 };
    delete copy.locked;
    delete copy.groupId;
    if (group) copy.groupId = group;
    return copy;
  });
  mutate(() => {
    level().furniture.push(...copies);
    selected = copies[members.findIndex((f) => f.id === o.id)].id;
  });
}
function toggleObjectLock() {
  const o = planObject();
  if (!o) return;
  const members = travellingWith(level(), o.id),
    locked = members.some((f) => f.locked);
  mutate(() => {
    for (const f of level().furniture)
      if (members.some((m) => m.id === f.id)) {
        if (locked) delete f.locked;
        else f.locked = true;
      }
  });
}
async function editIn3d() {
  const o = planObject();
  if (!o) return;
  await setView('3d');
  design.pick({ kind: 'furniture', id: o.id });
}
function renderInspector() {
  const l = level(),
    obj = current(),
    u = project.unit,
    prop = $('#properties');
  const kindName = obj ? (obj.kind === 'furniture' ? obj.name : elementName(obj.kind)) : '';
  const buttonLabel = obj
    ? obj.kind[0].toUpperCase() + obj.kind.slice(1) + ' properties'
    : ['wall', 'door', 'window', 'column'].includes(tool)
      ? (TOOL.find((t) => t.id === tool) ?? TOOL[0]).title + ' tool properties'
      : 'Project properties';
  $('#properties-label').textContent = buttonLabel;
  $('#inspector-toggle').setAttribute('aria-label', buttonLabel);
  $('#quick-delete').hidden = !obj;
  $('#app').classList.toggle('has-2d-selection', !!obj);
  $('#app').classList.toggle('has-2d-tool', ['wall', 'door', 'window', 'column'].includes(tool));
  $('#studio-plan-actions').hidden = !obj;
  const deleteLabel =
    obj && obj.kind !== 'furniture' ? 'Delete ' + obj.kind : obj ? 'Delete object' : 'Delete';
  $('#studio-plan-delete-label').textContent = deleteLabel;
  $('#studio-selection-name').dataset.planKey = obj?.id ?? tool;
  $('#inspector').dataset.editorKind =
    obj?.kind ?? (['wall', 'door', 'window', 'column'].includes(tool) ? 'tool' : 'project');
  $('#inspector').dataset.editorPreview = previewData(
    obj,
    u,
    obj?.kind === 'wall' ? clearWallSpan(obj, l.walls).length : undefined,
  );
  $('#studio-selection-name').dataset.plan = obj
    ? kindName
    : ['wall', 'door', 'window', 'column'].includes(tool)
      ? (TOOL.find((t) => t.id === tool)?.title ?? '') + ' tool'
      : '';
  $('#studio-selection-detail').dataset.plan =
    obj?.kind === 'wall'
      ? M.formatDistance(clearWallSpan(obj, l.walls).length, u) +
        ' · ' +
        M.formatDistance(obj.thickness, u)
      : obj?.kind === 'furniture'
        ? M.formatDistance(obj.width, u) + ' × ' + M.formatDistance(obj.depth, u)
        : obj && 'width' in obj
          ? M.formatDistance(obj.width, u)
          : obj
            ? 'Selected element'
            : '';
  $('#studio-selection-name').dataset.planPlace = obj
    ? ($('#studio-selection-detail').dataset.plan ?? '')
    : '';
  $('#quick-delete').setAttribute('aria-label', obj ? deleteLabel : 'Delete selection');
  $('#quick-delete-label').textContent = deleteLabel;
  let title = 'Project properties',
    html = '';
  if (obj?.kind === 'furniture') {
    title = obj.name;
    html += furnitureFields(obj);
  } else if (obj) {
    title = obj.kind[0].toUpperCase() + obj.kind.slice(1) + ' properties';
    if (obj.kind === 'wall') {
      const span = clearWallSpan(obj, l.walls),
        connections = wallConnections(l, obj);
      html += section(
        'Geometry',
        dimField('clearLength', 'Clear length', span.length) +
          dimField('thickness', 'Thickness', obj.thickness) +
          dimField('height', 'Height', obj.height) +
          field('angle', 'Angle', Number(((M.angle(obj) * 180) / Math.PI).toFixed(2)), '°'),
      );
      html += section(
        'Position',
        row(dimField('ax', 'Start X', obj.a.x), dimField('ay', 'Start Y', obj.a.y)),
      );
      const junctionField = (k: Endpoint, label: string) => {
        const j = junctionOptions(obj, l.walls, k);
        return j.editable
          ? dimField(k === 'a' ? 'startJunction' : 'endJunction', label, j.allowance)
          : '<div class="stat"><span>' +
              label +
              '</span><strong>' +
              M.formatDistance(j.allowance, u) +
              '</strong></div>';
      };
      html += section(
        'Junctions',
        junctionField('a', 'Start allowance') + junctionField('b', 'End allowance'),
      );
      const rooms = cachedRooms(l).filter((r) => r.segments.some((seg) => seg.wallId === obj.id));
      if (rooms.length)
        html +=
          '<details class="studio-advanced"><summary>Internal room measurements</summary>' +
          section(
            'Internal room measurements',
            rooms
              .map(
                (r) =>
                  '<div class="stat"><span>' +
                  safe(r.name) +
                  '</span><strong>' +
                  M.formatArea(r.area, u) +
                  '</strong></div>' +
                  r.segments
                    .filter((seg) => seg.wallId === obj.id)
                    .map(
                      (seg) =>
                        '<div class="stat"><span>Inner wall face</span><strong>' +
                        M.formatDistance(seg.length, u) +
                        '</strong></div>',
                    )
                    .join(''),
              )
              .join('') +
              '<p class="property-description">Room spans end at the inside face of each partition.</p>',
          ) +
          '</details>';
      html +=
        '<details class="studio-advanced"><summary>Wall details</summary>' +
        section(
          'End point (centreline)',
          row(dimField('bx', 'X', obj.b.x), dimField('by', 'Y', obj.b.y)),
        ) +
        section(
          'Structural centreline',
          '<div class="stat"><strong>' +
            M.formatDistance(M.length(obj), u) +
            '</strong></div>' +
            '<p class="property-description">Clear length excludes wall junctions. ' +
            (connections.a && connections.b
              ? 'Both ends connected — length and angle locked.'
              : 'Resizing preserves connected ends.') +
            ' Junction allowances are outside the clear length.</p>',
        ) +
        '</details>';
    } else if (isOpening(obj)) {
      const w = l.walls.find((w) => w.id === obj.wallId);
      html += section(
        'Opening size',
        row(dimField('width', 'Width', obj.width), dimField('height', 'Height', obj.height)),
      );
      html += section(
        'Position',
        dimField('offset', 'Centre from wall start', obj.offset) +
          '<div class="property-description">Host wall: ' +
          M.formatDistance(w ? M.length(w) : 0, u) +
          '. Opening remains attached to the wall.</div>',
      );
      if (obj.kind !== 'door')
        html += section('Elevation', dimField('sill', 'Sill height', obj.sill));
      if (obj.kind === 'door')
        html += section(
          'Door swing',
          selectField('hinge', 'Hinge side', obj.hinge, [
            ['start', 'Wall start'],
            ['end', 'Wall end'],
          ]) +
            selectField('swing', 'Swing direction', obj.swing, [
              [1, 'Side A'],
              [-1, 'Side B'],
            ]),
        );
    } else if (obj.kind === 'column') {
      html += section(
        'Dimensions',
        row(dimField('width', 'Width', obj.width), dimField('depth', 'Depth', obj.depth)) +
          row(
            dimField('height', 'Height', obj.height),
            field('rotation', 'Rotation', obj.rotation, '°'),
          ),
      );
      html += section(
        'Position',
        row(dimField('x', 'Centre X', obj.x), dimField('y', 'Centre Y', obj.y)),
      );
    } else if (obj.kind === 'label') {
      html += section(
        'Room label',
        field('name', 'Name', obj.name, '', 'text') +
          row(dimField('x', 'X position', obj.x), dimField('y', 'Y position', obj.y)),
      );
    } else if (obj.kind === 'dimension') {
      html += section(
        'Measurement',
        '<div class="stat"><span>Length</span><strong>' +
          M.formatDistance(M.distance(obj.a, obj.b), u) +
          '</strong></div>' +
          row(dimField('ax', 'Start X', obj.a.x), dimField('ay', 'Start Y', obj.a.y)) +
          row(dimField('bx', 'End X', obj.b.x), dimField('by', 'End Y', obj.b.y)),
      );
    }
    html += section('Actions', button('clear-selection', 'Deselect', 'x'));
  } else if (tool === 'wall') {
    title = 'Draw wall';
    html += section(
      'Wall defaults',
      row(
        dimField('defaultWallThickness', 'Thickness', project.defaultWallThickness),
        dimField('defaultHeight', 'Height', project.defaultHeight),
      ),
    );
    html += section(
      'Exact placement',
      '<p class="property-description">Enter a start coordinate, clear length (excluding joined wall thickness), and angle.</p>' +
        row(
          dimField('drawX', 'Start X', draft?.x ?? wallDraw.x),
          dimField('drawY', 'Start Y', draft?.y ?? wallDraw.y),
        ) +
        row(
          dimField('drawLength', 'Clear length', wallDraw.length),
          field('drawAngle', 'Angle', wallDraw.angle, '°'),
        ) +
        button('add-exact-wall', 'Add wall', 'plus', 'primary'),
    );
  } else if (tool === 'door' || tool === 'window') {
    title = 'Place ' + tool;
    html += section(
      'Opening defaults',
      dimField('openingWidth', 'Width', defaultOpening[tool]) +
        '<p class="property-description">Tap a wall. Edit the new opening’s position, width, height' +
        (tool === 'window' ? ' and sill height.' : ' and swing.') +
        '</p>',
    );
  } else if (tool === 'column') {
    title = 'Place column';
    html += section(
      'Column defaults',
      row(
        dimField('columnWidth', 'Width', defaultColumn.width),
        dimField('columnDepth', 'Depth', defaultColumn.depth),
      ) +
        dimField('defaultHeight', 'Height', project.defaultHeight) +
        dimField('defaultWallThickness', 'Wall thickness', project.defaultWallThickness) +
        '<p class="property-description">Tap the plan to place a column. Set its exact position and rotation after placement.</p>',
    );
  } else {
    html += generalProperties();
  }
  if (!obj && ['wall', 'door', 'window', 'column'].includes(tool))
    html += generalProperties('general-', tool !== 'wall' && tool !== 'column');
  $('#inspector-title').textContent = obj ? title.replace(' properties', '') : title;
  $('#studio-plan-subtitle').textContent = obj ? 'Selected element' : '';
  $('#project-properties').hidden = title === 'Project properties';
  $('#inspector .measurement-settings').hidden = title !== 'Project properties';
  const key = project.id + '|' + level().id + '|' + (obj?.id ?? tool);
  prop.dataset.editContext = key;
  if (key === inspectorKey) patchProperties(prop, html);
  else {
    prop.innerHTML = html;
    inspectorKey = key;
    if (prop.parentElement) prop.parentElement.scrollTop = 0;
  }
}
function updateField(key: string, raw: string, canonical?: number) {
  if (isProjectNumber(key)) {
    return updateProjectField(key, raw, canonical);
  }
  const obj = current(),
    unit = project.unit;
  let val = Number(raw);
  const rawNumber = val;
  const distances = [
    'startJunction',
    'endJunction',
    'clearLength',
    'length',
    'thickness',
    'height',
    'ax',
    'ay',
    'bx',
    'by',
    'width',
    'depth',
    'offset',
    'sill',
    'elevation',
    'x',
    'y',
    'grid',
    'defaultWallThickness',
    'defaultHeight',
    'drawX',
    'drawY',
    'drawLength',
    'openingWidth',
    'columnWidth',
    'columnDepth',
  ];
  if (distances.includes(key)) val = canonical ?? M.parseEditableDistance(Number(raw), unit);
  if (key !== 'name' && key !== 'hinge' && (!Number.isFinite(val) || String(raw).trim() === '')) {
    if (!sliderGesture) toast('Enter a valid number.');
    renderInspector();
    return false;
  }
  const positive = [
    'startJunction',
    'endJunction',
    'clearLength',
    'length',
    'thickness',
    'height',
    'width',
    'depth',
    'grid',
    'defaultWallThickness',
    'defaultHeight',
    'drawLength',
    'openingWidth',
    'columnWidth',
    'columnDepth',
  ];
  if ((positive.includes(key) && val <= 0) || (key === 'sill' && val < 0)) {
    if (!sliderGesture) toast('Dimension must be positive.');
    renderInspector();
    return false;
  }
  if (key.startsWith('draw')) {
    const k = key.slice(4).toLowerCase();
    if (k !== 'x' && k !== 'y' && k !== 'length' && k !== 'angle') return;
    wallDraw[k] = key === 'drawAngle' ? rawNumber : val;
    if (draft && (k === 'x' || k === 'y')) draft = { ...draft, [k]: val };
    renderCanvas();
    renderInspector();
    return;
  }
  if (key === 'openingWidth') {
    if (!isOpeningTool(tool)) return;
    defaultOpening[tool] = val;
    renderInspector();
    return;
  }
  if (key === 'columnWidth' || key === 'columnDepth') {
    defaultColumn[key === 'columnWidth' ? 'width' : 'depth'] = val;
    renderInspector();
    return;
  }
  return mutate(() => {
    if (!obj) return;
    if (obj.kind === 'wall' && ['startJunction', 'endJunction'].includes(key)) {
      const next = resizeJunction(level(), obj, key === 'startJunction' ? 'a' : 'b', val);
      if (!next) throw Error('Junction size would create invalid wall geometry.');
      const wall = level().walls.find((w) => w.id === next.id);
      if (wall) Object.assign(wall, next);
    } else if (obj.kind === 'wall') {
      const result = M.resizedWall(
        level(),
        obj,
        key === 'clearLength' ? 'length' : key,
        key === 'clearLength'
          ? val + clearWallSpan(obj, level().walls).allowance
          : key === 'angle'
            ? Number(rawNumber.toFixed(2))
            : val,
      );
      if (!result)
        throw Error('Wall cannot resize without breaking a connection or overlapping geometry.');
      Object.assign(obj, result.wall);
      level().openings = result.openings;
    } else if (isOpening(obj)) {
      const next = M.resizedOpening(level(), obj.id, {
        [key]: key === 'hinge' ? raw : key === 'swing' ? rawNumber : val,
      });
      if (!next) throw Error('Opening cannot resize or move beyond its available space.');
      Object.assign(obj, next);
    } else if (obj.kind === 'column') {
      const next = M.resizedColumn(obj, { [key]: val }, level());
      if (!next)
        throw Error('Column cannot resize without breaking a connection or overlapping geometry.');
      Object.assign(obj, next);
    } else if (obj.kind === 'furniture') {
      const next = editFurniture(level(), obj.id, {
        [key]: key === 'rotation' ? ((rawNumber % 360) + 360) % 360 : val,
      });
      if (!next) throw Error('Use a valid position or elevation for this mounting type.');
      for (const f of next) Object.assign(level().furniture.find((g) => g.id === f.id) ?? {}, f);
    } else if (obj.kind === 'dimension') {
      if (key === 'ax' || key === 'ay' || key === 'bx' || key === 'by')
        obj[key[0] as Endpoint][key[1] as 'x' | 'y'] = val;
    } else if (obj.kind === 'label') {
      if (key === 'name') obj.name = raw.slice(0, 100);
      else if (key === 'x' || key === 'y') obj[key] = val;
    }
  });
}
function deleteSelected() {
  const obj = current();
  if (!obj) return;
  const objects = obj.kind === 'furniture' ? travellingWith(level(), obj.id) : [];
  if (objects.some((o) => o.locked)) {
    toast('Locked in place. Unlock it to change it.');
    return;
  }
  const count =
    obj.kind === 'wall' ? level().openings.filter((o) => o.wallId === obj.id).length : 0;
  mutate(() => {
    for (const id of objects.length ? objects.map((o) => o.id) : [obj.id])
      M.removeElement(level(), id);
    selected = null;
    panel2D(false);
  });
  toast(
    'Deleted ' +
      (obj.kind === 'furniture' ? obj.name : obj.kind) +
      (count ? ' and ' + count + ' attached opening' + (count === 1 ? '' : 's') : ''),
    true,
  );
}
$('#quick-delete').onclick = deleteSelected;
function addMeasurement(a: Point, b: Point) {
  if (M.distance(a, b) <= 1) return;
  mutate(() => {
    const d: Dimension = { id: M.uid(), kind: 'dimension', a, b };
    level().dimensions.push(d);
    placed(d.id);
  });
}
/** Objects stacked under a point, ceiling lights last: what stands on the floor
 * is what people aim at. */
function objectsAt(e: MouseEvent) {
  const nodes = new Set(
    document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((node) => node.closest<SVGElement>('#plan [data-furniture-id]'))
      .filter((node) => !!node),
  );
  const ceiling = (node: SVGElement) => {
    const f = level().furniture.find((o) => o.id === node.dataset.id);
    return f && f.elevation > 1800 ? 1 : 0;
  };
  return [...nodes].sort((a, b) => ceiling(a) - ceiling(b));
}
function planTarget(e: MouseEvent) {
  const hit = eventElement(e)?.closest<SVGElement>('[data-id]') ?? null;
  if (!hit?.dataset.furnitureId) return hit;
  const stack = objectsAt(e);
  // The selected object keeps the gesture even when something covers it.
  return stack.find((node) => node.dataset.id === selected) ?? stack[0] ?? hit;
}
/** A second tap on the selected object reaches the next one in the stack. */
function tapped(target: SVGElement | null, e: PointerEvent) {
  const id = target?.dataset.id || null;
  if (!id || id !== selected || !target?.dataset.furnitureId) return id;
  const stack = objectsAt(e).map((node) => node.dataset.id ?? '');
  return stack.length > 1 ? stack[(stack.indexOf(id) + 1) % stack.length] : id;
}
function onTap(p: Point, e: PointerEvent, target: SVGElement | null) {
  const q = snap(p, draft, e.shiftKey);
  if (tool === 'select') {
    select(tapped(target, e));
    return;
  }
  if (tool === 'wall' || tool === 'measure') {
    if (!draft) {
      draft = q;
      wallDraw.x = q.x;
      wallDraw.y = q.y;
      hover = q;
      renderAll();
      return;
    }
    const a = draft;
    draft = null;
    if (tool === 'wall') addWall(a, q);
    else addMeasurement(a, q);
    renderAll();
    return;
  }
  if (tool === 'door' || tool === 'window') {
    addOpening(p);
    return;
  }
  if (tool === 'column') {
    mutate(() => {
      const c = M.column(q, defaultColumn.width, defaultColumn.depth, project.defaultHeight);
      level().columns.push(c);
      placed(c.id);
    });
    return;
  }
  if (tool === 'label') {
    mutate(() => {
      const a = M.label(q);
      level().labels.push(a);
      placed(a.id);
    });
  }
}
function startDrag(e: PointerEvent) {
  if (viewMode === '3d' || e.button === 2) return;
  e.preventDefault();
  // What is under the finger must stay there: a touch ends any camera flight.
  if (flying) {
    cancelAnimationFrame(cameraTween);
    flying = false;
    framedCamera = { ...camera };
  }
  const p = world(e),
    sp = screen(e);
  pointers.set(e.pointerId, sp);
  svg.setPointerCapture(e.pointerId);
  if (pointers.size === 2) {
    if (drag?.before) project = drag.before;
    drag = null;
    hover = null;
    const [a, b] = [...pointers.values()];
    pinch = {
      d: M.distance(a, b),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      cam: { ...camera },
    };
    renderAll();
    return;
  }
  if (pointers.size > 2) return;
  const target = planTarget(e),
    id = target?.dataset.id,
    obj = id ? M.findElement(level(), id) : null;
  const mode = planGesture({
    tool,
    selected,
    hit: obj ?? null,
    pan: space || e.button === 1,
    shift: e.shiftKey,
  });
  drag = {
    pid: e.pointerId,
    start: p,
    screen: sp,
    last: sp,
    target,
    id,
    handle:
      target?.dataset.handle === 'a' ||
      target?.dataset.handle === 'b' ||
      target?.dataset.handle === 'rotate'
        ? target.dataset.handle
        : undefined,
    mode,
    before: mode === 'element' ? snapshot() : null,
    obj: mode === 'element' && obj ? M.clone(obj) : null,
    moved: false,
    preview: null,
  };
}
/** Degrees a pointer has travelled around a centre. */
const turned = (centre: Point, from: Point, to: Point) =>
  ((Math.atan2(to.y - centre.y, to.x - centre.x) -
    Math.atan2(from.y - centre.y, from.x - centre.x)) *
    180) /
  Math.PI;
function moveDrag(e: PointerEvent) {
  const p = world(e),
    sp = screen(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, sp);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()],
      mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      ns = M.clamp((pinch.cam.s * M.distance(a, b)) / Math.max(1, pinch.d), 0.004, 1.4);
    camera.s = ns;
    camera.x = pinch.cam.x + pinch.mid.x / pinch.cam.s - mid.x / ns;
    camera.y = pinch.cam.y + pinch.mid.y / pinch.cam.s - mid.y / ns;
    canvasFrames.schedule();
    return;
  }
  if (!drag) {
    if (['wall', 'measure', 'door', 'window', 'column'].includes(tool)) {
      hover = snap(p, draft, e.shiftKey);
      canvasFrames.schedule();
    }
    return;
  }
  if (drag.pid !== e.pointerId) return;
  if (M.distance(sp, drag.screen) > 4) drag.moved = true;
  if (!drag.moved) return;
  if (drag.mode === 'pan') {
    camera.x -= (sp.x - drag.last.x) / camera.s;
    camera.y -= (sp.y - drag.last.y) / camera.s;
    svg.classList.add('panning');
    drag.last = sp;
    canvasFrames.schedule();
    return;
  }
  if (drag.mode === 'draw') {
    drag.preview = previewEndpoints({ draft, start: drag.start, end: p, snap, shift: e.shiftKey });
    canvasFrames.schedule();
    return;
  }
  if (drag.mode !== 'element') return;
  const o = M.findElement(level(), drag.id ?? ''),
    orig = drag.obj,
    delta = { x: p.x - drag.start.x, y: p.y - drag.start.y };
  if (!o || !orig) return;
  if (o.kind === 'furniture' && travellingWith(level(), o.id).some((f) => f.locked)) {
    toast('Locked in place. Unlock it to change it.');
    drag.mode = 'pan';
    return;
  }
  const options = { step: M.moveStep(project.unit), magnet: project.snap && !e.shiftKey };
  if (o.kind === 'wall' && orig.kind === 'wall') {
    const next = moveWall(level(), orig, delta, {
      ...options,
      handle: drag.handle === 'rotate' ? undefined : drag.handle,
    });
    o.a = next.a;
    o.b = next.b;
  } else if (isOpening(o) && isOpening(orig)) {
    const w = level().walls.find((w) => w.id === o.wallId);
    if (!w) return;
    const hit = M.projectPoint(w, p),
      start = M.projectPoint(w, drag.start);
    o.offset = moveOpening(level(), orig, orig.offset + hit.t - start.t, options);
  } else if (o.kind === 'column' && orig.kind === 'column') {
    if (drag.handle === 'rotate') {
      const angle = turned(orig, drag.start, p);
      const step = options.magnet ? 15 : 1;
      const rotation = (((Math.round((orig.rotation + angle) / step) * step) % 360) + 360) % 360;
      const next = M.resizedColumn(orig, { rotation }, level());
      if (next) Object.assign(o, next);
    } else Object.assign(o, moveRect(level(), orig, orig.x + delta.x, orig.y + delta.y, options));
  } else if (o.kind === 'furniture' && orig.kind === 'furniture') {
    if (drag.handle === 'rotate') {
      const step = options.magnet ? 15 : 1,
        rotation = Math.round((orig.rotation + turned(orig, drag.start, p)) / step) * step;
      const before = drag.before?.levels[project.activeLevel];
      const next =
        before && editFurniture(before, orig.id, { rotation: ((rotation % 360) + 360) % 360 });
      for (const f of next ?? [])
        Object.assign(level().furniture.find((g) => g.id === f.id) ?? {}, f);
    } else {
      const group = drag.before
        ? travellingWith(drag.before.levels[project.activeLevel], orig.id)
        : [orig];
      for (const [id, at] of dragFurniture(level(), orig, group, delta, options))
        Object.assign(level().furniture.find((f) => f.id === id) ?? {}, at);
    }
  } else if (o.kind === 'label' && orig.kind === 'label') {
    const q = movePoint(level(), { x: orig.x, y: orig.y }, delta, options);
    o.x = q.x;
    o.y = q.y;
  } else if (o.kind === 'dimension' && orig.kind === 'dimension') {
    if (drag.handle === 'b') o.b = movePoint(level(), orig.b, delta, options);
    else {
      const q = movePoint(level(), orig.a, delta, options);
      o.a = q;
      if (drag.handle !== 'a') o.b = { x: orig.b.x + q.x - orig.a.x, y: orig.b.y + q.y - orig.a.y };
    }
  }
  canvasFrames.schedule();
}
function finishDrag(e: PointerEvent, cancel = false) {
  const p = world(e);
  pointers.delete(e.pointerId);
  if (pinch) {
    if (pointers.size === 0) pinch = null;
    return;
  }
  if (!drag || drag.pid !== e.pointerId) return;
  const d = drag;
  drag = null;
  svg.classList.remove('panning');
  if (cancel) {
    if (d.before) project = d.before;
    hover = null;
    renderAll();
    return;
  }
  if (d.moved && d.mode === 'element' && d.before) {
    const o = current();
    const valid =
      o?.kind === 'wall'
        ? M.canReplaceWall(level(), o)
        : isOpening(o)
          ? M.canPlaceOpening(level(), o)
          : true;
    if (!valid) {
      const message = o?.kind === 'wall' ? wallPlacementError(level(), o) : null;
      project = d.before;
      toast(message || 'That move would create invalid wall or opening geometry.');
    } else if (JSON.stringify(d.before) !== JSON.stringify(project)) remember(d.before);
    renderAll();
  } else if (!d.moved && d.mode !== 'pan') onTap(p, e, d.target);
  else if (d.moved && d.mode === 'draw') {
    const { a, b } = previewEndpoints({ draft, start: d.start, end: p, snap, shift: e.shiftKey });
    hover = null;
    if (tool === 'wall') addWall(a, b);
    else addMeasurement(a, b);
  }
  renderAll();
}
svg.addEventListener('pointerdown', startDrag);
svg.addEventListener('pointermove', moveDrag);
svg.addEventListener('pointerup', (e) => finishDrag(e));
svg.addEventListener('pointercancel', (e) => finishDrag(e, true));
svg.addEventListener('lostpointercapture', (e) => {
  if (drag?.pid === e.pointerId || pointers.has(e.pointerId)) finishDrag(e, true);
});
svg.addEventListener('pointerleave', () => {
  if (!drag) {
    hover = null;
    renderCanvas();
  }
});
svg.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const p = screen(e);
    zoom(Math.exp(-e.deltaY * 0.0015), p.x, p.y, true);
  },
  { passive: false },
);
new ResizeObserver(() => {
  if (viewMode === '3d') return;
  const s = size();
  if (!initialized) {
    initialized = true;
    fit();
  } else if (
    lastFit &&
    camera.x === lastFit.x &&
    camera.y === lastFit.y &&
    camera.s === lastFit.s
  ) {
    fit();
  } else if (oldSize.w && oldSize.h) {
    camera.x += (oldSize.w - s.w) / (2 * camera.s);
    camera.y += (oldSize.h - s.h) / (2 * camera.s);
    renderCanvas();
  }
  oldSize = s;
}).observe(svg);

for (const el of [$('#tool-list'), $('#drawing-extra-grid')])
  el.addEventListener('click', (e) => {
    const b = eventElement(e)?.closest<HTMLElement>('[data-tool]');
    if (b) setTool(b.dataset.tool);
  });
$$('[data-unit]').forEach(
  (b) =>
    (b.onclick = () => {
      const unit = b.dataset.unit;
      if ((unit === 'metric' || unit === 'imperial') && project.unit !== unit)
        mutate(() => (project.unit = unit));
    }),
);
const sliderOptions = {
  begin: beginSlider,
  end: endSlider,
  cancel: cancelSlider,
  unit: () => project.unit,
  render: renderAll,
  // While a slider is dragged only the element and its slider stay prominent.
  scrubbing: (field: HTMLInputElement | null) => setScrub(field?.id ?? null),
};
const planSliders = bindSliders($('#properties'), {
  ...sliderOptions,
  commit: (field, raw, canonical) =>
    field.dataset.field ? updateField(field.dataset.field, raw, canonical) : false,
});
const designSliders = bindSliders($('#design-properties'), {
  ...sliderOptions,
  commit: design.updateProperty,
});
$('#properties').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && eventElement(e)?.matches('input[type=number]')) {
    e.preventDefault();
    (eventElement(e) as HTMLElement)?.blur();
  }
});
$('#properties').addEventListener('change', (e) => {
  const f = eventElement(e)?.closest<HTMLInputElement | HTMLSelectElement>('[data-field]');
  if (f && f.dataset.field && !f.hasAttribute('data-dimension'))
    updateField(f.dataset.field, f.value);
});
$('#properties').addEventListener('click', (e) => {
  const t = eventElement(e)?.closest<HTMLElement>('[data-toggle]');
  if (t) {
    if (t.dataset.toggle) updateProjectToggle(t.dataset.toggle);
    return;
  }
  const b = eventElement(e)?.closest<HTMLElement>('button');
  if (!b) return;
  if (b.id === 'delete-element') deleteSelected();
  if (b.id === 'clear-selection') select(null);
  if (b.id === 'duplicate-object') duplicateObject();
  if (b.id === 'lock-object') toggleObjectLock();
  if (b.id === 'edit-in-3d') void editIn3d();
  if (b.id === 'add-exact-wall') {
    const a = draft ?? { x: wallDraw.x, y: wallDraw.y },
      aRad = (wallDraw.angle * Math.PI) / 180;
    const end = {
      x: a.x + Math.cos(aRad) * wallDraw.length,
      y: a.y + Math.sin(aRad) * wallDraw.length,
    };
    draft = null;
    addWall(a, end, wallDraw.length);
  }
});
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#zoom-in').onclick = () => zoom(1.25);
$('#zoom-out').onclick = () => zoom(0.8);
$('#fit-btn').onclick = fit;
$('#brand-home').onclick = () => (viewMode === '3d' ? $('#three-reset') : $('#fit-btn')).click();
$('#brand-home').onkeydown = (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  $('#brand-home').click();
};
$('#grid-toggle').onclick = () => mutate(() => (project.showGrid = !project.showGrid));
$('#snap-toggle').onclick = () => mutate(() => (project.snap = !project.snap));
$('#dim-toggle').onclick = () => mutate(() => (project.showDimensions = !project.showDimensions));
$('#project-settings').onclick = () => {
  if (viewMode === '3d') {
    design.reset();
    design.showProperties();
  } else {
    setTool('select');
    panel2D(true);
  }
};
$('#more-tools').onclick = () => {
  const open = $('.tools-panel').classList.toggle('more-open');
  $('#more-tools').setAttribute('aria-expanded', String(open));
};
$('#inspector-expand').onclick = () =>
  setSheet2D($('#inspector').classList.contains('expanded') ? 'compact' : 'expanded');
bindSheetGrip($('#inspector'), setSheet2D, () => sheetLevel($('#inspector').dataset.sheet));
$('#project-properties').onclick = () => {
  setTool('select');
  panel2D(true);
};
$('#inspector-toggle').onclick = () => panel2D(!$('#inspector').classList.contains('open'));
$('#close-inspector').onclick = (event) => {
  const close = () => panel2D(false);
  if (event.isTrusted) dismissWithMotion($('#inspector'), close);
  else close();
};
/** Say what is selected to people who cannot see the plan. */
function announce(obj: PlanElement | null | undefined) {
  setText(
    $('#plan-status'),
    !obj
      ? ''
      : obj.kind === 'furniture'
        ? t(obj.name) +
          ', ' +
          M.formatDistance(obj.width, project.unit) +
          ' × ' +
          M.formatDistance(obj.depth, project.unit)
        : obj.kind === 'label'
          ? obj.name
          : t(elementName(obj.kind)),
  );
}
function nudge(dx: number, dy: number) {
  const obj = current();
  if (!obj) return;
  const options = { step: 1, magnet: false },
    delta = { x: dx, y: dy };
  mutate(() => {
    if (obj.kind === 'furniture') {
      const next = editFurniture(level(), obj.id, { x: obj.x + dx, y: obj.y + dy });
      if (!next) throw Error('Locked in place. Unlock it to change it.');
      for (const f of next) Object.assign(level().furniture.find((g) => g.id === f.id) ?? {}, f);
    } else if (obj.kind === 'column')
      Object.assign(obj, moveRect(level(), M.clone(obj), obj.x + dx, obj.y + dy, options));
    else if (obj.kind === 'label') Object.assign(obj, { x: obj.x + dx, y: obj.y + dy });
    else if (obj.kind === 'dimension') {
      obj.a = { x: obj.a.x + dx, y: obj.a.y + dy };
      obj.b = { x: obj.b.x + dx, y: obj.b.y + dy };
    } else if (obj.kind === 'wall') {
      const next = moveWall(level(), M.clone(obj), delta, options);
      if (!M.canReplaceWall(level(), { ...obj, a: next.a, b: next.b }))
        throw Error('That move would create invalid wall or opening geometry.');
      obj.a = next.a;
      obj.b = next.b;
    } else if (isOpening(obj)) {
      const w = level().walls.find((w) => w.id === obj.wallId);
      if (!w) return;
      const a = M.angle(w);
      obj.offset = moveOpening(
        level(),
        M.clone(obj),
        obj.offset + dx * Math.cos(a) + dy * Math.sin(a),
        options,
      );
    }
  });
}
/** Everything a pointer can do to the plan, from the keyboard. */
function planKeyboard(e: KeyboardEvent) {
  const onPlan = e.target === svg || e.target === document.body;
  if (!onPlan || tool !== 'select') return false;
  if (e.key === 'PageDown' || e.key === 'PageUp') {
    const ids = [
      ...new Set([...svg.querySelectorAll<SVGElement>('[data-id]')].map((n) => n.dataset.id ?? '')),
    ];
    select(stepElement(ids, selected, e.key === 'PageDown' ? 1 : -1));
    announce(current());
    return true;
  }
  if (!selected) return false;
  if (e.key === 'Enter') {
    if (!$('#inspector').classList.contains('open')) panel2D(true);
    requestAnimationFrame(() => focusInto($('#inspector')));
    return true;
  }
  const step = M.moveStep(project.unit) * (e.shiftKey ? 10 : 1);
  const move = (
    { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<
      string,
      [number, number]
    >
  )[e.key];
  if (!move) return false;
  nudge(move[0] * step, move[1] * step);
  return true;
}
document.addEventListener('keydown', (e) => {
  if (eventElement(e)?.matches('input,textarea,select') || $<HTMLDialogElement>('#modal').open)
    return;
  const key = e.key.toLowerCase();
  if (!e.ctrlKey && !e.metaKey && !e.altKey && (key === '2' || key === '3')) {
    setView(key === '2' ? '2d' : '3d');
    return;
  }
  if ((e.ctrlKey || e.metaKey) && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && key === 'y') {
    e.preventDefault();
    redo();
    return;
  }
  if (viewMode === '3d') {
    if (key === 'escape') design.dismiss();
    else if (design.keyboard(e)) e.preventDefault();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (planKeyboard(e)) {
    e.preventDefault();
    return;
  }
  if (key === 'escape') {
    draft = null;
    selected = null;
    setTool('select');
  }
  if (key === 'delete' || key === 'backspace') {
    e.preventDefault();
    deleteSelected();
  }
  // Space still presses a focused button.
  if (key === ' ' && !eventElement(e)?.closest('button,summary,a,[role=button]')) {
    e.preventDefault();
    space = true;
    svg.classList.add('panning');
  }
  if (key === '+' || key === '=') zoom(1.25);
  if (key === '-') zoom(0.8);
  if (key === 'f') fit();
  const t = TOOL.find((t) => t.key.toLowerCase() === key);
  if (t) setTool(t.id);
});
document.addEventListener('keyup', (e) => {
  if (e.key === ' ') {
    space = false;
    svg.classList.remove('panning');
  }
});
function closeModal(immediate = false) {
  const d = $<HTMLDialogElement>('#modal');
  if (immediate) {
    cancelDismiss(d);
    d.close();
  } else dismissWithMotion(d, () => d.close());
}
$<HTMLDialogElement>('#modal').addEventListener('cancel', (event) => {
  event.preventDefault();
  closeModal();
});
function modal(title: string, body: string, actions = '') {
  const d = $<HTMLDialogElement>('#modal');
  cancelDismiss(d);
  $('#modal-content').innerHTML =
    '<div class="modal-header window-header"><h2>' +
    safe(title) +
    '</h2><button class="icon-btn" id="modal-close" aria-label="Close dialog">' +
    I('x') +
    '</button></div><div class="modal-body">' +
    body +
    '</div>' +
    '<div class="modal-actions">' +
    actions +
    '</div>';
  standardizeModal($('.modal-header'), $('.modal-actions'), I);
  $('#modal-close').onclick = () => closeModal();
  if (!d.open) d.showModal();
}
function option(id: string, title: string, desc: string, icon: string) {
  return (
    '<button class="menu-option" id="' +
    id +
    '">' +
    I(icon) +
    '<span><b>' +
    title +
    '</b><small>' +
    desc +
    '</small></span></button>'
  );
}
function rename() {
  modal(
    'Rename project',
    '<div class="field"><label for="project-input">Project name</label><input id="project-input" type="text" maxlength="80" value="' +
      safe(project.name) +
      '"></div>',
    '<button class="button subtle" id="cancel">Cancel</button><button class="button primary" id="save-name">Save name</button>',
  );
  $('#cancel').onclick = () => closeModal();
  $('#save-name').onclick = () => {
    const name = fieldControl('#project-input').value.trim();
    if (name) {
      mutate(() => (project.name = name));
      closeModal();
    }
  };
  $<HTMLInputElement>('#project-input').select();
}
$('#title-btn').onclick = () => {
  if (viewMode === '2d') rename();
};
function newProject(useExample = false) {
  modal(
    useExample ? 'Load example plan?' : 'Start a blank floor plan?',
    (useExample
      ? '<p>Explore a fully furnished 100 m² home with two bedrooms, two bathrooms, a home office, an open living and kitchen area, and laundry.</p>'
      : '') +
      '<p>Your current plan stays saved on this device. Export its JSON if you want a portable backup.</p>',
    '<button id="backup" class="button subtle">Export current</button><button id="confirm-new" class="button primary">' +
      (useExample ? 'Load example' : 'Create blank plan') +
      '</button>',
  );
  $('#backup').onclick = () => exportJSON();
  $('#confirm-new').onclick = () => {
    closeModal();
    startProject(useExample);
  };
}
function startProject(useExample: boolean) {
  const before = snapshot(),
    unit = project.unit;
  project = useExample ? M.furnishedSample() : M.blank();
  project.unit = unit;
  remember(before);
  selected = null;
  draft = null;
  tool = 'select';
  svg.dataset.tool = tool;
  panel2D(false);
  design.reset();
  renderAll();
  fit();
  if (viewMode === '3d') viewer?.reset();
  // A blank plan explains itself: the start card takes the place of a message.
  if (useExample) toast('Furnished 100 m² example loaded');
}
/** A room from two numbers, for everyone who knows the size but not the tool. */
function addRectangle() {
  const metric = project.unit === 'metric',
    unit = M.unitName(project.unit);
  const size = (id: string, name: string, value: number) =>
    '<div class="field"><label for="' +
    id +
    '">' +
    name +
    ' (' +
    unit +
    ')</label><input id="' +
    id +
    '" type="number" inputmode="decimal" min="0.5" step="any" value="' +
    value +
    '"></div>';
  modal(
    'Add a rectangular room',
    '<p>Measure between the inner faces of the walls.</p>' +
      size('room-width', 'Width', metric ? 4 : 13) +
      size('room-depth', 'Length', metric ? 3 : 10),
    '<button class="button subtle" id="cancel">Cancel</button><button class="button primary" id="add-room">Add room</button>',
  );
  $('#cancel').onclick = () => closeModal();
  $('#add-room').onclick = () => {
    const [width, depth] = ['#room-width', '#room-depth'].map((id) =>
      M.parseEditableDistance(Number(fieldControl(id).value), project.unit),
    );
    if (![width, depth].every((v) => Number.isFinite(v) && v >= 500 && v <= 100000)) {
      toast('Enter a valid dimension.');
      return;
    }
    const l = level(),
      empty = isBlank(),
      b = M.bounds(l),
      room = rectangleRoom(
        empty ? { x: 0, y: 0 } : { x: b.x + b.width + 1000, y: b.y },
        width,
        depth,
        {
          thickness: project.defaultWallThickness,
          height: project.defaultHeight,
          name: t('Room') + (empty ? '' : ' ' + (cachedRooms(l).length + 1)),
        },
      );
    closeModal();
    if (tool !== 'select') setTool('select');
    mutate(() => {
      l.walls.push(...room.walls);
      l.labels.push(room.label);
    });
    fit();
  };
  $<HTMLInputElement>('#room-width').select();
}
const isBlank = () => {
  const l = level();
  return !(
    l.walls.length +
    l.columns.length +
    l.labels.length +
    l.dimensions.length +
    l.furniture.length
  );
};
$('#start-draw').onclick = () => setTool('wall');
$('#start-rectangle').onclick = addRectangle;
$('#start-example').onclick = () => startProject(true);
$('#studio-new-plan').onclick = () => newProject();
$('#project-btn').onclick = () => {
  modal(
    'Project files',
    option('new', 'New blank plan', 'Start with an empty drawing', 'plus') +
      option('import', 'Open JSON file', 'Restore a saved floor plan', 'upload') +
      option(
        'example',
        'Load example',
        'Explore a fully furnished 100 m² home with eight spaces',
        'layers',
      ) +
      option(
        'variations',
        'Design variations',
        'Explore alternatives without changing the original',
        'copy',
      ) +
      option('rename', 'Rename project', 'Change the current project name', 'file') +
      option(
        'studio-project-settings',
        'Settings',
        'Project properties and preferences',
        'sliders',
      ) +
      option('studio-project-help', 'Help', 'Editor help and shortcuts', 'help') +
      savedPlans(),
  );
  $('#new').onclick = () => newProject();
  $('#example').onclick = () => newProject(true);
  $('#import').onclick = () => {
    closeModal();
    $('#import-file').click();
  };
  $('#rename').onclick = rename;
  $('#studio-project-help').onclick = () => $('#help-btn').click();
  $('#studio-project-settings').onclick = () => {
    closeModal();
    $('#project-settings').click();
  };
  $('#variations').onclick = showVariations;
  $$('[data-saved-plan]').forEach(
    (b) =>
      (b.onclick = () => {
        try {
          const entry = catalog().find((e) => e.id === b.dataset.savedPlan);
          const next = M.validateProject(entry?.project);
          const before = snapshot();
          project = next;
          remember(before);
          selected = null;
          setTool('select');
          closeModal();
          fit();
          toast('Plan opened');
        } catch {
          toast('Unable to open the saved plan.');
        }
      }),
  );
};
function switchVariation(next: unknown) {
  save();
  project = M.validateProject(next);
  undoStack = [];
  redoStack = [];
  selected = null;
  draft = null;
  tool = 'select';
  svg.dataset.tool = tool;
  design.reset();
  panel2D(false);
  save();
  closeModal();
  renderAll();
  fit();
  if (viewMode === '3d') viewer?.reset();
}
function showVariations() {
  const entries = relatedVariations(project, catalog());
  const list = entries
    .map(
      (e) =>
        '<button class="menu-option" data-variation-id="' +
        safe(e.id) +
        '" ' +
        (e.id === project.id ? 'disabled' : '') +
        '>' +
        I(e.id === variationRoot(project) ? 'file' : 'copy') +
        '<span><b data-i18n-skip>' +
        safe(e.project.name) +
        '</b><small>' +
        (e.id === project.id
          ? 'Current design'
          : e.id === variationRoot(project)
            ? 'Original design'
            : 'Design variation') +
        '</small></span></button>',
    )
    .join('');
  modal(
    'Design variations',
    '<p>Each variation is a separate saved plan. Changes never modify the original.</p>' +
      list +
      '<div class="field"><label for="variation-name">New variation name</label><input id="variation-name" type="text" maxlength="80" placeholder="E.g. Warm kitchen"></div>',
    '<button id="create-variation" class="button primary">Create variation</button>',
  );
  $('#create-variation').onclick = () => {
    try {
      const next = createVariation(project, M.uid(), fieldControl('#variation-name').value);
      if (entries.some((e) => e.project.name === next.name))
        throw Error('Enter a unique variation name.');
      switchVariation(next);
      toast('Design variation created');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };
  $$('[data-variation-id]').forEach(
    (b) =>
      (b.onclick = () => {
        const entry = entries.find((e) => e.id === b.dataset.variationId);
        if (entry) switchVariation(entry.project);
      }),
  );
}
function savedPlans() {
  const entries = catalog().filter((e) => e.id !== project.id);
  if (!entries.length) return '';
  return (
    '<h3 class="section-title">Saved on this device</h3>' +
    entries
      .map(
        (e) =>
          '<button class="menu-option" data-saved-plan="' +
          safe(e.id) +
          '">' +
          I('file') +
          '<span><b>' +
          safe(e.project?.name || 'Untitled plan') +
          '</b><small>' +
          safe(new Date(e.updatedAt).toLocaleDateString(getLocale())) +
          '</small></span></button>',
      )
      .join('')
  );
}
$('#import-file').addEventListener('change', async (e) => {
  if (!(e.target instanceof HTMLInputElement)) return;
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const p = M.validateProject(JSON.parse(await file.text()));
    modal(
      'Open floor plan?',
      '<p>Open <b>' + safe(p.name) + '</b>? Your existing plan remains saved on this device.</p>',
      '<button class="button subtle" id="backup">Export current</button><button class="button primary" id="confirm-import">Open plan</button>',
    );
    $('#backup').onclick = exportJSON;
    $('#confirm-import').onclick = () => {
      const before = snapshot();
      project = p;
      remember(before);
      selected = null;
      setTool('select');
      closeModal();
      fit();
      toast('Plan imported');
    };
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Unable to import this file.');
  }
  e.target.value = '';
});
const filename = () =>
  project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'floor-plan';
function download(content: string, extension: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = filename() + '.' + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportJSON() {
  download(JSON.stringify(project, null, 2), 'json', 'application/json');
  toast('Editable plan exported');
}
function exportSVG() {
  const b = M.bounds(level()),
    pad = Math.max(800, 32 / camera.s);
  const markup =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    (b.width + pad * 2) / 10 +
    '" height="' +
    (b.height + pad * 2) / 10 +
    '" viewBox="' +
    [b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2].join(' ') +
    '"><title>' +
    safe(project.name) +
    '</title><rect x="' +
    (b.x - pad) +
    '" y="' +
    (b.y - pad) +
    '" width="' +
    (b.width + pad * 2) +
    '" height="' +
    (b.height + pad * 2) +
    '" fill="#f8fafb"/>' +
    themeDrawing(planMarkup({ exporting: true }), 'light') +
    '</svg>';
  download(markup, 'svg', 'image/svg+xml');
  toast('Vector floor plan exported');
}
$('#export-btn').onclick = () => {
  modal(
    'Export floor plan',
    option('ex-json', 'Editable JSON', 'Keep every element and exact dimension', 'file') +
      option(
        'ex-svg',
        'Vector drawing (SVG)',
        'Scalable drawing for sharing or further work',
        'image',
      ) +
      option('ex-print', 'Print / Save PDF', 'Print the current plan from your browser', 'file'),
  );
  $('#ex-json').onclick = () => {
    exportJSON();
    closeModal();
  };
  $('#ex-svg').onclick = () => {
    exportSVG();
    closeModal();
  };
  $('#ex-print').onclick = () => {
    closeModal(true);
    setView('2d');
    fit();
    window.print();
  };
};
$('#help-btn').onclick = async () => {
  const { helpBody } = await import('./ui/help.mjs');
  modal('Help', helpBody(safe), '<button id="help-close" class="button primary">Got it</button>');
};
$$('[data-open-licences]').forEach(
  (b) =>
    (b.onclick = async () => {
      const { licencesBody } = await import('./ui/licences.mjs');
      modal(
        'Licences and credits',
        licencesBody(safe),
        '<button id="help-close" class="button primary">Done</button>',
      );
    }),
);
document.addEventListener('click', (e) => {
  if (eventElement(e)?.closest<HTMLElement>('#help-close')) closeModal();
});
// The selected element moves into the area its panel leaves free, and the view
// returns when the panel closes unless the person moved it in the meantime.
let restingCamera: typeof camera | null = null,
  framedCamera: typeof camera | null = null,
  flying = false,
  cameraTween = 0;
function flyCamera(to: typeof camera) {
  cancelAnimationFrame(cameraTween);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Object.assign(camera, to);
    renderCanvas();
    return;
  }
  const from = { ...camera },
    start = performance.now();
  flying = true;
  let expected = { ...camera };
  const tick = (now: number) => {
    flying = false;
    // Any other camera change (pan, pinch, fit) takes over immediately.
    if (camera.x !== expected.x || camera.y !== expected.y || camera.s !== expected.s) return;
    const p = Math.min(1, Math.max(0, (now - start) / 600)),
      k = 1 - Math.pow(1 - p, 4),
      s = from.s + (to.s - from.s) * k;
    Object.assign(
      camera,
      p === 1 ? to : { s, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k },
    );
    expected = { ...camera };
    canvasFrames.schedule();
    flying = p < 1;
    if (flying) cameraTween = requestAnimationFrame(tick);
  };
  cameraTween = requestAnimationFrame(tick);
}
function framePlanSelection(framed: boolean) {
  const same = (a: typeof camera | null, b: typeof camera) =>
    !!a && a.x === b.x && a.y === b.y && a.s === b.s;
  const untouched = flying || same(framedCamera, camera);
  if (!framed) {
    if (restingCamera && untouched && viewMode === '2d') flyCamera(restingCamera);
    restingCamera = framedCamera = null;
    return;
  }
  const obj = current(),
    node = obj && svg.querySelector('[data-id="' + CSS.escape(obj.id) + '"]');
  if (!node || drag) return;
  const box = svg.getBoundingClientRect(),
    safe = canvasControlBounds(svg),
    r = node.getBoundingClientRect(),
    pad = 28;
  const shift = (from: number, to: number, min: number, max: number) =>
    to - from > max - min - 2 * pad
      ? (min + max - from - to) / 2
      : from < min + pad
        ? min + pad - from
        : to > max - pad
          ? max - pad - to
          : 0;
  const dx = shift(r.left, r.right, safe.left, safe.right),
    dy = shift(r.top, r.bottom, safe.top, safe.bottom);
  if (!box.width || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return;
  if (!restingCamera || !untouched) restingCamera = { ...camera };
  framedCamera = { ...camera, x: camera.x - dx / camera.s, y: camera.y - dy / camera.s };
  flyCamera(framedCamera);
}
document.addEventListener('planner:frame-selection', (event) => {
  const { view, framed } = (event as CustomEvent<{ view: 'plan' | 'three'; framed: boolean }>)
    .detail;
  requestAnimationFrame(() => {
    if (view === 'three') viewer?.setInspectorFocus(framed);
    else framePlanSelection(framed);
  });
});
installPropertyPills({ icon: I, planSliders, designSliders });
installStudioControls(I);
installPanelFocus($('#app'));
installSlidingSegments($('#app'));
installDockLens($('#mobile-dock'));
$('#project-menu-save').onclick = () => {
  save();
  $('#mobile-menu-close').click();
  toast('Saved locally');
};
// Fit the first frame synchronously; otherwise a late ResizeObserver can replace
// scale-dependent SVG nodes during the first pan after a reload.
svg.dataset.tool = tool;
oldSize = size();
initialized = true;
fit();
applyAppearance();
renderAll();
save();
installLocalization(() => {
  for (const key of Object.keys(layerKeys) as PlanPart[]) delete layerKeys[key];
  renderAll();
});
window.addEventListener('beforeprint', () => {
  if (viewMode === '2d') svg.innerHTML = themeDrawing(planMarkup({ exporting: true }), 'light');
});
window.addEventListener('afterprint', () => renderCanvas());
try {
  if (localStorage.getItem('custom-home.view.v1') === '3d') setView('3d');
} catch {}
