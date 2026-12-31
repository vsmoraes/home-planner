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

export function chooseRadialLayout(bounds: ProjectedBounds, width: number, height: number) {
  const pad = 7,
    inner = 37,
    outer = 119;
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
      const score = overlap * 0.4 + (1 - Math.cos(angle * rad - preferred)) * 0.7 + i * 0.12;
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

export function installRadialActions(host: HTMLElement, overlay: HTMLElement) {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'radial-trigger';
  trigger.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', t('Object actions'));
  trigger.textContent = '···';
  const group = document.createElement('div');
  group.id = 'object-radial-actions';
  group.className = 'radial-actions';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t('Object actions'));
  group.hidden = true;
  trigger.setAttribute('aria-controls', group.id);
  const surface = document.createElement('div');
  surface.className = 'radial-surface';
  surface.setAttribute('aria-hidden', 'true');
  overlay.append(group, trigger);
  const compact = matchMedia(COMPACT_LAYOUT_QUERY);
  const panel = document.getElementById('design-inspector')!;
  const app = document.getElementById('app')!;
  const view = document.getElementById('view3d')!;
  const abort = new AbortController();
  const options = { signal: abort.signal };
  let key = '',
    bounds: ProjectedBounds | null = null,
    signature = '';
  let lastLayout = '';
  const get = (id: string) => document.getElementById(id) as HTMLButtonElement | null;
  const available = (id: string) => {
    const el = get(id);
    return !!el && !el.hidden && !el.disabled;
  };
  function actions(): Action[] {
    const kind = panel.dataset.editorKind;
    const items: Action[] = [];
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
  function close(focus = false) {
    if (group.hidden && !focus) return;
    group.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', t('Object actions'));
    trigger.textContent = '···';
    if (focus && !trigger.hidden) trigger.focus({ preventScroll: true });
  }
  function execute(a: Action) {
    close();
    if (['advanced', 'finish', 'size', 'pattern'].includes(a.target)) {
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
    const width = host.clientWidth,
      height = host.clientHeight;
    if (!bounds || !width || !height) return;
    const str = JSON.stringify([bounds, width, height, signature, group.hidden]);
    if (lastLayout === str) return;
    lastLayout = str;
    const { anchor, start, inner, outer, fallback } = chooseRadialLayout(bounds, width, height);
    trigger.style.left = anchor.x + 'px';
    trigger.style.top = anchor.y + 'px';
    if (group.hidden) return;
    const buttons = [...group.querySelectorAll<HTMLButtonElement>('.radial-action')];
    const n = buttons.length;
    const dividers = [...group.querySelectorAll<HTMLElement>('.radial-divider')];
    group.dataset.layout = fallback ? 'grid' : 'arc';
    if (fallback) {
      const cols = Math.min(n, 2),
        rows = Math.ceil(n / cols);
      const w = Math.min(88, Math.floor((width - 14) / cols)),
        h = 52;
      const x = clamp(anchor.x - w, 7, width - cols * w - 7);
      const y =
        anchor.y > height / 2
          ? Math.max(7, anchor.y - rows * h - 27)
          : Math.min(height - rows * h - 7, anchor.y + 27);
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
      box(d, p.x, p.y - 0.75, outer - inner, 1.5);
      d.style.transform = 'rotate(' + a + 'rad)';
    });
  }
  function refresh() {
    const visible =
      compact.matches &&
      !!key &&
      app.classList.contains('is-3d') &&
      panel.hasAttribute('data-direct-mode') &&
      !app.classList.contains('walking') &&
      !app.classList.contains('immersive') &&
      !view.classList.contains('catalog-visible') &&
      get('precision-panel')?.hidden &&
      get('view-options-panel')?.hidden &&
      host.clientWidth >= 150 &&
      host.clientHeight >= 130;
    trigger.hidden = !visible;
    if (!visible) {
      close();
      return;
    }
    const items = actions();
    const next = JSON.stringify(items.map((a) => [a, t(a.label)]));
    if (signature !== next) {
      signature = next;
      group.replaceChildren(
        surface,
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
      if (!group.hidden) close();
      else {
        group.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        trigger.setAttribute('aria-label', t('Close object actions'));
        trigger.textContent = '×';
        refresh();
      }
    },
    options,
  );
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (
        !group.hidden &&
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
      if (e.key === 'Escape' && !group.hidden) {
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
    attributeFilter: ['data-direct-mode', 'data-editor-kind'],
  });
  observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  compact.addEventListener('change', refresh, options);
  return {
    update(next: ProjectedBounds | null, selectionKey: string) {
      if (key !== selectionKey) {
        key = selectionKey;
        close();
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
      observer.disconnect();
    },
  };
}
