/** Keyboard focus for panels that are not modal: a panel opened from the
 * keyboard receives focus, Escape closes it from anywhere, and focus returns
 * to the button that opened it. Pointer users keep their place. */
const pairs: Record<string, [panel: string, close: string]> = {
  'furniture-catalog': ['object-panel', 'catalog-close'],
  'view-options': ['view-options-panel', 'view-options-close'],
  'studio-more': ['view-options-panel', 'view-options-close'],
  'precision-toggle': ['precision-panel', 'precision-close'],
  'adaptive-rooms': ['precision-panel', 'precision-close'],
  'more-tools': ['drawing-extra-tools', 'drawing-extra-close'],
  'mobile-menu': ['mobile-menu-panel', 'mobile-menu-close'],
  'studio-selection-edit': ['inspector', 'close-inspector'],
  'studio-selection-more': ['studio-action-sheet', 'studio-action-close'],
};
const visible = (node: HTMLElement | null) => !!node && node.getClientRects().length > 0;
export function focusInto(panel: HTMLElement) {
  const target = [
    ...panel.querySelectorAll<HTMLElement>('button,input,select,summary,[tabindex="0"]'),
  ].find((node) => visible(node) && !(node as HTMLButtonElement).disabled);
  target?.focus();
}
export function installPanelFocus(root: HTMLElement) {
  let opener: HTMLElement | null = null;
  root.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLElement>('button[id]');
    const pair = button && pairs[button.id];
    if (!button || !pair) return;
    opener = button;
    // A click without a pointer comes from Enter, Space or assistive tech.
    if (event.detail !== 0 || !event.isTrusted) return;
    requestAnimationFrame(() => {
      const panel = document.getElementById(pair[0]);
      if (panel && visible(panel)) focusInto(panel);
    });
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('dialog[open]')) return;
      const active = document.activeElement;
      // A field being edited uses Escape to restore its own value first.
      if (active?.matches('input[type=number]')) return;
      const open = Object.values(pairs).find(
        ([panel]) =>
          panel !== 'inspector' &&
          panel !== 'mobile-menu-panel' &&
          visible(document.getElementById(panel)),
      );
      if (!open) return;
      event.preventDefault();
      event.stopPropagation();
      document.getElementById(open[1])?.click();
      if (opener && visible(opener)) opener.focus();
    },
    true,
  );
}
