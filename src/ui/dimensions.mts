import type { Level, PlanElement, Unit } from '../domain/domain-types';
interface SliderRange {
  min: number;
  max: number;
  step: number;
}
interface SliderOptions {
  grid?: number;
  snap?: boolean;
  angle?: boolean;
  unit?: Unit;
  /** Canonical limits of the surroundings, such as the room around an object. */
  extent?: { min: number; max: number };
}
interface MarkupOptions extends SliderOptions {
  id: string;
  label: string;
  key: string;
  value: number;
  unit: Unit;
  level: Level;
  obj?: PlanElement | null;
}
interface BindingOptions {
  begin: () => void;
  end: () => void;
  cancel?: () => void;
  unit: () => Unit;
  render: () => void;
  commit: (field: HTMLInputElement, raw: string, canonical?: number) => boolean | void;
  /** A pointer is dragging this slider (null once released). Presentation only. */
  scrubbing?: (field: HTMLInputElement | null) => void;
}
import { MIN_OBJECT_SIZE, MAX_OBJECT_SIZE } from '../rendering/object-transform.mjs';
import { clearWallSpan } from '../domain/room-measurements.mjs';
import { wallConnections, openingBounds, columnContacts } from '../domain/precision.mjs';
import * as M from '../domain/model.mjs';
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      (
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }) as Record<
          string,
          string
        >
      )[c],
  );
/** Slider limits in canonical millimetres (or degrees). Exact input remains unrestricted
 * except for the model's existing validation. Opening sliders cannot cross a neighbour. */
