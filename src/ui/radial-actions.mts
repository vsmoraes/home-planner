import { canvasControlBounds } from './canvas-controls.mjs';
import { t } from '../i18n/i18n.mjs';
import { COMPACT_LAYOUT_QUERY } from './mobile-layout.mjs';

export type ProjectedBounds = { left: number; top: number; right: number; bottom: number };
type Point = { x: number; y: number };
type Action = { label: string; icon: string; target: string; danger?: boolean; advanced?: boolean };
const shapes: Record<string, string> = {
  finish:
    '<rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor" opacity=".25"/><rect x="4" y="4" width="16" height="16" rx="4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  advanced: '<path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-5 0v6"/>',
  delete: '<path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  room: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h8V4m0 8v8"/>',
  cutout: '<path d="M3 3h18v18H3zM8 21V8h8v13"/>',
  size: '<path d="M4 20V4h16v16H4zm0-6h5M4 9h3m7-5v5m5-5v3"/>',
  pattern: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  swing: '<path d="M4 21V3h16v18M4 21h16M4 3l12 12M4 21a16 16 0 0 0 12-6"/>',
  text: '<path d="M4 5h16M12 5v15M8 20h8"/>',
  height: '<path d="M12 3v18M8 7l4-4 4 4m-8 10 4 4 4-4"/>',
  endpoints: '<path d="M5 19 19 5"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="5" r="3"/>',
};
const icon = (name: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  shapes[name] +
  '</svg>';
const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(min, max), Math.max(min, n));
const rad = Math.PI / 180;
const at = (p: Point, r: number, a: number): Point => ({
  x: p.x + r * Math.cos(a),
  y: p.y + r * Math.sin(a),
});
const svgPoint = (p: Point) => p.x.toFixed(3) + ' ' + p.y.toFixed(3);
const inside = (p: Point, b: ProjectedBounds) =>
  p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom;

export function chooseRadialLayout(
  bounds: ProjectedBounds,
  width: number,
  height: number,
  avoid?: ProjectedBounds,
  actionCount = 4,
  inspector?: ProjectedBounds,
) {
  const pad = 7,
    inner = 42,
    outer = Math.max(104, Math.ceil(42 + (46 * actionCount) / Math.PI));
  const cx = (bounds.left + bounds.right) / 2,
    cy = (bounds.top + bounds.bottom) / 2;
  const origins = [
    { x: bounds.left, y: bounds.bottom },
    { x: bounds.right, y: bounds.bottom },
    { x: bounds.left, y: bounds.top },
    { x: bounds.right, y: bounds.top },
    { x: cx, y: bounds.bottom },
    { x: cx, y: bounds.top },
  ].map((p) => ({ x: clamp(p.x, 23, width - 23), y: clamp(p.y, 23, height - 23) }));
  let best: { anchor: Point; start: number; score: number } | undefined;
  for (const [i, anchor] of origins.entries()) {
    if (inspector && inside(anchor, inspector)) continue;
    const preferred = Math.atan2(anchor.y - cy, anchor.x - cx);
    for (let angle = 0; angle < 360; angle += 15) {
      const start = (angle - 90) * rad;
      const samples = Array.from({ length: 25 }, (_, n) => start + (n * Math.PI) / 24);
      if (
        !samples.every((a) =>
          [inner, outer].every((r) => {
            const p = at(anchor, r, a);
            return p.x >= pad && p.x <= width - pad && p.y >= pad && p.y <= height - pad;
          }),
        )
      )
        continue;
      const overlap = samples.filter((a) =>
        inside(at(anchor, (outer + inner) / 2, a), bounds),
      ).length;
      const sceneOverlap = avoid
        ? samples.filter((a) => inside(at(anchor, (outer + inner) / 2, a), avoid)).length
        : 0;
      const inspectorOverlap = inspector
        ? samples.filter((a) =>
            [inner, (inner + outer) / 2, outer].some((r) => inside(at(anchor, r, a), inspector)),
          ).length
        : 0;
      const score =
        inspectorOverlap * 12 +
        overlap * 0.4 +
        sceneOverlap * 0.18 +
        (1 - Math.cos(angle * rad - preferred)) * 0.7 +
        i * 0.12;
      if (!best || score < best.score) best = { anchor, start, score };
    }
  }
  return {
    anchor: best?.anchor ?? origins[0],
    start: best?.start ?? 0,
    inner,
    outer,
    fallback: !best,
  };
}

