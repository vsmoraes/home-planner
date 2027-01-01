import type { Bounds } from './inspector-placement.mjs';

/** Screen-space safe area for floating controls. The renderer still gets the
 * entire stage; only auto-fit and on-object actions avoid overlapping UI. */
export function canvasControlBounds(host: Element): Bounds {
  const box = host.getBoundingClientRect();
  const result = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
  const app = document.getElementById('app');
  if (!app || app.classList.contains('walking') || app.classList.contains('immersive'))
    return result;
  const compact = app.dataset.layout !== 'desktop';
  const side = app.dataset.layout === 'compact-side';
  const plan = !app.classList.contains('is-3d');
  const controls = (selector: string) => {
    const node = document.querySelector(selector);
    if (!node || getComputedStyle(node).visibility === 'hidden') return null;
    const rect = node.getBoundingClientRect();
    if (
      rect.width <= 0 ||
      rect.height <= 0 ||
      rect.left >= box.right ||
      rect.right <= box.left ||
      rect.top >= box.bottom ||
      rect.bottom <= box.top
    )
      return null;
    return rect;
  };
  if (side) {
    const dock = controls('#mobile-dock');
    const nav = controls('#mobile-view-dock');
    const header = controls('.topbar');
    if (dock) result.left = Math.max(result.left, dock.right + 5);
    if (nav) result.right = Math.min(result.right, nav.left - 5);
    if (header) result.top = Math.max(result.top, header.bottom + 5);
  } else {
    const dock = controls(compact ? '#mobile-dock' : plan ? '.tools-panel' : '.three-edit-tools');
    const nav = controls(plan ? '.canvas-bottom' : '.three-bottom');
    if (dock) {
      if (compact) result.bottom = Math.min(result.bottom, dock.top - 5);
      else result.left = Math.max(result.left, dock.right + 5);
    }
    if (nav) result.bottom = Math.min(result.bottom, nav.top - 5);
    if (compact) {
      const header = controls('.topbar');
      if (header) result.top = Math.max(result.top, header.bottom + 5);
    }
  }
  if (compact) {
    // The context panel floats over the scene and covers part of it.
    const panel = controls(
      plan ? '#inspector.open[data-deck]' : '#design-inspector.open[data-deck]',
    );
    if (panel && side) result.right = Math.min(result.right, panel.left - 5);
    else if (panel) result.bottom = Math.min(result.bottom, panel.top - 8);
  }
  if (!compact) {
    const inspector = controls(plan ? '#inspector.open' : '#design-inspector.open');
    const precision = controls('#precision-panel:not([hidden])');
    if (inspector) result.right = Math.min(result.right, inspector.left - 5);
    if (precision) result.left = Math.max(result.left, precision.right + 5);
  }
  // An explicit editor may leave a particularly narrow stage. Preserve a
  // usable area instead of making handles disappear or producing negatives.
  if (result.right - result.left < 150) {
    result.left = box.left;
    result.right = box.right;
  }
  if (result.bottom - result.top < 130) {
    result.top = box.top;
    result.bottom = box.bottom;
  }
  return result;
}
