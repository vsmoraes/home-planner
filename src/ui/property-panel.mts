import { COMPACT_LAYOUT_QUERY } from './mobile-layout.mjs';
import type { SliderBinding } from './dimensions.mjs';
import { t } from '../i18n/i18n.mjs';
import { installInspectorEditor } from './inspector-editor.mjs';
import type { Bounds } from './inspector-placement.mjs';

// Presentation only: keep the original inspector subtree, IDs, event handlers,
// validation, localization and undo transactions. Never duplicate a field.
/** Small shows one property of what is selected; large shows all of them. */
type Size = 'small' | 'large';
type Property = {
  key: string;
  label: string;
  node: HTMLElement;
  value: string;
  locked: boolean;
};
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const clean = (v: string | null | undefined) => (v ?? '').trim();
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(min, max), Math.max(min, n));
function isAvailable(node: HTMLElement) {
  return !node.closest('[hidden], details');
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
      // are useful context in the small panel and remain explicitly read-only.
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
      add({
        key: field.id || 'language',
        label,
        node,
        value,
        locked: field.disabled || (field instanceof HTMLInputElement && field.readOnly),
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
      add({ key, label, node, value, locked: first.disabled });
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
/** On phones the property editors are one panel above the dock, like every
 * other panel. It never hides the dock and never covers the header. */
export function installPropertyPanels({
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
  const workspace = app.querySelector<HTMLElement>('.workspace')!;
  let touched = new DOMRect(innerWidth / 2 - 50, innerHeight / 2 - 26, 100, 52);
  const controllers = [
    make('inspector', 'close-inspector', 'inspector-title', planSliders),
    make('design-inspector', 'design-close', 'design-title', designSliders),
  ];
  function make(id: string, closeId: string, titleId: string, sliders: SliderBinding) {
    const panel = $(id),
      body = panel.querySelector<HTMLElement>('.properties')!,
      desktopClose = $<HTMLButtonElement>(closeId),
      title = $(titleId),
      design = id === 'design-inspector';
    const marker = document.createComment('desktop inspector slot');
    panel.before(marker);
    const glass = document.createElement('span');
    glass.className = 'panel-glass';
    glass.setAttribute('aria-hidden', 'true');
    const header = document.createElement('div');
    header.className = 'panel-header window-header';
    const button = (cls: string, name: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'icon-btn ' + cls;
      b.innerHTML = icon(name);
      return b;
    };
    const close = button('panel-close window-secondary', 'x'),
      expand = button('panel-expand window-utility', 'chevron-up');
    const heading = document.createElement('button');
    heading.className = 'panel-name window-title';
    heading.type = 'button';
    heading.innerHTML = '<strong></strong><small></small>';
    const nameText = heading.querySelector('strong')!,
      detailText = heading.querySelector('small')!;
    heading.onclick = () => {
      if (design) $('three-selected').click();
    };
    header.append(close, heading, expand);
    const chips = document.createElement('div');
    chips.className = 'adaptive-tabs';
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', t('Choose property'));
    panel.prepend(glass, header, chips);
    const editor = installInspectorEditor(panel, body);

    let size: Size = 'small',
      items: Property[] = [],
      active: Property | undefined,
      key = '',
      remembered = '',
      context = '',
      wasOpen = false,
      marked: HTMLElement[] = [],
      scheduled = false,
      chipSignature = '',
      chipKeys: string[] = [],
      lastBox: DOMRect | null = null;
    const hasSelection = () =>
      design
        ? $('view3d').classList.contains('has-selection')
        : app.classList.contains('has-2d-selection');
    /** Elements and drawing tools have one property people reach for first.
     * Project settings are a list, so they always open in full. */
    const hasSmall = () =>
      items.length > 0 && (hasSelection() || (!design && app.classList.contains('has-2d-tool')));
    const isOpen = () =>
      compact.matches &&
      panel.classList.contains('open') &&
      app.classList.contains('is-3d') === design;
    function currentContext() {
      const selected = $('studio-selection-name').dataset;
      return (design ? selected.threeKey : selected.planKey) ?? 'project';
    }

    function clearMarks() {
      for (const node of marked) {
        node.removeAttribute('data-property-active');
        node.removeAttribute('data-property-path');
      }
      marked = [];
    }
    function mark(p: Property) {
      clearMarks();
      p.node.dataset.propertyActive = '';
      marked.push(p.node);
      for (let n = p.node.parentElement; n && n !== body; n = n.parentElement) {
        n.dataset.propertyPath = '';
        marked.push(n);
      }
      body.dataset.propertyPath = '';
      marked.push(body);
    }
    function setText(el: HTMLElement, text: string) {
      if (el.textContent !== text) el.textContent = text;
    }
    function syncChips() {
      const list = chipProperties(items);
      chipKeys = list.map((p) => p.key);
      const short = (p: Property) => (shortLabels[p.key] ? t(shortLabels[p.key]) : p.label);
      const next = JSON.stringify(list.map((p) => [p.key, short(p), p.label]));
      if (next !== chipSignature) {
        chipSignature = next;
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
    function activateProperty(wanted: Property) {
      if (wanted.key === key) return;
      sliders.finish();
      const direction = chipKeys.indexOf(wanted.key) < chipKeys.indexOf(key) ? -1 : 1;
      key = wanted.key;
      remembered = key;
      if (design) {
        const transform =
          key === 'furniture-rotation'
            ? 'rotate'
            : key === 'furniture-elevation'
              ? 'elevation'
              : /^furniture-(width|depth|height)$/.test(key)
                ? 'resize'
                : 'move';
        panel.dispatchEvent(new CustomEvent('planner:deck-tool', { detail: { transform, key } }));
      }
      sync();
      if (size === 'small' && !reducedMotion())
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
      if (!isOpen()) return;
      const wanted = items.find((p) => p.key === (event as CustomEvent<string>).detail);
      if (wanted) activateProperty(wanted);
    });

    function selectionBounds(): Bounds | null {
      if (!hasSelection()) return null;
      if (!design) {
        const selected = $('studio-selection-name').dataset.planKey;
        const el = selected
          ? document.querySelector<SVGElement>('#plan [data-id="' + CSS.escape(selected) + '"]')
          : null;
        return el?.getBoundingClientRect() ?? null;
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
      const last = leaving ? to : panel.getBoundingClientRect();
      const box = (r: DOMRect) =>
        leaving
          ? `${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px`
          : `${r.top - to.top}px ${to.right - r.right}px ${to.bottom - r.bottom}px ${r.left - to.left}px`;
      return el.animate(
        [
          { inset: box(from), borderRadius: leaving ? '32px' : '16px' },
          { inset: box(last), ...(leaving ? { borderRadius: '16px' } : {}) },
        ],
        { duration: 500, easing: 'cubic-bezier(.3,1.16,.36,1)' },
      );
    }
    function grow(from: DOMRect, fresh = false) {
      if (reducedMotion() || typeof glass.animate !== 'function') return;
      const to = panel.getBoundingClientRect();
      if (!to.width || !from.width) return;
      travel(glass, from, to);
      for (const el of ([...panel.children] as HTMLElement[]).filter((el) => el !== glass))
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

    function setSize(next: Size) {
      if (size === next) return;
      const before = panel.getBoundingClientRect();
      panel.getAnimations().forEach((animation) => animation.cancel());
      sliders.finish();
      if (size === 'large') editor.capture();
      size = next;
      sync();
      announce();
      grow(before);
      expand.focus({ preventScroll: true });
    }
    function sync() {
      if (!isOpen()) {
        editor.sync(!compact.matches && panel.classList.contains('open'), currentContext());
        if (wasOpen) {
          if (compact.matches) leave();
          sliders.finish();
          clearMarks();
          size = 'small';
          key = '';
          context = '';
        }
        wasOpen = false;
        delete panel.dataset.panelSize;
        panel.removeAttribute('data-deck');
        return;
      }
      const entering = !wasOpen;
      wasOpen = true;
      const nextContext = currentContext();
      if (nextContext !== context) {
        sliders.finish();
        // Someone reading every property of one element keeps doing so on the next.
        if (context === 'project' || entering) size = 'small';
        key = '';
        context = nextContext;
        clearMarks();
      }
      items = quickProperties(body);
      const intent = panel.dataset.propertyIntent;
      if (intent) {
        delete panel.dataset.propertyIntent;
        const wanted = items.find(
          (p) => p.key === intent || (p.key.startsWith('group:') && p.key.endsWith('-' + intent)),
        );
        if (wanted) {
          key = wanted.key;
          remembered = key;
          size = 'small';
        }
      }
      active =
        items.find((p) => p.key === key) ??
        items.find((p) => p.key === remembered) ??
        defaultQuickProperty(items);
      key = active?.key ?? '';
      const choice = hasSmall();
      if (!choice) size = 'large';
      setText(
        nameText,
        hasSelection() || choice
          ? design
            ? clean(title.textContent) || t('Properties')
            : t($('studio-selection-name').dataset.plan || 'Properties')
          : clean(title.textContent),
      );
      const detail = $('studio-selection-name').dataset;
      setText(
        detailText,
        hasSelection() ? t((design ? detail.threePlace : detail.planPlace) ?? '') : '',
      );
      heading.title = design ? t('Locate selected object') : (nameText.textContent ?? '');
      heading.disabled = !design || $('three-selected').hasAttribute('disabled') || !hasSelection();
      syncChips();
      panel.toggleAttribute('data-deck', true);
      panel.dataset.panelSize = size;
      editor.sync(size === 'large', context, active?.node);
      expand.hidden = !choice;
      const expandLabel = t(size === 'large' ? 'Show one property' : 'All properties');
      expand.title = expandLabel;
      expand.setAttribute('aria-label', expandLabel);
      expand.setAttribute('aria-expanded', String(size === 'large'));
      close.title = t('Close properties');
      close.setAttribute('aria-label', t('Close properties'));
      if (active && size === 'small') {
        if (body.querySelector('[data-property-active]') !== active.node) clearMarks();
        if (!active.node.hasAttribute('data-property-active')) mark(active);
      } else if (marked.length) clearMarks();
      measure();
      if (entering) grow(elementBox(), true);
    }
    function measure() {
      if (!isOpen()) return;
      lastBox = panel.getBoundingClientRect();
      elementBox();
    }
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        sync();
        announce();
      });
    }
    expand.onclick = () => setSize(size === 'large' ? 'small' : 'large');
    close.onclick = () => {
      sliders.finish();
      if (hasSelection()) $(design ? 'studio-select' : 'clear-selection').click();
      else desktopClose.click();
    };
    body.addEventListener('change', schedule);
    body.addEventListener('click', schedule);
    const observer = new MutationObserver(schedule);
    const source = body.querySelector<HTMLElement>(design ? '#design-properties' : '#properties')!;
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
      attributeFilter: ['class', 'data-property-intent', 'data-editor-kind', 'data-editor-preview'],
    });
    observer.observe($('studio-selection-name'), {
      attributes: true,
      attributeFilter: ['data-plan-key', 'data-three-key'],
    });
    observer.observe(title, { childList: true, characterData: true, subtree: true });
    new ResizeObserver(measure).observe(panel);
    return {
      panel,
      marker,
      sync: schedule,
      measure,
      isOpen,
      large: () => isOpen() && size === 'large',
      selection: hasSelection,
      context: currentContext,
      escape: () => {
        if (!isOpen()) return false;
        if (size === 'large' && hasSmall()) setSize('small');
        else close.click();
        return true;
      },
    };
  }
  const framed = { plan: '', three: '' };
  /** Tell the rest of the app what is open, and bring what was selected into
   * the area that the panel leaves free. */
  function announce() {
    app.classList.toggle('plan-adaptive', controllers[0].isOpen());
    app.classList.toggle('three-adaptive', controllers[1].isOpen());
    for (const [i, view] of (['plan', 'three'] as const).entries()) {
      const c = controllers[i],
        framing = c.isOpen() && c.selection() ? c.context() + (c.large() ? ':large' : '') : '';
      if (framing === framed[view]) continue;
      framed[view] = framing;
      document.dispatchEvent(
        new CustomEvent('planner:frame-selection', { detail: { view, framed: !!framing } }),
      );
    }
  }
  function layout() {
    for (const c of controllers) {
      if (compact.matches) app.append(c.panel);
      else c.marker.after(c.panel);
      c.sync();
    }
    announce();
  }
  compact.addEventListener('change', layout);
  layout();
  new ResizeObserver(() => controllers.forEach((c) => c.measure())).observe(app);
  document.addEventListener(
    'pointerup',
    (e) => {
      if (e.target instanceof Node && workspace.contains(e.target))
        touched = new DOMRect(e.clientX - 50, e.clientY - 26, 100, 52);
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
