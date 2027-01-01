import { t } from '../i18n/i18n.mjs';

type Icon = (name: string) => string;

/** Use a single icon-only control shape without replacing any delegated
 * command, focus target or localized accessible name. */
export function windowAction(
  button: HTMLButtonElement,
  icon: Icon,
  symbol: string,
  label: string,
  kind: 'secondary' | 'primary' | 'utility',
) {
  button.classList.add('window-' + kind, 'icon-btn');
  button.innerHTML = icon(symbol);
  button.setAttribute('aria-label', label);
  button.title = label;
  return button;
}

export function sheetAction(button: HTMLElement, expanded: boolean) {
  button.classList.add('window-utility');
  button.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (expanded ? 'M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5' : 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5') +
    '"/></svg>';
  button.setAttribute('aria-expanded', String(expanded));
  const label = t(expanded ? 'Collapse' : 'Expand');
  button.setAttribute('aria-label', label);
  button.title = label;
}

/** All single-selection controls share the header's sliding glass lens.
 * The indicator is a pseudo-element, keeping button identity, tab order and
 * the state of the existing switch/selection handlers completely unchanged. */
export function installSlidingSegments(root: HTMLElement) {
  const selector =
    '.segmented:not(.header-view-switch),.editor-tabs,.adaptive-tabs,.design-tabs,.precision-row';
  const observed = new Set<HTMLElement>();
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(sync);
  };
  const resize = new ResizeObserver(schedule);
  function sync() {
    frame = 0;
    for (const group of observed) {
      if (!group.isConnected) {
        resize.unobserve(group);
        observed.delete(group);
      }
    }
    for (const group of root.querySelectorAll<HTMLElement>(selector)) {
      if (!observed.has(group)) {
        resize.observe(group);
        observed.add(group);
      }
      const buttons = [...group.children].filter(
        (el): el is HTMLButtonElement => el instanceof HTMLButtonElement && !el.hidden,
      );
      const selected = buttons.filter((b) =>
        b.matches('[aria-pressed=true],[aria-selected=true],.active'),
      );
      const exclusive =
        buttons.length > 1 &&
        selected.length === 1 &&
        buttons.every(
          (b) => b.matches('[aria-pressed],[aria-selected],.active') || group.matches('.segmented'),
        );
      if (!exclusive || !group.getClientRects().length || !selected[0]?.getClientRects().length) {
        if (group.hasAttribute('data-sliding-segments'))
          group.removeAttribute('data-sliding-segments');
        continue;
      }
      const active = selected[0];
      // The positioning parent is the group after the first pass.
      if (!group.hasAttribute('data-sliding-segments'))
        group.setAttribute('data-sliding-segments', '');
      // Layout coordinates: a panel that is still growing must not skew them.
      const values = {
        '--segment-left': active.offsetLeft,
        '--segment-top': active.offsetTop,
        '--segment-width': active.offsetWidth,
        '--segment-height': active.offsetHeight,
      };
      for (const [name, value] of Object.entries(values)) {
        const px = Math.round(value * 100) / 100 + 'px';
        if (group.style.getPropertyValue(name) !== px) group.style.setProperty(name, px);
      }
    }
  }
  new MutationObserver((changes) => {
    if (
      changes.some(({ target, type }) => {
        if (!(target instanceof Element)) return false;
        return type === 'childList' || !!target.closest(selector) || target.id === 'app';
      })
    )
      schedule();
  }).observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-pressed', 'aria-selected', 'class', 'hidden'],
  });
  schedule();
}

/** The phone dock shares one lens: it slides to the active tool, or to the
 * menu that is open, and fades away when nothing in the dock is active. */
export function installDockLens(dock: HTMLElement) {
  const groups = [...document.querySelectorAll<HTMLElement>('.tools-panel,#three-edit-tools')];
  for (const group of groups) {
    const lens = document.createElement('span');
    lens.className = 'dock-lens';
    lens.setAttribute('aria-hidden', 'true');
    group.prepend(lens);
  }
  let frame = 0;
  const sync = () => {
    frame = 0;
    for (const group of groups) {
      if (!dock.contains(group)) continue;
      const buttons = [...group.querySelectorAll<HTMLElement>('button')].filter(
        (b) => b.getClientRects().length,
      );
      const target =
        buttons.find((b) => b.getAttribute('aria-expanded') === 'true') ??
        buttons.find((b) => b.matches('.tool.active')) ??
        (group.matches('.tools-panel') && document.querySelector('#drawing-extra-grid .tool.active')
          ? buttons.find((b) => b.id === 'more-tools')
          : undefined);
      group.style.setProperty('--lens-on', target ? '1' : '0');
      if (!target) continue;
      const a = group.getBoundingClientRect(),
        b = target.getBoundingClientRect();
      group.style.setProperty('--lens-left', b.left - a.left + 'px');
      group.style.setProperty('--lens-width', b.width + 'px');
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(sync);
  };
  new ResizeObserver(schedule).observe(dock);
  const observer = new MutationObserver(schedule),
    options = {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-expanded', 'hidden'],
    };
  observer.observe(dock, options);
  observer.observe(document.getElementById('drawing-extra-grid')!, options);
  schedule();
}

/** The existing modal action nodes are moved, never cloned, into the shared
 * top bar. Non-confirmation actions (such as exporting a backup) remain in
 * the body. A dialog with no single primary command needs no fake Done button. */
export function standardizeModal(header: HTMLElement, actions: HTMLElement, icon: Icon) {
  const close = header.querySelector<HTMLButtonElement>('#modal-close')!;
  const primary = actions.querySelector<HTMLButtonElement>('.primary,.danger');
  const cancel = actions.querySelector<HTMLButtonElement>('#cancel');
  windowAction(close, icon, 'x', t(primary ? 'Cancel' : 'Close dialog'), 'secondary');
  header.prepend(close);
  if (cancel) {
    // Preserve the established ID and click handler for explicit cancellation.
    windowAction(cancel, icon, 'x', t('Cancel'), 'secondary');
    close.hidden = true;
    header.prepend(cancel);
  }
  if (primary) {
    const label = t(primary.textContent?.trim() || 'Done');
    const symbol = primary.classList.contains('danger')
      ? 'trash'
      : primary.id.startsWith('save-')
        ? 'save'
        : primary.id === 'create-variation'
          ? 'plus'
          : 'check';
    windowAction(primary, icon, symbol, label, 'primary');
    header.append(primary);
  } else {
    const spacer = document.createElement('span');
    spacer.className = 'window-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    header.append(spacer);
  }
  actions.hidden = !actions.childElementCount;
}