export type RadialMode = 'plan' | 'three';
export function installRadialActions(
  host: HTMLElement,
  overlay: HTMLElement,
  mode: RadialMode = 'three',
) {
  const plan = mode === 'plan';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'radial-trigger';
  trigger.dataset.radialMode = mode;
  trigger.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', t('Object actions'));
  trigger.textContent = '···';
  const group = document.createElement('div');
  group.id = plan ? 'plan-radial-actions' : 'object-radial-actions';
  group.className = 'radial-actions';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t('Object actions'));
  group.hidden = true;
  trigger.setAttribute('aria-controls', group.id);
  const surface = document.createElement('div');
  surface.className = 'radial-surface';
  surface.setAttribute('aria-hidden', 'true');
  const outline = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  outline.setAttribute('class', 'radial-outline');
  outline.setAttribute('aria-hidden', 'true');
  const edge = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  outline.append(edge);
  overlay.append(group, trigger);
  const compact = matchMedia(COMPACT_LAYOUT_QUERY);
  const panel = document.getElementById(plan ? 'inspector' : 'design-inspector')!;
  const app = document.getElementById('app')!;
  const view = document.getElementById('view3d')!;
  const abort = new AbortController();
  const options = { signal: abort.signal };
  let key = '',
    bounds: ProjectedBounds | null = null,
    avoid: ProjectedBounds | undefined,
    signature = '';
  let lastLayout = '',
    open = false,
    exitTimer = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const get = (id: string) => document.getElementById(id) as HTMLButtonElement | null;
  const available = (id: string) => {
    const el = get(id);
    return !!el && !el.hidden && !el.disabled;
  };
  function actions(): Action[] {
    const kind = panel.dataset.editorKind;
    const items: Action[] = [];
    if (plan) {
      // Only offer valid shortcuts for the selected architectural element.
      if (['wall', 'door', 'window', 'cutout', 'column'].includes(kind ?? ''))
        items.push({ label: 'Size', icon: 'size', target: 'size' });
      if (kind === 'wall' || kind === 'column')
        items.push({ label: 'Height', icon: 'height', target: 'height' });
      if (kind === 'door') items.push({ label: 'Swing', icon: 'swing', target: 'swing' });
      if (kind === 'window' || kind === 'cutout')
        items.push({ label: 'Elevation', icon: 'height', target: 'elevation' });
      if (kind === 'label') items.push({ label: 'Rename', icon: 'text', target: 'rename' });
      if (kind === 'dimension')
        items.push({ label: 'Endpoints', icon: 'endpoints', target: 'endpoints' });
      items.push({ label: 'Advanced', icon: 'advanced', target: 'advanced', advanced: true });
      if (available('quick-delete'))
        items.push({ label: 'Delete', icon: 'delete', target: 'quick-delete', danger: true });
      return items;
    }
    if (kind === 'furniture' || ['wall', 'floor', 'column'].includes(kind ?? '')) {
      items.push({ label: 'Finish', icon: 'finish', target: 'finish' });
    }
    if (['wall', 'column', 'door', 'window', 'cutout'].includes(kind ?? ''))
      items.push({ label: 'Size', icon: 'size', target: 'size' });
    if (kind === 'floor') items.push({ label: 'Pattern', icon: 'pattern', target: 'pattern' });
    if (available('quick-duplicate'))
      items.push({ label: 'Duplicate', icon: 'copy', target: 'quick-duplicate' });
    else if (kind === 'furniture' && available('precision-lock'))
      items.push({
        label: get('precision-lock')?.textContent?.trim() || 'Lock',
        icon: 'lock',
        target: 'precision-lock',
      });
    if (available('quick-focus-room'))
      items.push({ label: 'Focus room', icon: 'room', target: 'quick-focus-room' });
    if (available('quick-cutout'))
      items.push({ label: 'Cutout', icon: 'cutout', target: 'quick-cutout' });
    items.push({ label: 'Advanced', icon: 'advanced', target: 'advanced', advanced: true });
    if (available('three-quick-delete'))
      items.push({ label: 'Delete', icon: 'delete', target: 'three-quick-delete', danger: true });
    return items;
  }
  function close(focus = false, immediate = false) {
    if (!open && !immediate) return;
    open = false;
    clearTimeout(exitTimer);
    group.removeAttribute('data-entering');
    group.inert = true;
    if (immediate || reducedMotion.matches || group.hidden) {
      group.hidden = true;
      group.removeAttribute('data-exiting');
    } else {
      group.setAttribute('data-exiting', '');
      exitTimer = window.setTimeout(() => {
        if (!open) group.hidden = true;
        group.removeAttribute('data-exiting');
      }, 170);
    }
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', t('Object actions'));
    trigger.textContent = '···';
    if (focus && !trigger.hidden) trigger.focus({ preventScroll: true });
  }
  function execute(a: Action) {
    close(false, true);
    if (
      [
        'advanced',
        'finish',
        'size',
        'pattern',
        'height',
        'swing',
        'elevation',
        'rename',
        'endpoints',
      ].includes(a.target)
    ) {
      panel.dispatchEvent(new CustomEvent('planner:radial-action', { detail: a.target }));
    } else {
      get(a.target)?.click();
      if (!a.danger)
        requestAnimationFrame(() => {
          if (!trigger.hidden) trigger.focus({ preventScroll: true });
        });
    }
  }
  const box = (el: HTMLElement, x: number, y: number, w: number, h: number) => {
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  };
  function sector(
    el: HTMLElement,
    anchor: Point,
    inner: number,
    outer: number,
    a: number,
    b: number,
  ) {
    const samples = Array.from({ length: 73 }, (_, i) => a + ((b - a) * i) / 72).flatMap(
      (theta) => [at(anchor, inner, theta), at(anchor, outer, theta)],
    );
    const x = Math.floor(Math.min(...samples.map((p) => p.x))) - 1;
    const y = Math.floor(Math.min(...samples.map((p) => p.y))) - 1;
    const w = Math.ceil(Math.max(...samples.map((p) => p.x)) - x) + 2;
    const h = Math.ceil(Math.max(...samples.map((p) => p.y)) - y) + 2;
    box(el, x, y, w, h);
    const p = (r: number, theta: number) => {
      const q = at(anchor, r, theta);
      return svgPoint({ x: q.x - x, y: q.y - y });
    };
    el.style.clipPath =
      'path("M ' +
      p(outer, a) +
      ' A ' +
      outer +
      ' ' +
      outer +
      ' 0 0 1 ' +
      p(outer, b) +
      ' L ' +
      p(inner, b) +
      ' A ' +
      inner +
      ' ' +
      inner +
      ' 0 0 0 ' +
      p(inner, a) +
      ' Z")';
    return { x, y };
  }
  function layout() {
    if (!bounds || !host.clientWidth || !host.clientHeight) return;
    const h = host.getBoundingClientRect();
    const area = canvasControlBounds(host);
    const x0 = area.left - h.left,
      y0 = area.top - h.top,
      width = area.right - area.left,
      height = area.bottom - area.top;
    const relative = (b: ProjectedBounds) => ({
      left: b.left - x0,
      right: b.right - x0,
      top: b.top - y0,
      bottom: b.bottom - y0,
    });
    const miniRect =
      panel.hasAttribute('data-direct-mode') && !panel.hasAttribute('data-mini-dismissed')
        ? panel.getBoundingClientRect()
        : null;
    const mini =
      miniRect?.width && miniRect.height
        ? relative({
            left: miniRect.left - h.left - 8,
            top: miniRect.top - h.top - 8,
            right: miniRect.right - h.left + 8,
            bottom: miniRect.bottom - h.top + 8,
          })
        : undefined;
    const str = JSON.stringify([
      bounds,
      avoid,
      mini,
      x0,
      y0,
      width,
      height,
      signature,
      group.hidden,
    ]);
    if (lastLayout === str) return;
    lastLayout = str;
    const {
      anchor: local,
      start,
      inner,
      outer,
      fallback,
    } = chooseRadialLayout(
      relative(bounds),
      width,
      height,
      avoid && relative(avoid),
      actions().length,
      mini,
    );
    const anchor = { x: local.x + x0, y: local.y + y0 };
    group.style.setProperty('--radial-origin-x', anchor.x + 'px');
    group.style.setProperty('--radial-origin-y', anchor.y + 'px');
    trigger.style.left = anchor.x + 'px';
    trigger.style.top = anchor.y + 'px';
    if (group.hidden) return;
    const buttons = [...group.querySelectorAll<HTMLButtonElement>('.radial-action')];
    const n = buttons.length;
    const dividers = [...group.querySelectorAll<HTMLElement>('.radial-divider')];
    group.dataset.layout = fallback ? 'grid' : 'arc';
    if (fallback) {
      outline.style.display = 'none';
      const cols = Math.min(n, 2),
        rows = Math.ceil(n / cols);
      const w = Math.min(88, Math.floor((width - 14) / cols)),
        h = 52;
      const x = x0 + clamp(local.x - w, 7, width - cols * w - 7);
      const y =
        y0 +
        (local.y > height / 2
          ? Math.max(7, local.y - rows * h - 27)
          : Math.max(7, Math.min(height - rows * h - 7, local.y + 27)));
      box(surface, x, y, cols * w, rows * h);
      surface.style.clipPath = 'none';
      surface.style.borderRadius = '17px';
      buttons.forEach((b, i) => {
        box(b, x + (i % cols) * w, y + Math.floor(i / cols) * h, w, h);
        b.style.clipPath = 'none';
        b.style.setProperty('--action-x', '50%');
        b.style.setProperty('--action-y', '50%');
      });
      dividers.forEach((d) => (d.hidden = true));
      return;
    }
    surface.style.borderRadius = '0';
    sector(surface, anchor, inner, outer, start, start + Math.PI);
    outline.style.display = '';
    Object.assign(outline.style, {
      left: surface.style.left,
      top: surface.style.top,
      width: surface.style.width,
      height: surface.style.height,
    });
    outline.setAttribute(
      'viewBox',
      '0 0 ' + parseFloat(surface.style.width) + ' ' + parseFloat(surface.style.height),
    );
    edge.setAttribute('d', surface.style.clipPath.slice(6, -2));
    buttons.forEach((b, i) => {
      const a = start + (i * Math.PI) / n,
        end = a + Math.PI / n;
      const r = sector(b, anchor, inner, outer, a, end);
      const p = at(anchor, inner + (outer - inner) * 0.6, (a + end) / 2);
      b.style.setProperty('--action-x', p.x - r.x + 'px');
      b.style.setProperty('--action-y', p.y - r.y + 'px');
      b.dataset.angle = String(180 / n);
    });
    dividers.forEach((d, i) => {
      const a = start + ((i + 1) * Math.PI) / n,
        p = at(anchor, inner, a);
      d.hidden = false;
      box(d, p.x, p.y - 0.5, outer - inner, 1);
      d.style.transform = 'rotate(' + a + 'rad)';
    });
  }
  function refresh() {
    const visible =
      !!key &&
      app.classList.contains('is-3d') !== plan &&
      (!compact.matches || panel.hasAttribute('data-direct-mode')) &&
      !app.classList.contains('walking') &&
      !app.classList.contains('immersive') &&
      !document.querySelector('dialog[open]') &&
      (plan
        ? get('drawing-extra-tools')?.hidden && get('mobile-menu-panel')?.hidden
        : !view.classList.contains('catalog-visible') &&
          get('precision-panel')?.hidden &&
          get('view-options-panel')?.hidden) &&
      host.clientWidth >= 150 &&
      host.clientHeight >= 130;
    trigger.hidden = !visible;
    if (!visible) {
      close(false, true);
      return;
    }
    const items = actions();
    const next = JSON.stringify(items.map((a) => [a, t(a.label)]));
    if (signature !== next) {
      signature = next;
      group.replaceChildren(
        surface,
        outline,
        ...items.map((a) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className =
            'radial-action' + (a.danger ? ' is-danger' : '') + (a.advanced ? ' is-advanced' : '');
          b.dataset.radialAction = a.target;
          b.setAttribute('aria-label', t(a.advanced ? 'Advanced properties' : a.label));
          b.innerHTML =
            '<span class="radial-action-content">' + icon(a.icon) + '<span></span></span>';
          b.querySelector('.radial-action-content span')!.textContent = t(a.label);
          b.addEventListener('click', () => execute(a));
          return b;
        }),
        ...items.slice(1).map(() => {
          const d = document.createElement('span');
          d.className = 'radial-divider';
          d.setAttribute('aria-hidden', 'true');
          return d;
        }),
      );
    }
    layout();
  }
  trigger.addEventListener(
    'click',
    () => {
      if (open) close();
      else {
        clearTimeout(exitTimer);
        open = true;
        group.removeAttribute('data-exiting');
        group.setAttribute('data-entering', '');
        group.inert = false;
        group.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        trigger.setAttribute('aria-label', t('Close object actions'));
        trigger.textContent = '×';
        refresh();
        group.getBoundingClientRect();
        requestAnimationFrame(() => {
          if (open) group.removeAttribute('data-entering');
        });
      }
    },
    options,
  );
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (
        open &&
        e.target instanceof Node &&
        !group.contains(e.target) &&
        !trigger.contains(e.target)
      )
        close();
    },
    { ...options, capture: true },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close(true);
      }
    },
    { ...options, capture: true },
  );
  const observer = new MutationObserver(refresh);
  observer.observe(panel, {
    attributes: true,
    attributeFilter: ['data-direct-mode', 'data-editor-kind', 'data-mini-dismissed'],
  });
  observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  for (const id of plan
    ? ['drawing-extra-tools', 'mobile-menu-panel']
    : ['precision-panel', 'view-options-panel']) {
    const target = get(id);
    if (target) observer.observe(target, { attributes: true, attributeFilter: ['hidden'] });
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(host);
  resize.observe(panel);
  compact.addEventListener('change', refresh, options);
  return {
    update(next: ProjectedBounds | null, selectionKey: string, sceneBounds?: ProjectedBounds) {
      avoid = sceneBounds;
      if (key !== selectionKey) {
        key = selectionKey;
        close(false, true);
      }
      bounds =
        next ??
        (selectionKey
          ? {
              left: host.clientWidth / 2,
              right: host.clientWidth / 2,
              top: host.clientHeight / 2,
              bottom: host.clientHeight / 2,
            }
          : null);
      refresh();
    },
    dispose() {
      abort.abort();
      clearTimeout(exitTimer);
      observer.disconnect();
      resize.disconnect();
    },
  };
}

