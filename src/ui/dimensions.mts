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
  unit: () => Unit;
  render: () => void;
  commit: (field: HTMLInputElement, raw: string, canonical?: number) => boolean | void;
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
  { angle = false, unit = 'metric' }: SliderOptions = {},
): SliderRange {
  key = key.replace(/^(opening|column|furniture)-/, '');
  let min = 1,
    max = Math.max(5000, Math.ceil((value * 1.5) / 1000) * 1000),
    step = M.moveStep(unit);
  if (angle) {
    min = Math.min(-180, value);
    max = Math.max(360, value);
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
    min = 1;
    max = Math.max(1000, value * 2);
    step = M.moveStep(unit);
  } else if (['thickness', 'defaultWallThickness', 'columnWidth', 'columnDepth'].includes(key)) {
    max = Math.max(1000, value * 2);
  } else if (['length', 'clearLength', 'drawLength'].includes(key)) {
    min = 50;
    max = Math.max(10000, value * 2);
    step = M.moveStep(unit);
  }
  if (obj?.kind === 'furniture' && ['width', 'depth', 'height'].includes(key)) {
    min = MIN_OBJECT_SIZE;
    max = Math.min(MAX_OBJECT_SIZE, Math.max(5000, value * 2));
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
    if (key === 'height') min = Math.max(1, ...openings.map((o) => o.sill + o.height));
    if (key === 'thickness') max = M.length(obj);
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
}: MarkupOptions) {
  const { min, max, step } = dimensionRange(key, value, level, obj, { grid, snap, angle, unit });
  const display = angle ? value : M.inputValue(value, unit).toFixed(2),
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
        'data-quick-active',
        'data-quick-path',
        'data-editor-group',
        'data-editor-visible',
      ].includes(attr.name) &&
      !(a instanceof HTMLDetailsElement && attr.name === 'open')
    )
      a.removeAttribute(attr.name);
  for (const attr of [...b.attributes])
    if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name, attr.value);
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
/** Live slider transactions: at most one model update per animation frame; one
 * committed history action per pointer gesture or keyboard adjustment. */
export function bindSliders(
  root: HTMLElement,
  { begin, end, unit, render, commit }: BindingOptions,
) {
  let active: HTMLInputElement | null = null,
    activeField: HTMLInputElement | null = null,
    pending: number | null = null,
    frame = 0,
    pointer: number | null = null;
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
  const start = (el: HTMLInputElement, pid: number | null = null) => {
    if (active === el) return;
    finish();
    activeField = fieldFor(el);
    if (!activeField) return;
    active = el;
    activeRange = el;
    pointer = pid;
    begin();
  };
  function applyCanonical(field: HTMLInputElement, el: HTMLInputElement, n: number) {
    drafts.delete(field);
    const v = el.dataset.angle === 'true' ? n : M.toDisplay(n, unit());
    // Direct typed command, never mutate an input to simulate a user change event.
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
    // A changed selection replaces the old inputs. Never edit the new selection.
    if (!root.contains(activeField) || fieldFor(el) !== activeField) return;
    applyCanonical(activeField, el, normalizeSlider(raw, rangeOf(el)));
  }
  function finish() {
    if (!active) return;
    flush();
    activeRange = null;
    active = null;
    activeField = null;
    pointer = null;
    end();
    render();
  }
  function queue(el: HTMLInputElement, raw = Number(el.value)) {
    start(el);
    if (active !== el) return;
    pending = raw;
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function invalid(field: HTMLInputElement, value: boolean) {
    if (value) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    const error = field.closest('.dimension-field')?.querySelector<HTMLElement>('.dimension-error');
    if (error) error.hidden = !value;
  }
  root.addEventListener('pointerdown', (e) => {
    const el = target(e);
    if (el) start(el, e.pointerId);
  });
  root.addEventListener('input', (e) => {
    const el = target(e);
    if (el) queue(el);
    else {
      const field = numeric(e);
      if (field) {
        drafts.add(field);
        invalid(field, false);
      }
    }
  });
  root.addEventListener('change', (e) => {
    const el = target(e);
    if (el && pointer === null && active === el) {
      pending = Number(el.value);
      finish();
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
    begin();
    const result = commit(field, raw);
    end();
    render();
    if (result === false && root.contains(field)) {
      restoreDraft(field);
      invalid(field, true);
    }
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
  for (const name of ['pointerup', 'pointercancel'] as const)
    document.addEventListener(name, (e) => {
      if (active && pointer === e.pointerId) finish();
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
    if (
      !el ||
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
    if (active === target(e)) finish();
    const field = numeric(e);
    if (field) drafts.delete(field);
  });
  if (typeof window !== 'undefined') window.addEventListener('blur', finish);
  // The pill scrubs the very same native range and transaction boundary. Its
  // pointer target is different, but no additional model value is maintained.
  return {
    start: (el: HTMLInputElement, pid: number) => {
      if (!el.disabled) start(el, pid);
    },
    update: (el: HTMLInputElement, raw: number) => {
      if (active === el) queue(el, raw);
    },
    finish,
  };
}
export type SliderBinding = ReturnType<typeof bindSliders>;

interface DimensionFieldOptions extends MarkupOptions {
  display: unknown;
  type?: string;
  suffix?: string;
  fieldKey?: string;
  inputStep?: string;
}

/** One field contract for both inspectors. Position/junction fields need exact
 * entry, not a second slider with an arbitrary long-distance range. */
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
  } = options;
  const numeric = type === 'number';
  const range = numeric
    ? dimensionRange(key, options.value, options.level, options.obj, options)
    : null;
  const locked = range !== null && range.min === range.max;
  const exactOnly = /^(?:[ab][xy]|x|y|drawX|drawY|startJunction|endJunction)$/.test(
    key.replace(/^(opening|column|furniture)-/, ''),
  );
  const scrub = numeric && !locked && !exactOnly;
  const slider = scrub ? sliderMarkup(options) : '';
  const labelText = label + (suffix ? ' (' + suffix + ')' : '');
  const button = (direction: -1 | 1) =>
    '<button type="button" class="dimension-step" data-dimension-step="' +
    direction +
    '" aria-label="' +
    esc((direction < 0 ? 'Decrease ' : 'Increase ') + label) +
    '">' +
    (direction < 0 ? '−' : '+') +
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
        '" step="' +
        esc(inputStep) +
        '" inputmode="decimal" aria-label="' +
        esc(labelText) +
        '"'
      : '') +
    (locked ? ' disabled title="Dimension constrained by connections"' : '') +
    '>' +
    (suffix ? '<span class="suffix" aria-hidden="true">' + esc(suffix) + '</span>' : '') +
    '</div>' +
    (scrub ? button(1) : '') +
    (locked
      ? '<span class="dimension-lock" aria-label="Dimension constrained by connections" title="Dimension constrained by connections"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>'
      : '') +
    '</div>' +
    slider +
    (numeric
      ? '<small class="dimension-error" role="status" hidden>Enter a valid dimension.</small>'
      : '') +
    '</div>'
  );
}
