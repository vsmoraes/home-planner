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
      const geom = group.getBoundingClientRect();
      const bounds = active.getBoundingClientRect();
      const values = {
        '--segment-left': bounds.left - geom.left + group.scrollLeft - group.clientLeft,
        '--segment-top': bounds.top - geom.top + group.scrollTop - group.clientTop,
        '--segment-width': bounds.width,
        '--segment-height': bounds.height,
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