export function dimensionRange(
  key: string,
  value: number,
  level: Level,
  obj?: PlanElement | null,
  { angle = false, unit = 'metric', extent }: SliderOptions = {},
): SliderRange {
  key = key.replace(/^(opening|column|furniture|wall)-/, '');
  let min = 1,
    max = Math.max(5000, Math.ceil((value * 1.5) / 1000) * 1000),
    step = M.moveStep(unit);
  if (angle) {
    // Rotations are stored from 0 to 359 degrees; drawn angles may be negative.
    const turn = /rotation$/i.test(key);
    min = Math.min(turn ? 0 : -180, value);
    max = Math.max(turn ? 359 : 360, value);
    step = 1;
  } else if (['ax', 'ay', 'bx', 'by', 'x', 'y', 'drawX', 'drawY'].includes(key)) {
    const b = M.bounds(level),
      horizontal = ['ax', 'bx', 'x', 'drawX'].includes(key),
      start = horizontal ? b.x : b.y,
      span = horizontal ? b.width : b.height,
      padding = Math.max(1000, span / 4);
    min = Math.min(value, start - padding);
    max = Math.max(value, start + span + padding);
    step = M.moveStep(unit);
  } else if (key === 'elevation') {
    min = 0;
    max = Math.max(3000, value * 2);
  } else if (key === 'floor-scale') {
    min = 50;
    max = 10000;
  } else if (key === 'grid') {
    min = 50;
    max = Math.max(1000, value * 2);
    step = M.moveStep(unit);
  } else if (['thickness', 'defaultWallThickness'].includes(key)) {
    min = 50;
    max = Math.max(500, value * 2);
  } else if (['columnWidth', 'columnDepth'].includes(key)) {
    min = 50;
    max = Math.max(1000, value * 2);
  } else if (['startJunction', 'endJunction'].includes(key)) {
    max = Math.max(1000, value * 2);
  } else if (['length', 'clearLength', 'drawLength'].includes(key)) {
    min = 50;
    max = Math.max(10000, value * 2);
    step = M.moveStep(unit);
  }
  if (obj?.kind === 'furniture' && ['width', 'depth', 'height'].includes(key)) {
    // Room to grow from any size; the limit follows the committed value.
    min = Math.max(MIN_OBJECT_SIZE, 100);
    max = Math.min(MAX_OBJECT_SIZE, Math.max(1500, Math.ceil(value / 250) * 500));
  }
  if (obj?.kind === 'wall') {
    const openings = level.openings.filter((o) => o.wallId === obj.id);
    const c = wallConnections(level, obj);
    if (key === 'length' || key === 'clearLength') {
      const L = M.length(obj),
        allowance = key === 'clearLength' ? clearWallSpan(obj, level.walls).allowance : 0;
      if (c.a && c.b) min = max = value;
      else
        min = Math.max(
          1,
          Math.max(
            50,
            obj.thickness,
            ...openings.map((o) => (c.b ? L - o.offset + o.width / 2 : o.offset + o.width / 2)),
            ...c.branches.map((p) => M.distance(c.b ? obj.b : obj.a, p)),
          ) - allowance,
        );
    }
    if (key === 'angle' && ((c.a && c.b) || c.branches.length)) min = max = value;
    if (/^[ab][xy]$/.test(key) && c[key[0] === 'a' ? 'a' : 'b']) min = max = value;
    if (key === 'height') min = Math.max(500, ...openings.map((o) => o.sill + o.height));
    if (key === 'thickness') max = Math.max(1, Math.min(max, M.length(obj)));
  }
  if (obj?.kind === 'column' && ['width', 'depth'].includes(key)) {
    const c = columnContacts(level, obj, key);
    if (c.negative && c.positive) min = max = value;
  }
  if (obj && (obj.kind === 'door' || obj.kind === 'window' || obj.kind === 'cutout')) {
    const w = level.walls.find((w) => w.id === obj.wallId);
    if (w) {
      const bounds = openingBounds(level, obj);
      if (!bounds) return { min, max, step };
      const { left, right } = bounds;
      if (key === 'width') {
        const freeL = obj.offset - obj.width / 2 - left,
          freeR = right - obj.offset - obj.width / 2;
        if (freeL <= 0.001 && freeR <= 0.001) min = max = value;
        else
          max = Math.min(
            obj.width + Math.max(0, freeL) + Math.max(0, freeR),
            obj.kind === 'cutout' && obj.shape === 'arch' ? 2 * obj.height : Infinity,
          );
      }
      if (key === 'height') {
        min = obj.kind === 'cutout' && obj.shape === 'arch' ? obj.width / 2 : 1;
        max =
          obj.sill + obj.height >= w.height - 0.001 && obj.kind !== 'door'
            ? w.height
            : w.height - obj.sill;
        if (obj.sill <= 0.001 && obj.height >= w.height - 0.001) min = max = value;
      }
      if (key === 'sill') {
        min = 0;
        max = w.height - obj.height;
      }
      if (key === 'offset') {
        min = left + obj.width / 2;
        max = right - obj.width / 2;
      }
    }
  }
  if (extent && extent.max > extent.min) ({ min, max } = extent);
  // Existing projects may contain valid fractional millimetres or very small dimensions.
  min = Math.min(value, min);
  max = Math.max(value, max, min);
  return { min, max, step: Math.max(0.001, step) };
}
export function normalizeSlider(value: number, { min, max, step }: SliderRange) {
  if (value <= min) return min;
  if (value >= max) return max;
  return M.clamp(Number((Math.round(value / step) * step).toFixed(8)), min, max);
}
export function sliderMarkup({
  id,
  label,
  key,
  value,
  unit,
  level,
  obj,
  grid,
  snap,
  angle = false,
  extent,
}: MarkupOptions) {
  const { min, max, step } = dimensionRange(key, value, level, obj, {
    grid,
    snap,
    angle,
    unit,
    extent,
  });
  const display = angle ? value : M.editableDistance(value, unit),
    suffix = angle ? '°' : M.unitName(unit);
  return (
    '<input class="dimension-slider" type="range" id="' +
    esc(id) +
    '-slider" data-range-for="' +
    esc(id) +
    '" data-quantum="' +
    step +
    '" data-angle="' +
    angle +
    '" aria-label="' +
    esc(label) +
    ' slider" aria-valuetext="' +
    esc(display + ' ' + suffix) +
    '" min="' +
    min +
    '" max="' +
    max +
    '" style="--range-progress:' +
    (max === min ? 0 : (100 * (value - min)) / (max - min)) +
    '%" step="any" value="' +
    value +
    '"' +
    (min === max ? ' disabled' : '') +
    '>'
  );
}
let activeRange: HTMLInputElement | null = null;
const drafts = new WeakSet<HTMLInputElement>();
function restoreDraft(field: HTMLInputElement) {
  drafts.delete(field);
  field.value = field.dataset.display ?? field.defaultValue;
}
/** Reconcile rather than replace controls, preserving focus and the native drag target. */
function sync(a: ChildNode, b: ChildNode) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) {
    a.replaceWith(b.cloneNode(true));
    return;
  }
  if (a.nodeType === 3) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  if (!(a instanceof Element) || !(b instanceof Element)) return;
  if (a.id && b.id && a.id !== b.id) {
    a.replaceWith(b.cloneNode(true));
    return;
  }
  if (a instanceof HTMLInputElement && a === activeRange && b instanceof HTMLInputElement) {
    a.setAttribute('aria-valuetext', b.getAttribute('aria-valuetext') ?? '');
    if (a.value !== b.value) a.value = b.value;
    const min = Number(a.min),
      max = Number(a.max);
    a.style.setProperty(
      '--range-progress',
      (max === min ? 0 : (100 * (Number(a.value) - min)) / (max - min)) + '%',
    );
    return;
  }
  for (const attr of [...a.attributes])
    if (
      !b.hasAttribute(attr.name) &&
      ![
        'data-property-active',
        'data-property-path',
        'data-editor-group',
        'data-editor-visible',
        'data-scrubbing',
        'aria-invalid',
      ].includes(attr.name) &&
      !(a instanceof HTMLDetailsElement && attr.name === 'open')
    )
      a.removeAttribute(attr.name);
  for (const attr of [...b.attributes]) {
    if (
      attr.name === 'hidden' &&
      a.matches('.dimension-error') &&
      a.closest('.dimension-field')?.querySelector('[aria-invalid=true]')
    )
      continue;
    if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name, attr.value);
  }
  syncChildren(a, b);
  if (
    (a instanceof HTMLInputElement || a instanceof HTMLSelectElement) &&
    (b instanceof HTMLInputElement || b instanceof HTMLSelectElement) &&
    a.value !== b.value &&
    !(a instanceof HTMLInputElement && drafts.has(a) && document.activeElement === a)
  )
    a.value = b.value;
}
function syncChildren(a: Element, b: Element) {
  const ac = [...a.childNodes],
    bc = [...b.childNodes];
  for (let i = 0; i < Math.max(ac.length, bc.length); i++) {
    if (!ac[i]) a.append(bc[i].cloneNode(true));
    else if (!bc[i]) ac[i].remove();
    else sync(ac[i], bc[i]);
  }
}
export function patchProperties(root: Element, html: string) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  syncChildren(root, tmp);
}
/**
 * Slider positions are interpreted in canonical units. The native range
 * remains the keyboard and accessibility control, but pointer gestures use
 * one explicitly owned capture/transaction across browser event orders.
 */
