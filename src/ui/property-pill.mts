import { canvasControlBounds } from './canvas-controls.mjs';
import { COMPACT_LAYOUT_QUERY } from './mobile-layout.mjs';
import type { SliderBinding } from './dimensions.mjs';
import { t } from '../i18n/i18n.mjs';
import { installInspectorEditor } from './inspector-editor.mjs';
import {
  attachedPlacement,
  anchoredPlacement,
  normalizedAnchor,
  type Bounds,
  type Placement,
} from './inspector-placement.mjs';

// Presentation only: keep the original inspector subtree, IDs, event handlers,
// validation, localization and undo transactions. Never duplicate a field.
type Mode = 'pill' | 'picker' | 'edit' | 'full';
type Property = {
  key: string;
  label: string;
  node: HTMLElement;
  value: string;
  color?: string;
  locked: boolean;
  range?: HTMLInputElement;
};
type Anchor = { x: number; y: number };
const anchorKey = 'home-planner.property-anchor.v1';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const clean = (v: string | null | undefined) => (v ?? '').trim();
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(min, max), Math.max(min, n));
function isAvailable(node: HTMLElement) {
  return !node.closest('[hidden], details, #studio-inspector-menu');
}
function labelOf(node: HTMLElement) {
  return clean(
    node.getAttribute('aria-label') ||
      node.querySelector('label, .section-title')?.textContent ||
      node.closest('.property-section')?.querySelector('.section-title')?.textContent,
  );
}
/** Discover the current, already-authorized controls, including read-only stats.
 * Advanced details and multi-action commands stay in the full editor. */
export function quickProperties(root: HTMLElement): Property[] {
  const result: Property[] = [];
  const add = (p: Property) => {
    if (!result.some((q) => q.key === p.key)) result.push(p);
  };
  for (const node of root.querySelectorAll<HTMLElement>(
    '.field, .toggle-row, .swatch-grid, .segmented, select[data-language], .stat',
  )) {
    if (!isAvailable(node)) continue;
    if (node.matches('.stat')) {
      // Summary tables belong in the complete editor; measurement/floor area
      // are useful context in a pill and remain explicitly read-only.
      if (node.closest('.stats')) continue;
      const label = clean(node.querySelector('span')?.textContent);
      if (!label || !node.querySelector('strong')) continue;
      add({
        key: 'stat:' + label,
        label,
        node,
        value: clean(node.querySelector('strong')?.textContent),
        locked: true,
      });
      continue;
    }
    if (node.matches('.field, select[data-language]')) {
      const field = node.matches('select')
        ? (node as HTMLSelectElement)
        : node.querySelector<HTMLInputElement | HTMLSelectElement>(
            'input:not([type=range]),select',
          );
      if (!field || (!field.id && !field.hasAttribute('data-language'))) continue;
      const label = labelOf(node) || clean(field.getAttribute('aria-label'));
      if (!label) continue;
      const suffix = clean(node.querySelector('.suffix')?.textContent);
      const value =
        field instanceof HTMLSelectElement
          ? clean(field.selectedOptions[0]?.textContent)
          : clean(field.dataset.display ?? field.value) + (suffix ? ' ' + suffix : '');
      const range = node.querySelector<HTMLInputElement>('input[data-range-for]') ?? undefined;
      add({
        key: field.id || 'language',
        label,
        node,
        value,
        locked: field.disabled || (field instanceof HTMLInputElement && field.readOnly),
        range,
      });
      continue;
    }
    if (node.matches('.toggle-row')) {
      const toggle = node.querySelector<HTMLButtonElement>('[role=switch]');
      if (!toggle) continue;
      const label = clean(
        node.querySelector('span')?.textContent || toggle.getAttribute('aria-label'),
      );
      add({
        key: 'toggle:' + toggle.dataset.toggle,
        label,
        node,
        value: t(toggle.getAttribute('aria-checked') === 'true' ? 'On' : 'Off'),
        locked: toggle.disabled,
      });
      continue;
    }
    if (node.matches('.swatch-grid,.segmented')) {
      const button = node.querySelector<HTMLButtonElement>('button[aria-pressed=true]');
      const first = node.querySelector<HTMLButtonElement>('button');
      const label = labelOf(node);
      if (!first || !label) continue;
      const key =
        'group:' +
        (first.dataset.target ||
          (first.hasAttribute('data-furniture-material')
            ? 'furniture-material'
            : first.hasAttribute('data-unit')
              ? 'unit'
              : first.hasAttribute('data-appearance')
                ? 'appearance'
                : label));
      const color =
        button?.dataset.color || node.querySelector<HTMLInputElement>('input[type=color]')?.value;
      const value =
        color || clean(button?.getAttribute('aria-label') || button?.textContent) || '—';
      add({ key, label, node, value, color, locked: first.disabled });
    }
  }
  return result;
}
export function defaultQuickProperty(items: Property[]) {
  const preferred = [
    'furniture-x',
    'f-clearLength',
    'f-width',
    'opening-width',
    'column-width',
    'f-name',
    'f-drawLength',
    'f-grid',
    'group:wall-material',
    'group:floor-material',
  ];
  return (
    preferred.map((key) => items.find((p) => p.key === key && !p.locked)).find(Boolean) ??
    items.find((p) => !p.locked) ??
    items[0]
  );
}