/** Project plan selections from the actual SVG geometry into the same overlay
 * coordinates as the 3D renderer. Pan, zoom and edits update the anchor without
 * creating a second selection or storing any model geometry. */
export function installPlanRadialActions() {
  const host = document.getElementById('canvas-stage')!;
  const svg = document.getElementById('plan')!;
  const selection = document.getElementById('studio-selection-name')!;
  const app = document.getElementById('app')!;
  const overlay = document.createElement('div');
  overlay.className = 'object-handles plan-object-handles';
  overlay.setAttribute('aria-label', t('Object actions'));
  host.append(overlay);
  const radial = installRadialActions(host, overlay, 'plan');
  let frame = 0;
  function refresh() {
    frame = 0;
    const key =
      app.classList.contains('has-2d-selection') && !app.classList.contains('is-3d')
        ? (selection.dataset.planKey ?? '')
        : '';
    const object = key
      ? svg.querySelector('[data-id="' + CSS.escape(key) + '"][data-selected=true]')
      : null;
    const r = object?.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const scene = svg.querySelector('[data-plan-layer="architecture"]')?.getBoundingClientRect();
    const relative = (box: DOMRect | undefined) =>
      box
        ? {
            left: box.left - h.left,
            right: box.right - h.left,
            top: box.top - h.top,
            bottom: box.bottom - h.top,
          }
        : undefined;
    radial.update(relative(r) ?? null, key, relative(scene));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(refresh);
  }
  const geometry = new MutationObserver(schedule);
  geometry.observe(svg, {
    attributes: true,
    attributeFilter: ['viewBox'],
    childList: true,
    subtree: true,
  });
  geometry.observe(selection, { attributes: true, attributeFilter: ['data-plan-key'] });
  geometry.observe(app, { attributes: true, attributeFilter: ['class', 'data-layout'] });
  new ResizeObserver(schedule).observe(host);
  schedule();
}
