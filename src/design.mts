import type {
  Level,
  Unit,
  Room,
  Furniture,
  Opening,
  Product,
  FloorFinish,
  WallSide,
  Point,
} from './domain/domain-types';
import type { SheetLevel } from './ui/mobile-layout.mjs';
export type SelectionKind =
  | 'furniture'
  | 'wall'
  | 'floor'
  | 'column'
  | 'window'
  | 'door'
  | 'cutout';
export interface Selection {
  kind: SelectionKind;
  id: string;
  side?: WallSide;
  ids?: string[];
  additive?: boolean;
}
export type TransformMode = 'move' | 'rotate' | 'resize' | 'elevation';
export interface DesignViewer {
  setRoomFocus(id: string | null, options?: { frame?: boolean }): void;
  focusSelection(options?: { frame?: boolean; markNew?: boolean }): boolean | undefined;
  placementAnchor(): Point | null | undefined;
  setTransformMode(mode: TransformMode, lock?: boolean): void;
  highlight(selection: Selection | null): void;
  setGuides(enabled: boolean): void;
}
interface DesignOptions {
  level: () => Level;
  unit: () => Unit;
  mutate: (fn: () => unknown) => boolean;
  viewer: () => DesignViewer | null;
  /** Offers a one-tap Undo when the message reports a destructive change. */
  toast: (message: string, undo?: boolean) => void;
  projectProperties: () => string;
  updateProjectField: (key: string, raw: string, canonical?: number) => boolean | void;
  updateProjectToggle: (key: string) => void;
  grid: () => number;
  snap: () => boolean;
}
type FurniturePatch = Partial<Furniture> & { id: string };
function required<T extends Element = HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw Error('Missing design element ' + selector);
  return el;
}
function valueControl(selector: string) {
  const el = required(selector);
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement))
    throw Error('Missing value control ' + selector);
  return el;
}
function eventElement(e: Event) {
  return e.target instanceof Element ? e.target : null;
}
function changed<T extends object>(before: T, after: Partial<T>) {
  return (Object.keys(after) as (keyof T)[]).some((k) => before[k] !== after[k]);
}
import { moduleFamily, moduleProducts, extendModule, countertopForRun } from './domain/modular.mjs';
import { getLocale, originalText } from './i18n/i18n.mjs';
import {
  groupIds,
  toggleIds,
  selectedFurniture,
  translationPatches,
  rotationPatches,
  alignmentPatches,
  roomContains,
  planarBounds,
} from './domain/precision-design.mjs';
import { sheetAction } from './ui/window-chrome.mjs';
import { bindSheetGrip, sheetLevel, isCompactLayout } from './ui/mobile-layout.mjs';
import * as F from './domain/furniture.mjs';
import { furnitureThumbnail } from './rendering/furniture-view.mjs';
import { dimensionFieldMarkup, patchProperties, previewDimension } from './ui/dimensions.mjs';
import { previewData } from './ui/inspector-editor.mjs';
import { cancelDismiss, dismissWithMotion } from './ui/motion.mjs';
import * as M from './domain/model.mjs';
import * as I from './domain/interior.mjs';
import { materialCanvas } from './rendering/textures.mjs';
const COLORS = [
  '#f5f2e9',
  '#e9e6db',
  '#ded6c7',
  '#c7b7a3',
  '#b5b4ae',
  '#9da991',
  '#658471',
  '#829fb6',
  '#49677c',
  '#bf8e78',
  '#9b6656',
  '#434343',
];
/** Contextual 3D inspector; each completed change is one undoable project mutation. */
export function createDesign({
  level,
  unit,
  mutate,
  viewer,
  toast,
  projectProperties,
  updateProjectField,
  updateProjectToggle,
  grid,
  snap,
}: DesignOptions) {
  const $ = required,
    panel = $('#design-inspector'),
    props = $('#design-properties'),
    view = $('#view3d'),
    catalogPanel = $('.object-panel'),
    catalogProps = $('#object-catalog');
  const esc = (v: unknown) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) =>
        (
          ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }) as Record<
            string,
            string
          >
        )[c],
    );
  let selection: Selection | null = null,
    lastKey = '',
    catalogOpen = false,
    query = '',
    category = 'All',
    catalogKey = '',
    previewProduct = '',
    categoryKey = '',
    transformMode: TransformMode = 'move',
    proportional = false,
    pendingReveal: string | null = null,
    precisionOpen = false,
    multiMode = false,
    guides = true,
    roomFocusId = '',
    pickerKey = '';
  const section = (name: string, body: string) =>
    '<div class="property-section" data-editor-section="' +
    esc(name) +
    '"><h3 class="section-title">' +
    name +
    '</h3>' +
    body +
    '</div>';
  const desc = (t: string) => '<p class="property-description">' + esc(t) + '</p>';
  const field = (
    id: string,
    label: string,
    value: unknown,
    type = 'number',
    canonical: number | null = null,
    bounds: { extent?: { min: number; max: number }; notes?: [string, string] } = {},
  ) => {
    const angle = canonical === null;
    return dimensionFieldMarkup({
      id,
      label: label.replace(/ \(°\)$/, ''),
      key: id,
      display: value,
      value: canonical ?? Number(value),
      unit: unit(),
      level: level(),
      obj: selection ? M.findElement(level(), selection.id) : null,
      grid: grid(),
      snap: snap(),
      angle,
      suffix: angle ? '°' : M.unitName(unit()),
      type,
      inputStep: 'any',
      ...bounds,
      lockedReason: items().some((o) => o.locked)
        ? 'Locked in place. Unlock it to change it.'
        : undefined,
    });
  };
  const sel = (id: string, label: string, value: unknown, options: string[][]) =>
    '<div class="field"><label for="' +
    id +
    '">' +
    label +
    '</label><select id="' +
    id +
    '">' +
    options
      .map(
        ([v, t]) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (v === value ? 'selected' : '') +
          '>' +
          esc(t) +
          '</option>',
      )
      .join('') +
    '</select></div>';
  const btn = (id: string, label: string, cls = 'primary') =>
    '<button id="' + id + '" class="button full ' + cls + '">' + label + '</button>';
  const dim = (id: string, label: string, v: number) =>
    field(id, label, M.editableDistance(v, unit()), 'number', v);
  /** Position sliders travel between the walls on either side of an object. */
  const placement = (o: Furniture, axis: 'x' | 'y') => {
    const label = axis === 'x' ? 'Centre X' : 'Centre Y',
      extent = F.roomSpan(rooms(), o, axis);
    return field(
      'furniture-' + axis,
      label,
      M.editableDistance(o[axis], unit()),
      'number',
      o[axis],
      extent
        ? {
            extent,
            notes:
              axis === 'x'
                ? ['Against left wall', 'Against right wall']
                : ['Against top wall', 'Against bottom wall'],
          }
        : {},
    );
  };
  const number = (raw: string) => {
    if (!raw.trim() || !Number.isFinite(Number(raw)))
      throw Error('Enter valid numbers for all dimensions.');
    return Number(raw);
  };
  const getDim = (raw: string, canonical?: number) =>
    canonical ?? M.parseEditableDistance(number(raw), unit());
  let roomCacheKey = '',
    roomCache: Room[] = [];
  const rooms = () => {
    const l = level(),
      k = JSON.stringify([l.walls.map((w) => [w.id, w.a, w.b, w.thickness]), l.labels]);
    if (k !== roomCacheKey) {
      roomCacheKey = k;
      roomCache = I.detectRooms(l);
    }
    return roomCache;
  };
  const thumbCache = new Map<string, string>();
  function thumbnail(material: string, color: string) {
    const k = material + color;
    if (!thumbCache.has(k)) {
      if (thumbCache.size > 100) thumbCache.clear();
      thumbCache.set(k, materialCanvas({ material, color }, { size: 96 }).toDataURL());
    }
    return thumbCache.get(k);
  }
  function materials(id: string, items: string[][], current: string, color: string) {
    return (
      '<div class="swatch-grid" role="group" aria-label="Material">' +
      items
        .map(
          ([k, name, c]) =>
            '<button type="button" class="material-swatch" data-material="' +
            k +
            '" data-target="' +
            id +
            '" aria-label="' +
            esc(name) +
            '" title="' +
            esc(name) +
            '" aria-pressed="' +
            (k === current) +
            '"><img alt="" src="' +
            thumbnail(k, c ?? color) +
            '"></button>',
        )
        .join('') +
      '</div><p class="swatch-selection">' +
      esc(items.find(([k]) => k === current)?.[1] ?? current) +
      '</p>'
    );
  }
  function colors(id: string, color: string) {
    return (
      '<div class="swatch-grid color-grid" role="group" aria-label="Color">' +
      COLORS.map(
        (c) =>
          '<button type="button" class="color-swatch" data-color="' +
          c +
          '" data-target="' +
          id +
          '" style="background:' +
          c +
          '" aria-label="Color ' +
          c +
          '" title="' +
          c +
          '" aria-pressed="' +
          (c.toLowerCase() === color.toLowerCase()) +
          '"></button>',
      ).join('') +
      '<label class="custom-swatch" title="Custom color" style="background:' +
      color +
      '"><input id="' +
      id +
      '" aria-label="Custom color" type="color" value="' +
      esc(color) +
      '"><span>+</span></label></div><p class="swatch-selection">' +
      esc(color.toUpperCase()) +
      '</p>'
    );
  }
  function open() {
    cancelDismiss(panel);
    cancelDismiss(catalogPanel);
    if (!panel.classList.contains('open')) {
      expand(false);
      if (isCompactLayout() && selection?.kind === 'furniture') {
        // Otherwise the panel returns to the property used last.
        const intent = {
          move: '',
          rotate: 'furniture-rotation',
          resize: 'furniture-width',
          elevation: 'furniture-elevation',
        }[transformMode];
        if (intent) panel.dataset.quickIntent = intent;
      }
    }
    panel.classList.add('open');
    view.classList.add('design-open');
    $('#three-properties').setAttribute('aria-expanded', 'true');
  }
  function setSheet(value: SheetLevel) {
    value = sheetLevel(value);
    panel.dataset.sheet = value;
    const expanded = value === 'expanded',
      collapsed = value === 'collapsed';
    panel.classList.toggle('expanded', expanded);
    panel.classList.toggle('collapsed', collapsed);
    view.classList.toggle('design-expanded', expanded);
    view.classList.toggle('design-collapsed', collapsed);
    sheetAction($('#design-expand'), expanded);
  }
  function expand(value: boolean) {
    setSheet(value ? 'expanded' : 'compact');
  }
  function setCatalogSheet(value: SheetLevel) {
    value = sheetLevel(value);
    catalogPanel.dataset.sheet = value;
    catalogPanel.classList.toggle('expanded', value === 'expanded');
    catalogPanel.classList.toggle('collapsed', value === 'collapsed');
    sheetAction($('#catalog-expand'), value === 'expanded');
  }
  bindSheetGrip(panel, setSheet, () => sheetLevel(panel.dataset.sheet));
  bindSheetGrip(catalogPanel, setCatalogSheet, () => sheetLevel(catalogPanel.dataset.sheet));
  $('#catalog-expand').onclick = () =>
    setCatalogSheet(catalogPanel.classList.contains('expanded') ? 'compact' : 'expanded');
  function close() {
    props.dispatchEvent(new Event('planner:finish-edit'));
    cancelDismiss(panel);
    cancelDismiss(catalogPanel);
    previewProduct = '';
    catalogOpen = false;
    lastKey = '';
    setPrecision(false);
    expand(false);
    panel.classList.remove('open');
    view.classList.remove('design-open');
    $('#three-properties').setAttribute('aria-expanded', 'false');
  }
  const ids = () => (selection?.kind === 'furniture' ? selection.ids || [selection.id] : []);
  const items = () => selectedFurniture(level(), ids());
  function setPrecision(open: boolean) {
    precisionOpen = open;
    $('#precision-panel').hidden = !open;
    $('#precision-toggle').setAttribute('aria-expanded', String(open));
  }
  function clearSelection() {
    close();
    pendingReveal = null;
    selection = null;
    transformMode = 'move';
    render();
  }
  function reset() {
    multiMode = false;
    roomFocusId = '';
    viewer()?.setRoomFocus(null);
    clearSelection();
  }
  function select(kind: SelectionKind, id: string, side: WallSide = 'left', keepPanel = false) {
    props.dispatchEvent(new Event('planner:finish-edit'));
    if (!id) {
      clearSelection();
      return;
    }
    const changed =
      selection?.kind !== kind ||
      selection?.id !== id ||
      (kind === 'wall' && selection?.side !== side);
    if (changed) transformMode = 'move';
    if (changed && !keepPanel) close();
    catalogOpen = false;
    selection = { kind, id, side, ...(kind === 'furniture' ? { ids: groupIds(level(), id) } : {}) };
    if (
      (changed || !panel.classList.contains('open')) &&
      (!keepPanel || !panel.classList.contains('open'))
    )
      open();
    render();
  }
  function selectObjects(list: string[], primary = list.at(-1), keepTools = false) {
    props.dispatchEvent(new Event('planner:finish-edit'));
    if (!list.length) {
      close();
      selection = null;
      transformMode = 'move';
      render();
      return;
    }
    if (!keepTools) close();
    selection = { kind: 'furniture', id: primary ?? list[list.length - 1], ids: list };
    transformMode = 'move';
    if (isCompactLayout() && !precisionOpen) open();
    render();
  }
  function pick(hit: Selection | null) {
    if (!hit) {
      if (!multiMode) clearSelection();
      return;
    }
    if (hit.kind === 'furniture' && (multiMode || hit.additive)) {
      selectObjects(toggleIds(level(), ids(), hit.id), undefined, true);
      return;
    }
    select(hit.kind, hit.id, hit.side);
  }
  function applyPatches(patches: FurniturePatch[]) {
    if (!patches.length) return false;
    const l = level(),
      next = patches.map(({ id, ...patch }) => {
        const o = l.furniture.find((f) => f.id === id);
        const n = o && !o.locked ? F.furniturePatch(o, patch) : null;
        return o && n ? ([o, n] as const) : null;
      });
    if (next.some((n) => !n || !n[1])) {
      toast('Unlock objects before changing their position.');
      return false;
    }
    const updates = next.filter((n) => n !== null);
    if (!updates.some(([o, n]) => changed(o, n))) return false;
    const ok = mutate(() => updates.forEach(([o, n]) => Object.assign(o, n)));
    if (ok) {
      const hits = [...new Set(updates.flatMap(([, n]) => F.collisions(l, n)))];
      if (hits.length) toast('Possible overlap: ' + hits.join(', '));
    }
    return ok;
  }
  function deleteSelection() {
    if (!selection || !['furniture', 'cutout'].includes(selection.kind)) return;
    if (items().some((o) => o.locked)) {
      toast('Unlock selected objects before deleting.');
      return;
    }
    const { id, kind } = selection,
      list = kind === 'furniture' ? ids() : [id];
    clearSelection();
    mutate(() => list.forEach((i) => M.removeElement(level(), i)));
    toast('Deleted ' + list.length + ' ' + (list.length === 1 ? 'object' : 'objects'), true);
  }
  function editElevation(id: string, sill: number, snap = 0) {
    const l = level(),
      next = M.openingElevation(l, id, sill, snap);
    if (!next) {
      toast('Opening must fit within its wall.');
      return false;
    }
    const o = l.openings.find((o) => o.id === id);
    if (!o || Math.abs(o.sill - next.sill) < 0.001) return false;
    return mutate(() => Object.assign(o, next));
  }
  function elevationControls(o: Opening) {
    return (
      dim('opening-sill', 'Height above floor', o.sill) +
      desc('Drag the selected opening vertically in 3D or use its elevation slider.')
    );
  }
  function openingDimensions(o: Opening) {
    return (
      dim('opening-width', 'Width', o.width) +
      dim('opening-height', 'Height', o.height) +
      (o.kind === 'cutout'
        ? sel('opening-shape', 'Shape', o.shape ?? 'rectangle', [
            ['rectangle', 'Rectangle'],
            ['arch', 'Arch'],
          ]) +
          btn('delete-cutout', 'Remove cutout', 'danger') +
          '<p class="design-notice">Design proposal only. Wall removal is not a structural safety assessment.</p>'
        : '')
    );
  }
  function catalogMarkup() {
    const items = F.searchCatalog(query, category);
    const preview = previewProduct ? F.getProduct(previewProduct) : null;
    const previewMarkup = preview
      ? '<section class="catalog-placement-preview"><img alt="" src="' +
        furnitureThumbnail(preview) +
        '"><div><strong>' +
        esc(preview.name) +
        '</strong><small>' +
        M.formatDistance(preview.width, unit()) +
        ' × ' +
        M.formatDistance(preview.depth, unit()) +
        ' × ' +
        M.formatDistance(preview.height, unit()) +
        '</small><small>' +
        esc(F.mountingLabel(preview)) +
        '</small></div></section>'
      : '';
    return (
      '<div class="property-section catalog-tools"><label for="furniture-search">Search objects</label><div class="catalog-search-line"><input id="furniture-search" aria-label="Search objects" type="search" placeholder="Bed, oven, sink…" value="' +
      esc(query) +
      '">' +
      '<button type="button" id="clear-catalog-search" class="button subtle catalog-clear" aria-label="Clear object search" ' +
      (query ? '' : 'hidden') +
      ' >×</button></div><div class="catalog-count" aria-live="polite">' +
      items.length +
      ' ' +
      (items.length === 1 ? 'item' : 'items') +
      '</div></div><div class="furniture-grid">' +
      previewMarkup +
      items
        .map(
          (p) =>
            '<button class="catalog-item" data-product="' +
            p.id +
            '" aria-pressed="' +
            String(previewProduct === p.id) +
            '" title="Add ' +
            esc(p.name) +
            '"><img alt="" loading="lazy" decoding="async" width="288" height="208" src="' +
            furnitureThumbnail(p) +
            '"><strong>' +
            esc(p.name) +
            '</strong><small>' +
            M.formatDistance(p.width, unit()) +
            ' × ' +
            M.formatDistance(p.depth, unit()) +
            '</small></button>',
        )
        .join('') +
      (items.length
        ? ''
        : '<div class="catalog-empty"><p class="property-description">No matching items in ' +
          esc(category) +
          '.</p><button id="catalog-show-all" class="button subtle">Show all objects</button></div>') +
      '</div>'
    );
  }
  function renderCatalog() {
    $<HTMLButtonElement>('#catalog-place').disabled = !previewProduct;
    const key = JSON.stringify([query, category, unit(), getLocale(), previewProduct]);
    if (key !== catalogKey) {
      if (categoryKey !== category) {
        const strip = $('#object-categories');
        let select = strip.querySelector<HTMLSelectElement>('#catalog-category');
        if (!select) {
          strip.innerHTML =
            '<label class="sr-only" for="catalog-category">Object categories</label>' +
            '<select id="catalog-category" aria-label="Object categories">' +
            ['All', ...F.CATEGORIES]
              .map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>')
              .join('') +
            '</select>';
          select = strip.querySelector<HTMLSelectElement>('#catalog-category')!;
        }
        select.value = category;
        categoryKey = category;
      }
      const markup = catalogMarkup(),
        split = markup.indexOf('<div class="furniture-grid">');
      patchProperties($('#catalog-search'), markup.slice(0, split));
      patchProperties(catalogProps, markup.slice(split));
      catalogKey = key;
    }
    catalogPanel.classList.toggle('catalog-open', catalogOpen);
    view.classList.toggle('catalog-visible', catalogOpen);
    $('#furniture-catalog').setAttribute('aria-expanded', String(catalogOpen));
    $('#furniture-catalog').classList.toggle('active', catalogOpen);
  }
  function restoreDeck() {
    if (isCompactLayout() && selection) {
      open();
      render();
    }
  }
  function showCatalog() {
    cancelDismiss(catalogPanel);
    const next = !catalogOpen;
    if (next) {
      close();
      setCatalogSheet('compact');
    }
    catalogOpen = next;
    previewProduct = '';
    renderCatalog();
    if (!next) restoreDeck();
  }
  $('#object-categories').addEventListener('change', (e) => {
    if (!(e.target instanceof HTMLSelectElement)) return;
    category = e.target.value;
    previewProduct = '';
    renderCatalog();
    catalogProps.scrollTop = 0;
  });
  catalogPanel.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.id === 'furniture-search') {
      query = e.target.value;
      previewProduct = '';
      renderCatalog();
      catalogProps.scrollTop = 0;
    }
  });
  catalogPanel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      previewProduct = '';
      catalogOpen = false;
      renderCatalog();
      restoreDeck();
      if (!selection || !isCompactLayout()) $('#furniture-catalog').focus();
    }
  });
  catalogPanel.addEventListener('click', (e) => {
    const b = eventElement(e)?.closest<HTMLElement>('[data-product]');
    if (eventElement(e)?.closest('#catalog-place')) {
      const p = F.getProduct(previewProduct);
      previewProduct = '';
      if (p) addFurniture(p);
    } else if (b) {
      const p = F.getProduct(b.dataset.product ?? '');
      if (p) {
        previewProduct = p.id;
        if (isCompactLayout()) setCatalogSheet('expanded');
        renderCatalog();
        catalogProps.scrollTop = 0;
      }
    } else if (eventElement(e)?.closest<HTMLElement>('#clear-catalog-search,#catalog-show-all')) {
      if (eventElement(e)?.closest<HTMLElement>('#catalog-show-all')) category = 'All';
      query = '';
      renderCatalog();
      $('#furniture-search').focus();
    }
  });
  function addFurniture(product: Product) {
    const l = level(),
      b = M.bounds(l),
      all = rooms(),
      v = viewer(),
      anchor = v?.placementAnchor() ?? { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const pos = F.findPlacement(l, product, all, anchor, snap() ? grid() : 0, { nearView: true });
    const o = { ...F.createFurniture(product, pos.x, pos.y, M.uid()), ...pos };
    close();
    transformMode = 'move';
    selection = { kind: 'furniture', id: o.id };
    pendingReveal = o.id;
    multiMode = false;
    if (
      roomFocusId &&
      !roomContains(
        all.find((r) => r.id === roomFocusId),
        o,
      )
    ) {
      roomFocusId = '';
      v?.setRoomFocus(null);
    }
    if (mutate(() => l.furniture.push(o))) {
      if (isCompactLayout()) open();
      render();
      const hits = F.collisions(l, o);
      toast('Added ' + o.name + (hits.length ? ' · Possible overlap: ' + hits.join(', ') : ''));
    } else pendingReveal = null;
  }
  /** Values follow a handle while it is dragged; releasing commits them. */
  function previewFurniture(id: string, next: Furniture | null) {
    if (selection?.id !== id) return;
    const o = next ?? level().furniture.find((f) => f.id === id);
    if (!o) return;
    for (const key of ['x', 'y', 'width', 'depth', 'height', 'rotation', 'elevation'] as const)
      previewDimension(props, 'furniture-' + key, o[key], unit());
  }
  function showProperty(key: string) {
    if (isCompactLayout())
      panel.dispatchEvent(new CustomEvent('planner:show-property', { detail: key }));
  }
  function unlockSelection() {
    if (items().some((o) => o.locked)) lockSelection();
  }
  function transformFurniture(id: string, patch: Partial<Furniture>) {
    if (selection?.kind !== 'furniture' || !ids().includes(id)) return;
    const o = level().furniture.find((f) => f.id === id),
      selected = items();
    if (!o || selected.some((f) => f.locked)) {
      toast('Unlock selected objects before moving.');
      return;
    }
    if (selected.length > 1) {
      if (patch.rotation !== undefined)
        applyPatches(rotationPatches(selected, patch.rotation - o.rotation));
      else if ('x' in patch || 'y' in patch)
        applyPatches(translationPatches(selected, (patch.x ?? o.x) - o.x, (patch.y ?? o.y) - o.y));
      return;
    }
    applyPatches([{ id, ...patch }]);
  }
  function moveFurniture(id: string, pos: Point) {
    transformFurniture(id, pos);
  }
  function duplicateFurniture() {
    const l = level(),
      selected = items();
    if (!selected.length) return;
    const bounds = planarBounds(selected);
    if (!bounds) return;
    const dx = bounds.right - bounds.left + 100,
      group = selected.length > 1 ? M.uid() : null;
    const copies = selected.map((f) => {
      const copy = { ...f, id: M.uid(), x: f.x + dx };
      delete copy.locked;
      delete copy.groupId;
      if (group) copy.groupId = group;
      return copy;
    });
    if (
      roomFocusId &&
      copies.some(
        (o) =>
          !roomContains(
            rooms().find((r) => r.id === roomFocusId),
            o,
          ),
      )
    ) {
      roomFocusId = '';
      viewer()?.setRoomFocus(null);
    }
    close();
    transformMode = 'move';
    selection = { kind: 'furniture', id: copies[0].id, ids: copies.map((o) => o.id) };
    pendingReveal = copies[0].id;
    if (!mutate(() => l.furniture.push(...copies))) pendingReveal = null;
  }
  function addCutout() {
    const l = level(),
      w = l.walls.find((w) => w.id === selection?.id);
    if (!w) return;
    const next = M.defaultCutout(l, w);
    if (!next) {
      toast('No free space for a cutout on this wall.');
      return;
    }
    close();
    selection = { kind: 'cutout', id: next.id };
    mutate(() => l.openings.push(next));
  }
  function quickSurface(name: RegExp) {
    if (!panel.classList.contains('open')) {
      catalogOpen = false;
      open();
      render();
    }
    if (isCompactLayout()) {
      panel.dataset.quickIntent = name.test('Color') ? 'color' : 'material';
      return;
    }
    const target = [...props.querySelectorAll('.section-title')].find((x) =>
      name.test(originalText(x)),
    );
    target?.scrollIntoView({ block: 'start' });
  }
  $('#design-tabs').addEventListener('click', (event) => {
    const button = eventElement(event)?.closest<HTMLButtonElement>('[data-design-section]');
    if (!button) return;
    const section = button.dataset.designSection;
    panel.dataset.studioTab = section;
    for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-design-section]'))
      tab.setAttribute('aria-pressed', String(tab === button));
    props.parentElement?.scrollTo({ top: 0, behavior: 'auto' });
  });
  function furnitureProperties(o: Furniture) {
    const p = F.getProduct(o.product);
    if (!p) return desc('Unknown catalog product');
    const warning = F.collisions(level(), o),
      maps: Record<string, string> = {
        wood: 'woodgrain',
        fabric: 'weave',
        leather: 'leather',
        metal: 'brushed',
        glass: 'glass',
        stone: 'marble',
        ceramic: 'ceramic',
        plastic: 'plastic',
        paint: 'paint',
      };
    const swatches =
      '<div class="swatch-grid" role="group" aria-label="Furniture material">' +
      Object.entries(F.FURNITURE_MATERIALS)
        .map(
          ([k, name]) =>
            '<button class="material-swatch" data-furniture-material="' +
            k +
            '" title="' +
            name +
            '" aria-label="' +
            name +
            '" aria-pressed="' +
            (o.material === k) +
            '"><img alt="" src="' +
            thumbnail(maps[k], o.color) +
            '"></button>',
        )
        .join('') +
      '</div><p class="swatch-selection">' +
      esc(F.FURNITURE_MATERIALS[o.material]) +
      '</p>';
    return (
      '<div class="studio-object-fields" data-studio-section="transform">' +
      section(
        'Position',
        '<div class="field-row">' +
          placement(o, 'x') +
          placement(o, 'y') +
          '</div>' +
          field('furniture-rotation', 'Rotation (°)', o.rotation) +
          (F.canElevate(o) ? dim('furniture-elevation', 'Elevation', o.elevation) : ''),
      ) +
      section(
        'Dimensions',
        '<div class="field-row">' +
          dim('furniture-width', 'Width', o.width) +
          dim('furniture-depth', 'Depth', o.depth) +
          '</div>' +
          dim('furniture-height', 'Height', o.height),
      ) +
      ('<p class="collision-warning" role="status" ' +
        (warning.length ? '' : 'hidden') +
        '>Possible overlap: ' +
        warning.join(', ') +
        '. Check spacing.</p>') +
      '</div>' +
      (o.locked
        ? '<div data-studio-section="style">'
        : '<div data-studio-section="material">' +
          section('Material', swatches) +
          '</div>' +
          '<div data-studio-section="style">' +
          section('Color', colors('furniture-color', o.color))) +
      '<div class="property-section furniture-summary"><img alt="" src="' +
      furnitureThumbnail(p) +
      '"><div><strong>' +
      esc(F.mountingLabel(p)) +
      '</strong></div></div></div>'
    );
  }

  function editFurniture(patch: Partial<Furniture>) {
    const o = level().furniture.find((f) => f.id === selection?.id);
    if (!o || o.locked || ids().length !== 1)
      throw Error('Unlock or select an individual object to edit it.');
    const next = F.furniturePatch(o, patch);
    if (!next) throw Error('Use a valid position or elevation for this mounting type.');
    if (changed(o, next)) mutate(() => Object.assign(o, next));
  }
  function render() {
    if (selection?.kind === 'furniture') {
      const list = ids().filter((id) => level().furniture.some((o) => o.id === id));
      if (!list.length) {
        selection = null;
        close();
      } else {
        selection.ids = list;
        if (!list.includes(selection.id)) selection.id = list[list.length - 1];
      }
    }
    const selectedRef = selection;
    const current =
      selectedRef?.kind === 'floor'
        ? rooms().find((r) => r.id === selectedRef.id)
        : selectedRef
          ? M.findElement(level(), selectedRef.id)
          : null;
    if (selection && !current) {
      selection = null;
      close();
    }
    const currentName = current && 'name' in current ? current.name : '';
    const currentFurniture =
      current && 'kind' in current && current.kind === 'furniture' ? current : null;
    const selectedItems = items(),
      multiple = selectedItems.length > 1,
      locked = selectedItems.some((o) => o.locked);
    const cue = $<HTMLButtonElement>('#three-selected'),
      del = $('#three-quick-delete'),
      prop = $('#three-properties');
    cue.hidden = !selection;
    cue.disabled = selection?.kind !== 'furniture';
    cue.classList.toggle('locatable', selection?.kind === 'furniture');
    cue.title = selection?.kind === 'furniture' ? 'Locate selected object' : '';
    cue.setAttribute(
      'aria-label',
      selection?.kind === 'furniture'
        ? 'Locate ' + (multiple ? 'selection' : currentName)
        : 'Selected element',
    );
    cue.textContent = selection
      ? (selection.kind === 'furniture'
          ? (multiple ? selectedItems.length + ' objects' : currentName) +
            (locked ? ' · Locked' : '')
          : selection.kind === 'floor'
            ? currentName + ' floor'
            : selection.kind[0].toUpperCase() + selection.kind.slice(1)) + ' selected'
      : '';
    panel.dataset.editorKind = selection?.kind ?? 'project';
    panel.dataset.editorPreview =
      selection && multiple
        ? ''
        : previewData(
            current,
            unit(),
            undefined,
            selection?.kind === 'wall' && current && 'kind' in current && current.kind === 'wall'
              ? I.wallFinish(current, selection.side ?? 'left').color
              : selection?.kind === 'floor'
                ? I.floorFinish(level(), selection.id).color
                : undefined,
          );
    $('#studio-selection-name').dataset.threeKey = selection
      ? selection.kind + ':' + selection.id + ':' + (selection.side ?? '') + ':' + ids().join(',')
      : '';
    $('#studio-selection-name').dataset.three = selection
      ? currentName || selection.kind[0].toUpperCase() + selection.kind.slice(1)
      : '';
    $('#studio-selection-name').dataset.threePlace = currentFurniture
      ? multiple
        ? ''
        : (rooms().find((r) => roomContains(r, { ...currentFurniture, width: 2, depth: 2 }))
            ?.name ?? 'Selected element')
      : selection
        ? 'Selected element'
        : '';
    $('#studio-selection-detail').dataset.three = currentFurniture
      ? M.formatDistance(currentFurniture.width, unit()) +
        ' × ' +
        M.formatDistance(currentFurniture.depth, unit())
      : selection
        ? 'Selected element'
        : '';
    del.hidden = !['furniture', 'cutout'].includes(selection?.kind ?? '') || locked;
    del.setAttribute('aria-label', selection ? 'Delete ' + selection.kind : 'Delete selection');
    const label = selection
      ? (selection.kind === 'furniture'
          ? currentName
          : selection.kind[0].toUpperCase() + selection.kind.slice(1)) + ' properties'
      : 'Project properties';
    $('#three-properties-label').textContent = label;
    prop.setAttribute('aria-label', label);
    renderCatalog();
    const furniture = selection?.kind === 'furniture',
      surface = ['floor', 'wall', 'column'].includes(selection?.kind ?? '');
    view.classList.toggle('has-selection', !!selection);
    $('#quick-module').hidden =
      !furniture || multiple || locked || !moduleFamily(currentFurniture?.product ?? '');
    $('#transform-actions').hidden = false;
    view.classList.toggle('has-transform', furniture && !locked);
    $('#studio-select').setAttribute('aria-pressed', String(!furniture || locked));
    for (const control of document.querySelectorAll<HTMLButtonElement>('[data-transform]')) {
      control.disabled = !furniture || locked;
    }
    $('#quick-duplicate').hidden = !furniture || locked || multiple;
    $('#surface-actions').hidden = !surface;
    $('[data-transform="elevation"]').hidden =
      !furniture || multiple || !currentFurniture || !F.canElevate(currentFurniture);
    $('[data-transform="resize"]').hidden = multiple;
    $('[data-transform="rotate"]').hidden = multiple;
    $('#quick-cutout').hidden = selection?.kind !== 'wall';
    $('#quick-focus-room').hidden = selection?.kind !== 'floor';
    $('#proportional-resize').hidden = transformMode !== 'resize';
    $('#proportional-resize').setAttribute('aria-pressed', String(proportional));
    document
      .querySelectorAll<HTMLElement>('[data-transform]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.transform === transformMode)),
      );
    renderPrecision();
    viewer()?.highlight(selection);
    viewer()?.setTransformMode(transformMode, proportional);
    if (pendingReveal && selection?.id !== pendingReveal) pendingReveal = null;
    if (pendingReveal && viewer()?.focusSelection({ frame: true, markNew: true }))
      pendingReveal = null;

    if (!panel.classList.contains('open')) return;
    const l = level(),
      ref = selection,
      f = ref?.kind === 'furniture' ? l.furniture.find((o) => o.id === ref.id) : null,
      rs = rooms(),
      w = ref?.kind === 'wall' ? l.walls.find((w) => w.id === ref.id) : null,
      r = ref?.kind === 'floor' ? rs.find((r) => r.id === ref.id) : null,
      c = ref?.kind === 'column' ? l.columns.find((c) => c.id === ref.id) : null,
      o =
        ref && ['window', 'cutout', 'door'].includes(ref.kind)
          ? l.openings.find((o) => o.id === ref.id && o.kind === ref.kind)
          : null;
    if (selection && !w && !r && !o && !c && !f) {
      reset();
      return;
    }
    let html = '',
      title = 'Project properties';
    if (f) {
      title = ids().length > 1 ? ids().length + ' objects' : f.name;
      html =
        ids().length > 1
          ? section(
              'Selection',
              desc(
                'Move the selection together or use Precision for alignment, rotation and grouping.',
              ),
            )
          : furnitureProperties(f);
    } else if (r) {
      title = r.name + ' floor';
      const f = I.floorFinish(l, r.id);
      html =
        section(
          'Room area',
          '<div class="stat"><span>Internal floor area</span><strong>' +
            M.formatArea(r.area, unit()) +
            '</strong></div>',
        ) +
        section(
          'Material',
          materials(
            'floor-material',
            Object.entries(I.FLOOR_PRESETS).map(([k, v]) => [k, v.name, v.color]),
            f.material,
            f.color,
          ),
        ) +
        section('Color', colors('floor-color', f.color)) +
        section(
          'Pattern',
          dim('floor-scale', 'Pattern repeat', f.scale) +
            field('floor-rotation', 'Pattern angle (°)', f.rotation),
        );
    } else if (w) {
      title = 'Wall ' + (l.walls.indexOf(w) + 1);
      const f = I.wallFinish(w, selection?.side ?? 'left');
      html =
        section('Wall color', colors('wall-color', f.color)) +
        section(
          'Finish',
          materials('wall-material', Object.entries(I.WALL_PRESETS), f.material, f.color) +
            sel('wall-side', 'Wall face', selection?.side ?? 'left', [
              ['left', 'Face A'],
              ['right', 'Face B'],
            ]) +
            (rs.length
              ? sel('finish-room', 'Copy current finish to room', '', [
                  ['', 'Choose a room'],
                  ...rs.map((r) => [r.id, r.name]),
                ])
              : ''),
        );
      if (isCompactLayout())
        html += section(
          'Dimensions',
          dim('wall-height', 'Height', w.height) + dim('wall-thickness', 'Thickness', w.thickness),
        );
      const openings = l.openings.filter((o) => o.wallId === w.id);
      html += section(
        'Openings',
        btn('new-cutout', '+ Add cutout', 'subtle') +
          openings
            .map(
              (o, i) =>
                '<button class="button full subtle" data-opening="' +
                esc(o.id) +
                '">' +
                o.kind[0].toUpperCase() +
                o.kind.slice(1) +
                ' ' +
                (i + 1) +
                ' · ' +
                M.formatDistance(o.width, unit()) +
                '</button>',
            )
            .join(''),
      );
    } else if (c) {
      title = 'Column ' + (l.columns.indexOf(c) + 1);
      const f = I.columnFinish(c);
      html =
        section('Column color', colors('column-color', f.color)) +
        section(
          'Finish',
          materials('column-material', Object.entries(I.WALL_PRESETS), f.material, f.color),
        ) +
        section(
          'Dimensions',
          dim('column-width', 'Width', c.width) +
            dim('column-depth', 'Depth', c.depth) +
            dim('column-height', 'Height', c.height),
        );
    } else if (o) {
      title = o.kind === 'cutout' ? 'Wall cutout' : o.kind === 'door' ? 'Door' : 'Window';
      html =
        (o.kind !== 'door' ? section('Elevation', elevationControls(o)) : '') +
        section('Dimensions', openingDimensions(o)) +
        section('Position', dim('opening-offset', 'Centre from wall start', o.offset));
    } else {
      html = projectProperties();
    }
    $('#design-title').textContent = title;
    const product = f && F.getProduct(f.product);
    const thumbnail = $<HTMLImageElement>('#design-thumb');
    thumbnail.hidden = !product;
    if (product) thumbnail.src = furnitureThumbnail(product);
    $('#studio-design-subtitle').textContent = product
      ? F.mountingLabel(product)
      : selection
        ? 'Selected element'
        : '';
    $('#design-tabs').hidden = !product;
    const k = level().id + '|' + (selection ? selection.kind + '|' + selection.id : 'project');
    props.dataset.editContext = k + '|' + (selection?.side ?? '') + '|' + ids().join(',');
    const settings = panel.querySelector<HTMLElement>('.measurement-settings');
    if (settings) settings.hidden = !!selection;
    if (k === lastKey) patchProperties(props, html);
    else {
      props.innerHTML = html;
      panel.dataset.studioTab = 'transform';
      for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-design-section]'))
        tab.setAttribute('aria-pressed', String(tab.dataset.designSection === 'transform'));
      if (props.parentElement) props.parentElement.scrollTop = 0;
      lastKey = k;
    }
  }
  function finish(patch: Partial<FloorFinish>) {
    if (!selection) return;
    const l = level(),
      id = selection.id,
      kind = selection.kind,
      side = selection.side ?? 'left';
    if (kind === 'furniture') {
      editFurniture(patch);
    } else if (kind === 'floor') {
      const f = { ...I.floorFinish(l, id), ...patch };
      if (!I.validFloorFinish(f)) throw Error('Pattern repeat must be between 50 and 10,000 mm.');
      if (JSON.stringify(f) !== JSON.stringify(I.floorFinish(l, id)))
        mutate(() => I.setFloorFinish(l, id, f));
    } else if (kind === 'wall') {
      const w = l.walls.find((w) => w.id === id);
      if (!w) return;
      const f = { ...I.wallFinish(w, selection?.side ?? 'left'), ...patch };
      if (JSON.stringify(f) !== JSON.stringify(I.wallFinish(w, selection?.side ?? 'left')))
        mutate(() => I.setWallFinish(w, side, f));
    } else if (kind === 'column') {
      const c = l.columns.find((c) => c.id === id);
      if (!c) return;
      const f = { ...I.columnFinish(c), ...patch };
      if (JSON.stringify(f) !== JSON.stringify(I.columnFinish(c)))
        mutate(() => I.setColumnFinish(c, f));
    }
  }
  function editOpening(patch: Partial<Opening>) {
    const l = level(),
      o = l.openings.find((o) => o.id === selection?.id);
    if (!o) return;
    const next = M.resizedOpening(l, o.id, patch);
    if (!next) throw Error('Opening must fit within the wall without overlapping another opening.');
    if (changed(o, next)) mutate(() => Object.assign(o, next));
  }
  function updateProperty(
    target: HTMLInputElement | HTMLSelectElement,
    raw = target.value,
    canonical?: number,
  ) {
    const id = target.id;
    try {
      if (target.dataset.field) {
        return updateProjectField(target.dataset.field, raw, canonical);
      }
      if (id === 'furniture-rotation') editFurniture({ rotation: number(raw) });
      else if (/^furniture-(x|y|elevation|width|depth|height)$/.test(id))
        editFurniture({ [id.split('-')[1]]: getDim(raw, canonical) });
      else if (id === 'wall-side') {
        if (selection && (raw === 'left' || raw === 'right')) selection.side = raw;
        render();
      } else if (id === 'finish-room') {
        const l = level(),
          r = rooms().find((r) => r.id === raw),
          w = l.walls.find((w) => w.id === selection?.id);
        if (r && w)
          mutate(() =>
            r.walls.forEach(({ wallId, side }) => {
              const dest = l.walls.find((w) => w.id === wallId);
              if (dest) I.setWallFinish(dest, side, I.wallFinish(w, selection?.side ?? 'left'));
            }),
          );
      } else if (id === 'opening-sill') editOpening({ sill: getDim(raw, canonical) });
      else if (['wall-color', 'floor-color', 'column-color', 'furniture-color'].includes(id))
        finish({ color: raw });
      else if (id === 'floor-scale') finish({ scale: getDim(raw, canonical) });
      else if (id === 'floor-rotation') finish({ rotation: number(raw) });
      else if (['opening-width', 'opening-height', 'opening-offset'].includes(id))
        editOpening({ [id.split('-')[1]]: getDim(raw, canonical) });
      else if (id === 'opening-shape') editOpening({ shape: raw });
      else if (['wall-height', 'wall-thickness'].includes(id)) {
        const l = level(),
          w = l.walls.find((v) => v.id === selection?.id);
        if (!w) return;
        const next = M.resizedWall(l, w, id.split('-')[1], getDim(raw, canonical));
        if (!next)
          throw Error('Wall cannot resize without breaking a connection or overlapping geometry.');
        if (changed(w, next.wall))
          mutate(() => {
            Object.assign(w, next.wall);
            l.openings = next.openings;
          });
      } else if (['column-width', 'column-depth', 'column-height'].includes(id)) {
        const c = level().columns.find((c) => c.id === selection?.id),
          key = id.split('-')[1];
        if (!c) return;
        const next = M.resizedColumn(c, { [key]: getDim(raw, canonical) }, level());
        if (!next)
          throw Error(
            'Column cannot resize without breaking a connection or overlapping geometry.',
          );
        if (changed(c, next)) mutate(() => Object.assign(c, next));
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
      render();
      return false;
    }
    return true;
  }
  props.addEventListener('change', (e) => {
    if (
      !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) ||
      e.target.hasAttribute('data-dimension') ||
      e.target.hasAttribute('data-range-for')
    )
      return;
    updateProperty(e.target);
  });
  props.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && eventElement(e)?.matches('input[type=number]')) {
      e.preventDefault();
      (eventElement(e) as HTMLElement)?.blur();
    }
  });
  props.addEventListener('click', (e) => {
    const b = eventElement(e)?.closest<HTMLElement>('button');
    if (!b) return;
    const id = b.id;
    if (b.dataset.toggle) {
      updateProjectToggle(b.dataset.toggle);
      return;
    }
    try {
      const l = level();
      if (b.dataset.furnitureMaterial) {
        editFurniture({ material: b.dataset.furnitureMaterial });
        return;
      }
      if (id === 'duplicate-furniture') {
        duplicateFurniture();
        return;
      }
      if (id === 'delete-furniture') {
        deleteSelection();
        return;
      }
      if (b.dataset.material && selection) {
        const k = b.dataset.material;
        if (selection.kind === 'floor') {
          if (I.floorFinish(l, selection.id).material === k) return;
          const preset = I.FLOOR_PRESETS[k as keyof typeof I.FLOOR_PRESETS];
          if (preset) finish({ material: k, color: preset.color, scale: preset.scale });
        } else finish({ material: k });
        return;
      }
      if (b.dataset.color) {
        finish({ color: b.dataset.color });
        return;
      }
      if (b.dataset.opening) {
        const op = l.openings.find((o) => o.id === b.dataset.opening);
        if (op) select(op.kind, op.id, undefined, true);
        return;
      }
      if (id === 'new-cutout') {
        addCutout();
        return;
      }
      if (id === 'delete-cutout') deleteSelection();
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
      render();
    }
  });
  function focusRoom(id?: string) {
    const r = rooms().find((r) => r.id === id);
    roomFocusId = r?.id || '';
    selection = null;
    transformMode = 'move';
    viewer()?.setRoomFocus(roomFocusId || null, { frame: true });
    setPrecision(false);
    render();
  }
  function renderPrecision() {
    const rs = rooms(),
      r = rs.find((r) => r.id === roomFocusId);
    if (roomFocusId && !r) {
      roomFocusId = '';
      viewer()?.setRoomFocus(null);
    }
    const list = level().furniture.filter((o) => !r || roomContains(r, o)),
      selected = items(),
      locked = selected.some((o) => o.locked);
    const key = JSON.stringify([
      rs.map((r) => [r.id, r.name]),
      list.map((o) => [o.id, o.name, o.locked]),
      roomFocusId,
    ]);
    if (key !== pickerKey) {
      $('#precision-room').innerHTML =
        '<option value="">All rooms</option>' +
        rs
          .map(
            (r, i) =>
              '<option value="' + esc(r.id) + '">' + esc(r.name || 'Room ' + (i + 1)) + '</option>',
          )
          .join('');
      $('#precision-object').innerHTML =
        '<option value="">Choose an object</option>' +
        list
          .map(
            (o, i) =>
              '<option value="' +
              esc(o.id) +
              '">' +
              esc(o.name + ' · ' + (i + 1) + (o.locked ? ' (locked)' : '')) +
              '</option>',
          )
          .join('');
      pickerKey = key;
    }
    valueControl('#precision-room').value = roomFocusId;
    valueControl('#precision-object').value = '';
    $('#room-exit').hidden = !roomFocusId;
    $('#precision-toggle').textContent = multiMode ? 'Multi-select' : 'Precision';
    $('#precision-multi').setAttribute('aria-pressed', String(multiMode));
    $('#precision-guides').setAttribute('aria-pressed', String(guides));
    $('#precision-selected-tools').hidden = !selected.length;
    $('#precision-lock').textContent = locked ? 'Unlock' : 'Lock';
    $<HTMLButtonElement>('#precision-group').disabled = selected.length < 2 || locked;
    $<HTMLButtonElement>('#precision-ungroup').disabled =
      !selected.some((o) => o.groupId) || locked;
    $('#precision-align').hidden = selected.length < 2;
    document
      .querySelectorAll<HTMLButtonElement>('[data-nudge],[data-turn],[data-align]')
      .forEach((b) => (b.disabled = locked || !selected.length));
    const host = selected.length === 1 && !locked ? selected[0] : null,
      family = moduleFamily(host?.product ?? '');
    $('#module-tools').hidden = !family;
    $('#module-countertop').hidden =
      selected.length < 2 || locked || selected.some((o) => moduleFamily(o.product) !== 'base');
    if (family && host) {
      const el = valueControl('#module-product'),
        key = host.product;
      if (el.dataset.host !== key) {
        el.dataset.host = key;
        el.innerHTML = moduleProducts(host.product)
          .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>')
          .join('');
        el.value = host.product;
      }
    }
    $('#precision-step').textContent = 'Nudge ' + M.formatDistance(M.moveStep(unit()), unit());
    viewer()?.setGuides(guides);
  }
  function extend(side: string) {
    const l = level(),
      host = items()[0];
    if (!host || items().length !== 1) return;
    const o = extendModule(l, host, valueControl('#module-product').value, side, M.uid());
    if (!o) {
      toast('No clear space to extend this module.');
      return;
    }
    selection = { kind: 'furniture', id: o.id, ids: [o.id] };
    transformMode = 'move';
    pendingReveal = o.id;
    if (!mutate(() => l.furniture.push(o))) pendingReveal = null;
  }
  $('#module-countertop').onclick = () => {
    const l = level(),
      list = items(),
      o = countertopForRun(l, list, M.uid());
    if (!o) {
      toast('Select a connected, level cabinet run with clear space above.');
      return;
    }
    selection = { kind: 'furniture', id: o.id, ids: [o.id] };
    transformMode = 'move';
    pendingReveal = o.id;
    if (!mutate(() => l.furniture.push(o))) pendingReveal = null;
  };
  $('#module-left').onclick = () => extend('left');
  $('#module-right').onclick = () => extend('right');
  $('#quick-module').onclick = () => {
    close();
    setPrecision(true);
    renderPrecision();
    $('#module-tools').scrollIntoView({ block: 'nearest' });
  };
  function lockSelection() {
    const list = items(),
      locked = list.some((o) => o.locked);
    if (list.length)
      mutate(() =>
        list.forEach((o) => {
          if (locked) delete o.locked;
          else o.locked = true;
        }),
      );
  }
  function groupSelection() {
    const list = items();
    if (list.length < 2 || list.some((o) => o.locked)) return;
    const id = M.uid();
    mutate(() => list.forEach((o) => (o.groupId = id)));
    multiMode = false;
    render();
  }
  function ungroupSelection() {
    const list = items();
    if (list.some((o) => o.locked)) return;
    const groups = new Set(list.map((o) => o.groupId).filter(Boolean));
    if (groups.size)
      mutate(() =>
        level().furniture.forEach((o) => {
          if (groups.has(o.groupId)) delete o.groupId;
        }),
      );
  }
  $('#precision-toggle').onclick = () => {
    const next = !precisionOpen;
    if (next) {
      close();
      renderCatalog();
    }
    setPrecision(next);
    renderPrecision();
    if (!next) restoreDeck();
  };
  $('#precision-close').onclick = () => {
    setPrecision(false);
    restoreDeck();
  };
  $('#precision-done').onclick = () => $('#precision-close').click();
  $('#precision-guides').onclick = () => {
    guides = !guides;
    renderPrecision();
  };
  $('#precision-multi').onclick = () => {
    multiMode = !multiMode;
    renderPrecision();
    toast(
      multiMode
        ? 'Tap objects to select multiple · drag selected objects to move'
        : 'Multi-select off',
    );
  };
  $('#precision-lock').onclick = lockSelection;
  $('#precision-group').onclick = groupSelection;
  $('#precision-ungroup').onclick = ungroupSelection;
  $('#precision-room').onchange = (e) => {
    if (e.target instanceof HTMLSelectElement) focusRoom(e.target.value);
  };
  $('#room-exit').onclick = () => focusRoom('');
  $('#precision-object').onchange = (e) => {
    if (!(e.target instanceof HTMLSelectElement) || !e.target.value) return;
    const id = e.target.value;
    if (multiMode) selectObjects(toggleIds(level(), ids(), id), undefined, true);
    else {
      select('furniture', id);
      viewer()?.focusSelection({ frame: true });
    }
  };
  $('#precision-panel').addEventListener('click', (e) => {
    const b = eventElement(e)?.closest<HTMLElement>('button');
    if (!b) return;
    const list = items();
    if (b.dataset.align)
      applyPatches(
        alignmentPatches(list, b.dataset.align as Parameters<typeof alignmentPatches>[1]),
      );
    if (b.dataset.turn) applyPatches(rotationPatches(list, Number(b.dataset.turn)));
    if (b.dataset.nudge) {
      const [x, y] = b.dataset.nudge.split(',').map(Number),
        step = M.moveStep(unit());
      applyPatches(translationPatches(list, x * step, y * step));
    }
  });
  function keyboard(e: KeyboardEvent) {
    if (
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) ||
      !items().length ||
      eventElement(e)?.closest<HTMLElement>('button, input, select, textarea')
    )
      return false;
    const step = M.moveStep(unit()) * (e.shiftKey ? 10 : 1),
      x = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0,
      y = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    applyPatches(translationPatches(items(), x * step, y * step));
    return true;
  }
  $('#design-expand').onclick = () => expand(!panel.classList.contains('expanded'));
  $('#quick-duplicate').onclick = duplicateFurniture;
  $('#quick-cutout').onclick = addCutout;
  $('#quick-focus-room').onclick = () => focusRoom(selection?.id);
  $('#quick-material').onclick = () => quickSurface(/material|finish/i);
  $('#quick-color').onclick = () => quickSurface(/color/i);
  document.querySelectorAll<HTMLElement>('[data-transform]').forEach(
    (b) =>
      (b.onclick = () => {
        if (selection?.kind !== 'furniture' || items().some((o) => o.locked)) return;
        const mode = b.dataset.transform;
        if (mode === 'move' || mode === 'rotate' || mode === 'resize' || mode === 'elevation')
          transformMode = mode;
        if (isCompactLayout()) {
          open();
          panel.dataset.quickIntent =
            mode === 'rotate'
              ? 'furniture-rotation'
              : mode === 'resize'
                ? 'furniture-width'
                : mode === 'elevation'
                  ? 'furniture-elevation'
                  : 'furniture-x';
        } else close();
        render();
      }),
  );
  panel.addEventListener('planner:deck-tool', (event) => {
    const { transform } = (event as CustomEvent<{ transform: string }>).detail;
    if (selection?.kind !== 'furniture' || items().some((o) => o.locked)) return;
    if (
      transform === 'move' ||
      transform === 'rotate' ||
      transform === 'resize' ||
      transform === 'elevation'
    ) {
      transformMode = transform;
      render();
    }
  });
  $('#proportional-resize').onclick = () => {
    proportional = !proportional;
    render();
  };
  $('#design-close').onclick = (event) => {
    const dismiss = () => {
      close();
      render();
    };
    if (event.isTrusted) dismissWithMotion(panel, dismiss);
    else dismiss();
  };
  $('#three-quick-delete').onclick = deleteSelection;
  $('#three-selected').onclick = () => viewer()?.focusSelection({ frame: true });
  $('#furniture-catalog').onclick = showCatalog;
  $('#catalog-close').onclick = (event) => {
    const dismiss = () => {
      previewProduct = '';
      catalogOpen = false;
      renderCatalog();
      restoreDeck();
      if (!selection || !isCompactLayout()) $('#furniture-catalog').focus();
    };
    cancelDismiss(catalogPanel);
    if (event.isTrusted) dismissWithMotion(catalogPanel, dismiss);
    else dismiss();
  };
  function showProperties() {
    if (panel.classList.contains('open')) {
      close();
      render();
      return;
    }
    catalogOpen = false;
    open();
    render();
  }
  function dismiss() {
    if (precisionOpen) {
      setPrecision(false);
      restoreDeck();
      return;
    }
    if (catalogOpen) {
      previewProduct = '';
      catalogOpen = false;
      renderCatalog();
      restoreDeck();
      if (!selection || !isCompactLayout()) $('#furniture-catalog').focus();
      return;
    }
    if (panel.classList.contains('open')) {
      close();
      render();
      $('#three-properties').focus();
      return;
    }
    if (selection) clearSelection();
    else if (roomFocusId) focusRoom('');
    else reset();
  }
  return {
    render,
    pick,
    clearSelection,
    close,
    reset,
    dismiss,
    editElevation,
    showProperties,
    moveFurniture,
    transformFurniture,
    previewFurniture,
    showProperty,
    unlockSelection,
    keyboard,
    updateProperty,
  };
}