// Short names keep the whole row of properties readable on a phone.
const shortLabels: Record<string, string> = {
  'furniture-x': 'X',
  'furniture-y': 'Y',
  'furniture-rotation': 'Rotate',
  'f-x': 'X',
  'f-y': 'Y',
  'f-rotation': 'Rotate',
  'f-clearLength': 'Length',
  'opening-offset': 'Position',
  'f-offset': 'Position',
  'group:furniture-material': 'Material',
};
const chipOrder = [
  /^furniture-x$|^f-x$/,
  /^furniture-y$|^f-y$/,
  /^f-name$/,
  /clearLength$|-length$/,
  /-width$/,
  /-depth$/,
  /-thickness$/,
  /-height$/,
  /-rotation$|-angle$/,
  /-elevation$|-sill$/,
  /-offset$/,
  /^group:.*material/,
  /^group:.*color/,
];
/** The properties of an element, most used first. */
export function chipProperties<T extends { key: string }>(items: T[]): T[] {
  const rank = (p: T) => {
    const i = chipOrder.findIndex((test) => test.test(p.key));
    return i < 0 ? chipOrder.length : i;
  };
  return items
    .map((p, i) => ({ p, i, n: rank(p) }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .map(({ p }) => p);
}
export function installPropertyPills({
  icon,
  planSliders,
  designSliders,
}: {
  icon: (name: string) => string;
  planSliders: SliderBinding;
  designSliders: SliderBinding;
}) {
  const app = $('app'),
    compact = matchMedia(COMPACT_LAYOUT_QUERY);
  const workspace = app.querySelector<HTMLElement>('.workspace')!,
    topbar = app.querySelector<HTMLElement>('.topbar')!,
    dock = $('mobile-dock'),
    viewDock = $('mobile-view-dock'),
    bar = $('studio-selection-bar');
  let anchor: Anchor = { x: 0, y: 1 };
  try {
    const a = JSON.parse(localStorage.getItem(anchorKey) ?? 'null');
    if ([a?.x, a?.y].every((v) => typeof v === 'number' && v >= 0 && v <= 1)) anchor = a;
  } catch {}
  const remember = () => {
    try {
      localStorage.setItem(anchorKey, JSON.stringify(anchor));
    } catch {}
  };
  let touched = new DOMRect(innerWidth / 2 - 50, innerHeight / 2 - 26, 100, 52);
  const controllers = [
    make('inspector', 'close-inspector', 'inspector-title', planSliders),
    make('design-inspector', 'design-close', 'design-title', designSliders),
  ];
  function make(id: string, closeId: string, titleId: string, sliders: SliderBinding) {
    const panel = $(id),
      body = panel.querySelector<HTMLElement>('.properties')!,
      fullClose = $<HTMLButtonElement>(closeId),
      fullDone = $<HTMLButtonElement>(id === 'inspector' ? 'inspector-done' : 'design-done'),
      title = $(titleId);
    const design = id === 'design-inspector';
    // The same element editing deck is used in both views; project settings
    // and drawing tools retain their lightweight, non-selection pill.
    const usesDeck = () => design || hasSelection();
    const marker = document.createComment('desktop inspector slot');
    panel.before(marker);
    const header = document.createElement('div');
    header.className = 'quick-property-bar';
    header.hidden = true;
    const picker = document.createElement('div');
    picker.className = 'quick-property-picker';
    picker.id = id + '-quick-picker';
    picker.hidden = true;
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', t('Choose property'));
    const button = (cls: string, label: string, contents: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.setAttribute('aria-label', label);
      b.innerHTML = contents;
      header.append(b);
      return b;
    };
    const choose = button(
      'quick-property-name',
      t('Choose property'),
      '<span></span>' + icon('chevron-down'),
    );
    choose.setAttribute('aria-controls', picker.id);
    choose.setAttribute('aria-expanded', 'false');
    const label = choose.querySelector('span')!;
    const value = button(
      'quick-property-value',
      t('Edit property'),
      '<span class="quick-swatch" hidden></span><span class="quick-value-text"></span>',
    );
    const valueText = value.querySelector<HTMLElement>('.quick-value-text')!,
      swatch = value.querySelector<HTMLElement>('.quick-swatch')!;
    const expand = button(
      'quick-property-expand window-utility',
      t('All properties'),
      icon('more'),
    );
    const close = button('quick-property-close window-secondary', t('Close properties'), icon('x'));
    const quickDone = button('quick-property-done window-primary', t('Done'), icon('check'));
    panel.prepend(header, picker);
    const glass = document.createElement('span');
    glass.className = 'panel-glass';
    glass.setAttribute('aria-hidden', 'true');
    const identity = document.createElement('div');
    identity.className = 'adaptive-identity';
    const identityName = document.createElement('button');
    identityName.className = 'adaptive-name';
    identityName.type = 'button';
    identityName.innerHTML = '<strong></strong><small></small>';
    const nameText = identityName.querySelector('strong')!,
      detailText = identityName.querySelector('small')!;
    identityName.onclick = () => {
      if (design) $('three-selected').click();
    };
    identity.append(identityName);
    const chips = document.createElement('div');
    chips.className = 'adaptive-tabs';
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', t('Choose property'));
    panel.prepend(glass, identity, chips);
    let deckShell: boolean | undefined;
    function syncDeckShell() {
      const deck = usesDeck();
      if (deckShell === deck) return;
      deckShell = deck;
      chipSignature = '';
      expand.innerHTML = icon(deck ? 'chevron-up' : 'more');
      if (deck) {
        identity.prepend(close);
        identity.append(expand, quickDone);
      } else {
        header.prepend(close);
        header.append(expand);
        quickDone.remove();
      }
    }
    let chipSignature = '',
      chipKeys: string[] = [];
    function syncChips() {
      const list = chipProperties(items);
      chipKeys = list.map((p) => p.key);
      const short = (p: Property) => (shortLabels[p.key] ? t(shortLabels[p.key]) : p.label);
      const sig = JSON.stringify(list.map((p) => [p.key, short(p), p.label]));
      if (sig !== chipSignature) {
        chipSignature = sig;
        chips.replaceChildren(
          ...list.map((p) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.propertyKey = p.key;
            b.textContent = short(p);
            b.setAttribute('aria-label', p.label);
            b.onclick = () => {
              const wanted = items.find((q) => q.key === p.key);
              if (wanted) activateProperty(wanted);
            };
            return b;
          }),
        );
      }
      for (const b of chips.querySelectorAll('button')) {
        const on = b.dataset.propertyKey === key;
        if (b.getAttribute('aria-pressed') === String(on)) continue;
        b.setAttribute('aria-pressed', String(on));
        if (on)
          requestAnimationFrame(() => {
            const left = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
            chips.scrollTo({ left, behavior: reducedMotion() ? 'auto' : 'smooth' });
          });
      }
      chips.hidden = list.length < 2;
    }
    function activateProperty(wanted: Property, notify = true) {
      if (wanted.key === key && mode !== 'picker') return;
      sliders.finish();
      const direction = chipKeys.indexOf(wanted.key) < chipKeys.indexOf(key) ? -1 : 1;
      key = wanted.key;
      remembered = key;
      if (design && notify) {
        const transform =
          wanted.key === 'furniture-rotation'
            ? 'rotate'
            : wanted.key === 'furniture-elevation'
              ? 'elevation'
              : /^furniture-(width|depth|height)$/.test(wanted.key)
                ? 'resize'
                : 'move';
        panel.dispatchEvent(new CustomEvent('planner:deck-tool', { detail: { transform, key } }));
      }
      if (mode !== 'pill' && mode !== 'full') setMode('pill');
      else sync();
      if (usesDeck() && mode === 'pill' && !reducedMotion())
        active?.node.animate(
          [
            { opacity: 0, transform: `translateX(${26 * direction}px)` },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 360, easing: 'cubic-bezier(.2,.9,.25,1)' },
        );
    }
    // A handle on the object was grabbed: the panel shows the same property.
    panel.addEventListener('planner:show-property', (event) => {
      if (!isOpen() || !usesDeck()) return;
      const wanted = items.find((p) => p.key === (event as CustomEvent<string>).detail);
      if (wanted) activateProperty(wanted);
    });
    const originalCloseLabel = fullClose.getAttribute('aria-label') ?? 'Close properties';

    const editor = installInspectorEditor(panel, body);
    let manuallyDocked = false,
      resting: Placement | null = null;
    let mode: Mode = 'pill',
      items: Property[] = [],
      active: Property | undefined,
      key = '',
      context = '',
      wasOpen = false,
      signature = '',
      remembered = '',
      marked: HTMLElement[] = [],
      scheduled = false;
    let gesture: {
      id: number;
      x: number;
      y: number;
      left: number;
      top: number;
      moved: boolean;
    } | null = null;
    let scrub: {
      id: number;
      x: number;
      initial: number;
      quantum: number;
      range: HTMLInputElement;
      moved: boolean;
    } | null = null;
    let noChoose = false,
      noValue = false;
    const isOpen = () =>
      compact.matches &&
      panel.classList.contains('open') &&
      app.classList.contains('is-3d') === (id === 'design-inspector');
    function clearMarks() {
      for (const node of marked) {
        node.removeAttribute('data-quick-active');
        node.removeAttribute('data-quick-path');
      }
      marked = [];
    }
    function mark(p: Property) {
      clearMarks();
      p.node.dataset.quickActive = '';
      marked.push(p.node);
      for (let n = p.node.parentElement; n && n !== body; n = n.parentElement) {
        n.dataset.quickPath = '';
        marked.push(n);
      }
      body.dataset.quickPath = '';
      marked.push(body);
    }
    function hasSelection() {
      return id === 'inspector'
        ? app.classList.contains('has-2d-selection')
        : $('view3d').classList.contains('has-selection');
    }
    function selectionBounds(): Bounds | null {
      if (!hasSelection() || manuallyDocked) return null;
      if (id === 'inspector') {
        const selected = $('studio-selection-name').dataset.planKey;
        const el = selected
          ? document.querySelector<SVGElement>('#plan [data-id="' + CSS.escape(selected) + '"]')
          : null;
        if (!el) return null;
        const r = el.getBoundingClientRect();
        // Thin walls/measurements still have a real footprint.
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }
      const host = $('three-canvas');
      try {
        const b = JSON.parse(host.dataset.selectionBounds ?? 'null') as Bounds | null;
        if (!b) return null;
        const r = host.getBoundingClientRect();
        return {
          left: b.left + r.left,
          top: b.top + r.top,
          right: b.right + r.left,
          bottom: b.bottom + r.top,
        };
      } catch {
        return null;
      }
    }
    function currentContext() {
      const selected = $('studio-selection-name');
      return id === 'inspector'
        ? (selected.dataset.planKey ?? 'project')
        : (selected.dataset.threeKey ?? 'project');
    }
    function focus(el: HTMLElement) {
      el.focus({ preventScroll: true });
    }
    function setMode(next: Mode, focusControl = false) {
      if (mode === next) return;
      const before = panel.getBoundingClientRect();
      panel.getAnimations().forEach((animation) => animation.cancel());
      if (mode === 'edit' && body.contains(document.activeElement))
        (document.activeElement as HTMLElement)?.blur();
      if (mode === 'edit' && next !== 'edit') sliders.finish();
      if (mode === 'full') editor.capture();
      if (next === 'pill' || next === 'full') resting = null;
      mode = next;
      clearMarks();
      sync();
      updateInert();
      if (usesDeck()) grow(before);
      if (focusControl) {
        if (usesDeck()) focus(expand);
        else if (next === 'full') focus(fullClose);
        else if (next === 'picker')
          focus(
            picker.querySelector<HTMLElement>('[aria-pressed=true]') ??
              picker.querySelector<HTMLElement>('button') ??
              choose,
          );
        else if (next === 'pill') focus(value);
      }
    }
    let entering = false,
      wasDeck = false;
    /** Where the element sits on screen, or where it was last touched. */
    function elementBox() {
      const r = selectionBounds();
      if (!r) return touched;
      const width = clamp(r.right - r.left, 60, 220),
        height = clamp(r.bottom - r.top, 36, 120);
      return (touched = new DOMRect(
        (r.left + r.right - width) / 2,
        (r.top + r.bottom - height) / 2,
        width,
        height,
      ));
    }
    /** The glass travels between two boxes while the content stays in place. */
    function travel(el: HTMLElement, from: DOMRect, to: DOMRect, leaving = false) {
      const inset = (r: DOMRect) =>
        `${r.top - to.top}px ${to.right - r.right}px ${to.bottom - r.bottom}px ${r.left - to.left}px`;
      const last = leaving ? to : panel.getBoundingClientRect();
      const box = (r: DOMRect) =>
        leaving
          ? `${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px`
          : inset(r);
      return el.animate(
        [
          { inset: box(from), borderRadius: leaving ? '32px' : '16px' },
          { inset: box(last), ...(leaving ? { borderRadius: '16px' } : {}) },
        ],
        { duration: 500, easing: 'cubic-bezier(.3,1.16,.36,1)' },
      );
    }
    const contents = () => ([...panel.children] as HTMLElement[]).filter((el) => el !== glass);
    function grow(from: DOMRect, fresh = false) {
      if (reducedMotion() || typeof glass.animate !== 'function') return;
      const to = panel.getBoundingClientRect();
      if (!to.width || !from.width) return;
      travel(glass, from, to);
      for (const el of contents())
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 300,
          delay: fresh ? 120 : 60,
          fill: 'backwards',
        });
    }
    /** The panel is gone; its glass shrinks back into the element. */
    function leave() {
      if (reducedMotion() || !lastBox?.width || typeof glass.animate !== 'function') return;
      const ghost = document.createElement('span');
      ghost.className = 'panel-glass panel-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      app.append(ghost);
      travel(ghost, lastBox, elementBox(), true);
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 220,
        delay: 120,
        fill: 'both',
      }).onfinish = () => ghost.remove();
    }
    let lastBox: DOMRect | null = null;
    function setText(el: HTMLElement, text: string) {
      if (el.textContent !== text) el.textContent = text;
    }
    function fillPicker() {
      const choices = items;
      const sig = JSON.stringify([key, choices.map((p) => [p.key, p.label, p.locked])]);
      if (sig === signature) return;
      signature = sig;
      picker.replaceChildren(
        ...choices.map((p) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'quick-property-option';
          b.dataset.propertyKey = p.key;
          b.setAttribute('aria-pressed', String(p.key === key));
          const span = document.createElement('span');
          span.textContent = p.label;
          b.append(span);
          if (p.locked) {
            const i = document.createElement('span');
            i.innerHTML = icon('lock');
            b.append(i);
          }
          b.onclick = () => {
            key = p.key;
            setMode('pill');
            focus(value);
          };
          return b;
        }),
      );
    }
    function area(): Bounds {
      const a = app.getBoundingClientRect(),
        c = workspace.getBoundingClientRect(),
        canvas = $(id === 'inspector' ? 'plan' : 'three-canvas').getBoundingClientRect();
      const bounds =
        canvas.width > 0 && canvas.height > 0
          ? canvasControlBounds($(id === 'inspector' ? 'plan' : 'three-canvas'))
          : c;
      const left = Math.max(a.left, c.left, bounds.left) + 8;
      const top = Math.max(a.top, c.top, bounds.top) + 8;
      return {
        left,
        top,
        right: Math.max(left + 1, Math.min(a.right, c.right, bounds.right) - 8),
        bottom: Math.max(top + 50, Math.min(a.bottom, c.bottom, bounds.bottom) - 8),
      };
    }
    function place() {
      if (isOpen() && usesDeck()) {
        lastBox = panel.getBoundingClientRect();
        elementBox();
      }
      if (usesDeck() || !isOpen() || gesture || scrub) return;
      const a = app.getBoundingClientRect();
      if (mode === 'full') {
        const top = topbar.getBoundingClientRect().bottom - a.y;
        panel.style.setProperty('--quick-top', top + 'px');
        panel.style.setProperty('--quick-height', Math.max(0, a.bottom - a.y - top) + 'px');
        return;
      }
      const available = area(),
        { left, top, right, bottom } = available,
        w = panel.offsetWidth;
      const target = selectionBounds();
      const attached = target && attachedPlacement(target, available, w, 50);
      if (mode === 'pill' || !resting)
        resting = attached || anchoredPlacement(available, w, 50, anchor);
      const base = resting;
      const baseTop = clamp(base.top, top, bottom - 50);
      let edge = base.edge;
      const above = baseTop - top + 50,
        below = bottom - baseTop;
      if (
        mode !== 'pill' &&
        (edge === 'bottom' ? above : below) < 150 &&
        Math.max(above, below) > Math.min(above, below) + 40
      )
        edge = above > below ? 'bottom' : 'top';
      panel.dataset.quickEdge = edge;
      panel.style.setProperty(
        '--quick-max-height',
        Math.max(50, edge === 'bottom' ? above : below) + 'px',
      );
      const h = panel.offsetHeight;
      panel.dataset.quickAttached = String(!!attached);
      panel.style.setProperty('--quick-left', clamp(base.left, left, right - w) - a.x + 'px');
      panel.style.setProperty(
        '--quick-top',
        clamp(baseTop - (edge === 'bottom' ? Math.max(0, h - 50) : 0), top, bottom - h) -
          a.y +
          'px',
      );
    }
    function sync() {
      const open = isOpen();
      syncDeckShell();
      if (!open) {
        editor.sync(!compact.matches && panel.classList.contains('open'), currentContext());
        if (wasOpen) {
          if (wasDeck && compact.matches) leave();
          sliders.finish();
          clearMarks();
          mode = 'pill';
          key = '';
          context = '';
          gesture = null;
          scrub = null;
          resting = null;
        }
        wasOpen = false;
        header.hidden = true;
        picker.hidden = true;
        panel.removeAttribute('data-quick-mode');
        panel.removeAttribute('data-quick-selection');
        panel.removeAttribute('data-deck');
        panel.removeAttribute('data-quick-edge');
        fullClose.setAttribute('aria-label', originalCloseLabel);
        return;
      }
      if (!wasOpen) {
        mode = 'pill';
        key = '';
        context = '';
        entering = true;
      }
      wasOpen = true;
      wasDeck = usesDeck();
      const nextContext = currentContext();
      if (nextContext !== context) {
        sliders.finish();
        manuallyDocked = false;
        resting = null;
        // A drill-down from the dedicated editor (e.g. wall → opening)
        // stays in that editor. Only quick interactions reset to the pill.
        if (mode !== 'full') mode = 'pill';
        key = '';
        context = nextContext;
        clearMarks();
      }
      items = quickProperties(body);
      const intent = panel.dataset.quickIntent;
      if (intent) {
        delete panel.dataset.quickIntent;
        const wanted = items.find(
          (p) => p.key === intent || (p.key.startsWith('group:') && p.key.endsWith('-' + intent)),
        );
        if (wanted) {
          key = wanted.key;
          remembered = key;
          mode = !usesDeck() && wanted.key.startsWith('group:') ? 'edit' : 'pill';
        }
      }
      active =
        items.find((p) => p.key === key) ??
        (usesDeck() ? items.find((p) => p.key === remembered) : undefined) ??
        defaultQuickProperty(items);
      key = active?.key ?? '';
      if (usesDeck()) {
        setText(
          nameText,
          design
            ? clean(title.textContent) || t('Properties')
            : t($('studio-selection-name').dataset.plan || 'Properties'),
        );
        const detail = $('studio-selection-name').dataset;
        setText(detailText, t((design ? detail.threePlace : detail.planPlace) ?? ''));
        identityName.title = design ? t('Locate selected object') : (nameText.textContent ?? '');
        identityName.disabled =
          !design || $('three-selected').hasAttribute('disabled') || !hasSelection();

        if (panel.dataset.deckProperty !== key) panel.dataset.deckProperty = key;
        syncChips();
      }
      if (!active && mode !== 'full') mode = usesDeck() ? 'full' : 'pill';
      panel.dataset.quickMode = mode;
      panel.toggleAttribute('data-deck', usesDeck());
      panel.dataset.quickSelection = String(hasSelection());
      editor.sync(mode === 'full', context, active?.node);
      header.hidden = usesDeck() || mode === 'full';
      picker.hidden = mode !== 'picker';
      quickDone.setAttribute('aria-label', t('Done'));
      quickDone.title = t('Done');
      const expandLabel = t(usesDeck() && mode === 'full' ? 'Show one property' : 'All properties');
      expand.title = expandLabel;
      expand.setAttribute('aria-expanded', String(mode === 'full'));
      close.title = t('Close properties');
      expand.setAttribute('aria-label', expandLabel);
      close.setAttribute('aria-label', t('Close properties'));
      choose.setAttribute(
        'aria-label',
        active ? t('Choose property') + ': ' + active.label : t('All properties'),
      );
      choose.setAttribute('aria-expanded', String(mode === 'picker'));
      setText(label, active?.label || t('Properties'));
      choose.title = active?.label || t('Properties');
      const display =
        active?.value ||
        clean(body.querySelector('.section-title')?.textContent) ||
        clean(title.textContent) ||
        t('Details');
      setText(valueText, display);
      value.title = display;
      value.setAttribute(
        'aria-label',
        active
          ? `${active.label}: ${display}${active.locked ? ' · ' + t('Read only') : ''}`
          : t('All properties'),
      );
      value.setAttribute('aria-expanded', String(mode === 'edit'));
      value.classList.toggle('quick-locked', !!active?.locked);
      value.classList.toggle('quick-scrubbable', !!active?.range && !active.locked);
      swatch.hidden = !active?.color;
      swatch.style.backgroundColor = active?.color || '';
      if (active && (mode === 'edit' || (usesDeck() && mode !== 'full'))) {
        if (body.querySelector('[data-quick-active]') !== active.node) clearMarks();
        if (!active.node.hasAttribute('data-quick-active')) mark(active);
      } else if (marked.length) clearMarks();
      if (mode === 'picker') fillPicker();
      fullClose.setAttribute(
        'aria-label',
        mode === 'full' ? t('Back to quick properties') : originalCloseLabel,
      );
      place();
      if (entering) {
        entering = false;
        if (usesDeck()) grow(elementBox(), true);
      }
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        sync();
        updateInert();
      });
    }
    choose.onclick = () => {
      if (noChoose) {
        noChoose = false;
        return;
      }
      if (!items.length) setMode('full', true);
      else setMode(mode === 'picker' ? 'pill' : 'picker', true);
    };
    value.onclick = () => {
      if (noValue) {
        noValue = false;
        return;
      }
      if (!active) setMode('full', true);
      else if (active.locked) setMode('full', true);
      else {
        const toggle = active.node.querySelector<HTMLButtonElement>('[role=switch]');
        if (toggle) {
          toggle.click();
          setMode('pill');
        } else setMode(mode === 'edit' ? 'pill' : 'edit');
      }
    };
    expand.onclick = () => setMode(usesDeck() && mode === 'full' ? 'pill' : 'full', true);
    const deselect = () =>
      id === 'inspector' ? $('clear-selection').click() : $('studio-select').click();
    close.onclick = () => {
      sliders.finish();
      if (usesDeck() && hasSelection()) deselect();
      else {
        fullClose.click();
        if (!usesDeck()) focus($('mobile-menu'));
      }
    };
    quickDone.onclick = () => close.click();
    fullDone.onclick = () => {
      sliders.finish();
      if (isOpen() && mode === 'full') setMode('pill', true);
      else fullClose.click();
    };
    fullClose.addEventListener(
      'click',
      (e) => {
        if (isOpen() && mode === 'full' && e.isTrusted) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setMode('pill', true);
        }
      },
      true,
    );
    // Drag from the property name; a click still opens the native-sized picker.
    choose.addEventListener('pointerdown', (e) => {
      if (usesDeck() || e.button !== 0 || mode !== 'pill') return;
      const r = panel.getBoundingClientRect(),
        a = app.getBoundingClientRect();
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: r.x - a.x,
        top: r.y - a.y,
        moved: false,
      };
      noChoose = false;
      choose.setPointerCapture(e.pointerId);
    });
    choose.addEventListener('pointermove', (e) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x,
        dy = e.clientY - gesture.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 8) return;
      gesture.moved = true;
      panel.classList.add('quick-dragging');
      const a = app.getBoundingClientRect(),
        c = area(),
        r = panel.getBoundingClientRect();
      panel.style.setProperty(
        '--quick-left',
        clamp(gesture.left + dx, c.left - a.x, c.right - a.x - r.width) + 'px',
      );
      panel.style.setProperty(
        '--quick-top',
        clamp(gesture.top + dy, c.top - a.y, c.bottom - a.y - r.height) + 'px',
      );
    });
    const stopDrag = (e: PointerEvent) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      if (gesture.moved) {
        const r = panel.getBoundingClientRect();
        anchor = normalizedAnchor(area(), r.width, 50, r.left, r.top);
        manuallyDocked = true;
        resting = null;
        remember();
        noChoose = true;
      }
      gesture = null;
      panel.classList.remove('quick-dragging');
      place();
    };
    choose.addEventListener('pointerup', stopDrag);
    choose.addEventListener('pointercancel', stopDrag);
    choose.addEventListener('lostpointercapture', stopDrag);
    choose.addEventListener('keydown', (e) => {
      if (!e.shiftKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
        return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        anchor.x = e.key === 'ArrowRight' ? 1 : 0;
      else anchor.y = e.key === 'ArrowDown' ? 1 : 0;
      manuallyDocked = true;
      resting = null;
      remember();
      place();
    });
    value.addEventListener('pointerdown', (e) => {
      noValue = false;
      if (e.button !== 0 || !active?.range || active.locked) return;
      const range = active.range;
      scrub = {
        id: e.pointerId,
        x: e.clientX,
        initial: Number(range.value),
        quantum: Number(range.dataset.quantum),
        range,
        moved: false,
      };
      noValue = false;
      value.setPointerCapture(e.pointerId);
    });
    value.addEventListener('pointermove', (e) => {
      if (!scrub || scrub.id !== e.pointerId) return;
      const dx = e.clientX - scrub.x;
      if (!scrub.moved && Math.abs(dx) < 6) return;
      if (!scrub.moved) {
        scrub.moved = true;
        sliders.start(scrub.range, e.pointerId);
      }
      sliders.update(scrub.range, scrub.initial + Math.round(dx / 5) * scrub.quantum);
    });
    const stopScrub = (e: PointerEvent) => {
      if (!scrub || scrub.id !== e.pointerId) return;
      if (scrub.moved) {
        noValue = true;
        if (e.type === 'pointercancel') sliders.cancel();
        else sliders.finish();
      }
      scrub = null;
      place();
    };
    value.addEventListener('pointerup', stopScrub);
    value.addEventListener('pointercancel', stopScrub);
    value.addEventListener('lostpointercapture', stopScrub);
    picker.addEventListener('keydown', (e) => {
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const buttons = [...picker.querySelectorAll('button')];
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? buttons.length - 1
            : clamp(i + (e.key === 'ArrowUp' ? -1 : 1), 0, buttons.length - 1);
      buttons[next]?.focus();
    });
    body.addEventListener('change', schedule);
    body.addEventListener('click', (e) => {
      schedule();
      if (
        mode === 'edit' &&
        e.target instanceof Element &&
        e.target.closest('.material-swatch, .color-swatch, .segmented button')
      )
        queueMicrotask(() => setMode('pill', true));
    });
    const observer = new MutationObserver(schedule);
    const source = body.querySelector<HTMLElement>(
      id === 'inspector' ? '#properties' : '#design-properties',
    )!;
    const options: MutationObserverInit = {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'value',
        'aria-pressed',
        'aria-checked',
        'aria-label',
        'hidden',
        'disabled',
        'selected',
        'data-display',
        'data-canonical',
        'style',
        'class',
      ],
    };
    observer.observe(source, options);
    const settings = body.querySelector('.measurement-settings');
    if (settings) observer.observe(settings, options);
    observer.observe(editor.actions, { childList: true });
    observer.observe(editor.additional, { childList: true });
    observer.observe(panel, {
      attributes: true,
      attributeFilter: ['class', 'data-quick-intent', 'data-editor-kind', 'data-editor-preview'],
    });
    observer.observe($('studio-selection-name'), {
      attributes: true,
      attributeFilter: ['data-plan-key', 'data-three-key'],
    });
    observer.observe(title, { childList: true, characterData: true, subtree: true });
    new ResizeObserver(place).observe(panel);
    return {
      panel,
      marker,
      sync: schedule,
      place,
      isOpen,
      full: () => isOpen() && mode === 'full',
      selection: hasSelection,
      context: currentContext,
      escape: () => {
        if (!isOpen()) return false;
        if (mode !== 'pill' && (!usesDeck() || items.length)) setMode('pill', true);
        else if (hasSelection()) {
          if (id === 'inspector') $('clear-selection').click();
          else $('studio-select').click();
        } else close.click();
        return true;
      },
      pickerOutside: (target: Node) => {
        if (isOpen() && (mode === 'picker' || mode === 'edit') && !panel.contains(target))
          setMode('pill');
      },
    };
  }
  const framed = { plan: '', three: '' };
  function updateInert() {
    const planAdaptive = controllers[0].isOpen() && controllers[0].selection();
    const full = controllers[0].full() && !planAdaptive;
    app.classList.toggle('plan-adaptive', planAdaptive);
    app.classList.toggle('plan-focused', planAdaptive && controllers[0].full());
    const adaptive = controllers[1].isOpen(),
      focused = controllers[1].full();
    app.classList.toggle('three-adaptive', adaptive);
    app.classList.toggle('three-focused', focused);
    // Bring what was selected into the area the panel leaves free.
    for (const [i, view] of (['plan', 'three'] as const).entries()) {
      const c = controllers[i],
        framing = c.isOpen() && c.selection() ? c.context() + (c.full() ? ':full' : '') : '';
      if (framing === framed[view]) continue;
      framed[view] = framing;
      document.dispatchEvent(
        new CustomEvent('planner:frame-selection', { detail: { view, framed: !!framing } }),
      );
    }
    workspace.inert = full;
    bar.inert = full;
    dock.inert = full;
    viewDock.inert = full;
    app.classList.toggle('properties-full', full);
  }
  function layout() {
    for (const c of controllers) {
      if (compact.matches) app.append(c.panel);
      else c.marker.after(c.panel);
      c.sync();
    }
    updateInert();
  }
  compact.addEventListener('change', layout);
  layout();
  const resize = new ResizeObserver(() => controllers.forEach((c) => c.place()));
  resize.observe(app);
  resize.observe(workspace);
  resize.observe(dock);
  resize.observe(bar);
  let frame = 0;
  const placeFrame = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      controllers.forEach((c) => c.place());
    });
  };
  const geometry = new MutationObserver(placeFrame);
  geometry.observe($('plan'), {
    attributes: true,
    attributeFilter: ['viewBox'],
    childList: true,
    subtree: true,
  });
  geometry.observe($('three-canvas'), {
    attributes: true,
    attributeFilter: ['data-selection-bounds'],
  });
  document.addEventListener('pointerup', placeFrame, true);
  document.addEventListener(
    'pointerup',
    (e) => {
      if (e.target instanceof Node && workspace.contains(e.target))
        touched = new DOMRect(e.clientX - 50, e.clientY - 26, 100, 52);
    },
    true,
  );
  compact.addEventListener('change', placeFrame);
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target instanceof Node) controllers.forEach((c) => c.pickerOutside(e.target as Node));
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || $<HTMLDialogElement>('modal').open) return;
      if (
        e.target instanceof HTMLInputElement &&
        e.target.hasAttribute('data-dimension') &&
        e.target.dataset.display !== e.target.value
      )
        return;
      if (
        e.target instanceof HTMLInputElement &&
        e.target.matches('[data-range-for]') &&
        (planSliders.editing() || designSliders.editing())
      )
        return;
      if (controllers.some((c) => c.escape())) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
}