export function rangeAtPointer(
  x: number,
  left: number,
  width: number,
  range: SliderRange,
  thumb = 16,
) {
  const inset = Math.min(thumb / 2, width / 4);
  const fraction = M.clamp((x - left - inset) / Math.max(1, width - inset * 2), 0, 1);
  return normalizeSlider(range.min + fraction * (range.max - range.min), range);
}
export function bindSliders(
  root: HTMLElement,
  { begin, end, cancel, unit, render, commit, scrubbing }: BindingOptions,
) {
  let active: HTMLInputElement | null = null,
    activeField: HTMLInputElement | null = null,
    activeContext = '',
    pending: number | null = null,
    frame = 0,
    pointer: number | null = null,
    nativePointer = false,
    frozenRange: SliderRange | null = null;
  const target = (e: Event) =>
    e.target instanceof Element
      ? e.target.closest<HTMLInputElement>('input[data-range-for]')
      : null;
  const numeric = (e: Event) =>
    e.target instanceof HTMLInputElement && e.target.hasAttribute('data-dimension')
      ? e.target
      : null;
  const fieldFor = (el: HTMLInputElement) => {
    const field = document.getElementById(el.dataset.rangeFor ?? '');
    return field instanceof HTMLInputElement && root.contains(field) ? field : null;
  };
  const rangeOf = (el: HTMLInputElement) => ({
    min: Number(el.min),
    max: Number(el.max),
    step: Number(el.dataset.quantum),
  });
  const context = () => root.dataset?.editContext ?? '';
  const start = (el: HTMLInputElement, pid: number | null = null, owned = false) => {
    if (active === el) return;
    finish();
    activeField = fieldFor(el);
    if (!activeField || el.disabled) return;
    active = el;
    activeRange = el;
    activeContext = context();
    pointer = pid;
    nativePointer = owned;
    frozenRange = rangeOf(el);
    begin();
    if (pid !== null) scrubbing?.(activeField);
  };
  function applyCanonical(field: HTMLInputElement, el: HTMLInputElement, n: number) {
    drafts.delete(field);
    const v = el.dataset.angle === 'true' ? n : M.toDisplay(n, unit());
    return commit(field, String(v), n);
  }
  function flush() {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (!active || !activeField || pending === null) return;
    const el = active,
      raw = pending;
    pending = null;
    // Never let a delayed update edit a newly selected object, even if its
    // inspector uses the very same field ID.
    if (context() !== activeContext || !root.contains(activeField) || fieldFor(el) !== activeField)
      return;
    const value = normalizeSlider(raw, frozenRange ?? rangeOf(el));
    if (Number(activeField.dataset.canonical) !== value) {
      applyCanonical(activeField, el, value);
    }
  }
  function finish(rollback = false) {
    if (!active) return;
    const el = active,
      pid = pointer,
      owned = nativePointer;
    if (rollback && cancel) {
      if (frame) cancelAnimationFrame(frame);
      pending = null;
      frame = 0;
    } else flush();
    activeRange = null;
    active = null;
    activeField = null;
    pointer = null;
    nativePointer = false;
    frozenRange = null;
    if (pid !== null) scrubbing?.(null);
    if (owned && pid !== null && el.hasPointerCapture?.(pid)) el.releasePointerCapture(pid);
    if (rollback && cancel) cancel();
    else end();
    render();
  }
  function queue(el: HTMLInputElement, raw = Number(el.value)) {
    start(el);
    if (active !== el || !Number.isFinite(raw)) return;
    pending = raw;
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function position(e: PointerEvent) {
    if (!nativePointer || !active || pointer !== e.pointerId || !frozenRange) return;
    const rect = active.getBoundingClientRect();
    const value = rangeAtPointer(e.clientX, rect.left, rect.width, frozenRange, 30);
    active.value = String(value);
    active.style.setProperty(
      '--range-progress',
      (frozenRange.max === frozenRange.min
        ? 0
        : (100 * (value - frozenRange.min)) / (frozenRange.max - frozenRange.min)) + '%',
    );
    queue(active, value);
  }
  function invalid(field: HTMLInputElement, value: boolean) {
    if (value) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    const error = field.closest('.dimension-field')?.querySelector<HTMLElement>('.dimension-error');
    if (error) error.hidden = !value;
  }
  root.addEventListener('pointerdown', (e) => {
    const el = target(e);
    if (!el || el.disabled || e.button !== 0) return;
    // Owning this gesture avoids browser-dependent native input/change events
    // arriving before or after pointerup and splitting the undo transaction.
    e.preventDefault();
    el.focus({ preventScroll: true });
    start(el, e.pointerId, true);
    el.setPointerCapture?.(e.pointerId);
    position(e);
  });
  document.addEventListener('pointermove', (e) => {
    if (nativePointer && pointer === e.pointerId) position(e);
  });
  root.addEventListener('input', (e) => {
    const el = target(e);
    if (el) {
      if (!nativePointer) queue(el);
    } else {
      const field = numeric(e);
      if (field) {
        drafts.add(field);
        invalid(field, false);
      }
    }
  });
  root.addEventListener('change', (e) => {
    const el = target(e);
    if (el) {
      if (nativePointer) return;
      const field = fieldFor(el);
      if (
        pointer === null &&
        field &&
        (active === el || Number(field.dataset.canonical) !== Number(el.value))
      ) {
        queue(el);
        finish();
      }
      return;
    }
    const field = numeric(e);
    if (!field) return;
    finish();
    const raw = field.value;
    drafts.delete(field);
    if (!raw.trim() || !Number.isFinite(Number(raw))) {
      restoreDraft(field);
      invalid(field, true);
      return;
    }
    // A native change event may follow blur of a cancelled or unchanged draft.
    if (raw === field.dataset.display) return;
    begin();
    const result = commit(field, raw);
    end();
    render();
    if (result === false && root.contains(field)) {
      restoreDraft(field);
      invalid(field, true);
    } else if (root.contains(field)) invalid(field, false);
  });
  root.addEventListener('click', (e) => {
    const button =
      e.target instanceof Element
        ? e.target.closest<HTMLButtonElement>('[data-dimension-step]')
        : null;
    const el = button
      ?.closest('.dimension-field')
      ?.querySelector<HTMLInputElement>('input[data-range-for]');
    if (!button || !el || el.disabled) return;
    const field = fieldFor(el);
    if (!field) return;
    finish();
    const r = rangeOf(el),
      value = Number(field.dataset.canonical);
    begin();
    applyCanonical(
      field,
      el,
      normalizeSlider(value + Number(button.dataset.dimensionStep) * r.step, r),
    );
    end();
    render();
  });
  document.addEventListener('pointerup', (e) => {
    if (!active || pointer !== e.pointerId) return;
    if (nativePointer) position(e);
    finish();
  });
  document.addEventListener('pointercancel', (e) => {
    if (active && pointer === e.pointerId) finish(true);
  });
  root.addEventListener('lostpointercapture', (e) => {
    if (nativePointer && active && pointer === e.pointerId) finish(true);
  });
  root.addEventListener('keydown', (e) => {
    const field = numeric(e);
    if (field && e.key === 'Enter') {
      e.preventDefault();
      field.blur();
      return;
    }
    if (field && e.key === 'Escape' && drafts.has(field)) {
      e.preventDefault();
      e.stopPropagation();
      restoreDraft(field);
      invalid(field, false);
      field.blur();
      return;
    }
    const el = target(e);
    if (!el) return;
    if (e.key === 'Escape' && active === el) {
      e.preventDefault();
      e.stopPropagation();
      finish(true);
      return;
    }
    if (
      ![
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
        'PageUp',
        'PageDown',
      ].includes(e.key)
    )
      return;
    e.preventDefault();
    start(el);
    const step = Number(el.dataset.quantum),
      delta = ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(e.key) ? -step : step;
    el.value = String(
      e.key === 'Home'
        ? Number(el.min)
        : e.key === 'End'
          ? Number(el.max)
          : Number(el.value) + delta * (e.key.startsWith('Page') ? 10 : 1),
    );
    queue(el);
  });
  root.addEventListener('keyup', (e) => {
    if (active === target(e) && pointer === null) finish();
  });
  root.addEventListener('focusout', (e) => {
    if (active === target(e) && pointer === null) finish();
    const field = numeric(e);
    if (field) drafts.delete(field);
  });
  root.addEventListener('planner:finish-edit', () => finish());
  if (typeof window !== 'undefined') window.addEventListener('blur', () => finish());
  return {
    start: (el: HTMLInputElement, pid: number) => {
      if (!el.disabled) start(el, pid);
    },
    update: (el: HTMLInputElement, raw: number) => {
      if (active === el) queue(el, raw);
    },
    finish: () => finish(),
    cancel: () => finish(true),
    editing: () => active !== null,
  };
}
export type SliderBinding = ReturnType<typeof bindSliders>;

interface DimensionFieldOptions extends MarkupOptions {
  display: unknown;
  type?: string;
  suffix?: string;
  fieldKey?: string;
  inputStep?: string;
  /** Why this value cannot be edited at the moment. */
  lockedReason?: string;
  /** What it means to be at either end, e.g. touching a wall. */
  notes?: [string, string];
}

const glyph = (path: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';

/** One field contract for both inspectors: a name, an exact value with step
 * buttons, a slider and its limits. Constrained values explain themselves. */
export function dimensionFieldMarkup(options: DimensionFieldOptions) {
  const {
    id,
    label,
    key,
    display,
    type = 'number',
    suffix = '',
    fieldKey,
    inputStep = 'any',
    notes,
  } = options;
  const numeric = type === 'number';
  const range = numeric
    ? dimensionRange(key, options.value, options.level, options.obj, options)
    : null;
  const locked = !!options.lockedReason || (range !== null && range.min === range.max);
  const scrub = numeric && !locked;
  const slider = scrub ? sliderMarkup(options) : '';
  const labelText = label + (suffix ? ' (' + suffix + ')' : '');
  const limit = (value: number) =>
    options.angle
      ? Math.round(value) + '°'
      : String(M.editableDistance(value, options.unit)).replace(/^(-?\d+\.\d\d)\d+$/, '$1');
  const note =
    notes && range
      ? options.value <= range.min + 1
        ? notes[0]
        : options.value >= range.max - 1
          ? notes[1]
          : ''
      : '';
  const button = (direction: -1 | 1) =>
    '<button type="button" class="dimension-step" data-dimension-step="' +
    direction +
    '" aria-label="' +
    esc((direction < 0 ? 'Decrease ' : 'Increase ') + label) +
    '">' +
    glyph(direction < 0 ? 'M6 12h12' : 'M6 12h12M12 6v12') +
    '</button>';
  return (
    '<div class="field' +
    (numeric ? ' dimension-field' : '') +
    (scrub ? ' dimension-scrubbable' : '') +
    (locked ? ' dimension-locked' : '') +
    '">' +
    '<label for="' +
    esc(id) +
    '">' +
    esc(label) +
    '</label>' +
    '<div class="dimension-entry">' +
    (scrub ? button(-1) : '') +
    '<div class="input-wrap"><input id="' +
    esc(id) +
    '"' +
    (fieldKey ? ' data-field="' + esc(fieldKey) + '"' : '') +
    ' type="' +
    esc(type) +
    '" value="' +
    esc(display) +
    '"' +
    (numeric
      ? ' data-dimension data-canonical="' +
        options.value +
        '" data-display="' +
        esc(display) +
        '" aria-describedby="' +
        esc(id) +
        '-error" step="' +
        esc(inputStep) +
        '" inputmode="decimal" aria-label="' +
        esc(labelText) +
        '"'
      : '') +
    (locked
      ? ' disabled title="' +
        esc(options.lockedReason ?? 'Dimension constrained by connections') +
        '"'
      : '') +
    '>' +
    (suffix ? '<span class="suffix" aria-hidden="true">' + esc(suffix) + '</span>' : '') +
    '</div>' +
    (scrub ? button(1) : '') +
    (locked
      ? '<span class="dimension-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>'
      : '') +
    '</div>' +
    slider +
    (scrub && range
      ? '<div class="dimension-scale" aria-hidden="true"><span>' +
        esc(limit(range.min)) +
        '</span><span class="dimension-note">' +
        esc(note) +
        '</span><span>' +
        esc(limit(range.max)) +
        '</span></div>'
      : '') +
    (locked
      ? '<small class="dimension-reason">' +
        (options.lockedReason
          ? options.lockedReason
          : options.obj?.kind === 'wall'
            ? 'Held by the walls it joins. Move one of them to change it.'
            : 'Dimension constrained by connections') +
        '</small>'
      : '') +
    (numeric
      ? '<small id="' +
        esc(id) +
        '-error" class="dimension-error" role="status" hidden>Enter a valid dimension.</small>'
      : '') +
    '</div>'
  );
}
/** While a value is dragged, on its slider or on the object, the rest of the
 * interface steps back. Null ends the gesture. */
export function setScrub(id: string | null) {
  const app = document.getElementById('app');
  if (!app) return;
  for (const node of app.querySelectorAll('[data-scrubbing]'))
    node.removeAttribute('data-scrubbing');
  if (!id) {
    delete app.dataset.scrub;
    return;
  }
  app.dataset.scrub = id;
  const fields =
    id === 'furniture-move' ? ['furniture-x', 'furniture-y'] : [id.replace(/-size$/, '-width')];
  for (const field of fields)
    document.getElementById(field)?.closest('.field')?.setAttribute('data-scrubbing', '');
}
/** Show an uncommitted value in an existing field and slider, for example while
 * an on-object handle is dragged. The next render restores committed values. */
export function previewDimension(root: ParentNode, id: string, value: number, unit: Unit) {
  const field = root.querySelector<HTMLInputElement>('#' + id),
    slider = root.querySelector<HTMLInputElement>('#' + id + '-slider');
  if (!field) return;
  const angle = slider?.dataset.angle === 'true';
  field.value = String(angle ? Math.round(value) : M.editableDistance(value, unit));
  if (!slider) return;
  const min = Number(slider.min),
    max = Math.max(Number(slider.max), value);
  slider.value = String(value);
  slider.style.setProperty(
    '--range-progress',
    (max === min ? 0 : (100 * (Math.max(min, value) - min)) / (max - min)) + '%',
  );
}
