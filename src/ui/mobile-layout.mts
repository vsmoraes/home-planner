import { cancelDismiss, dismissWithMotion } from './motion.mjs';
// The same controls move between desktop slots and the mobile dock; there are
// no duplicate IDs, disconnected handlers, or second project state.
export const COMPACT_LAYOUT_QUERY = '(max-width:900px), (max-width:1100px) and (max-height:600px)';
export const SIDE_LAYOUT_QUERY =
  '(min-width:560px) and (max-width:1100px) and (max-height:600px) and (orientation:landscape)';
export const isCompactLayout = () => matchMedia(COMPACT_LAYOUT_QUERY).matches;

function requiredElement(selector: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing mobile layout element: ${selector}`);
  return el;
}
export function installMobileLayout({ getMode }: { getMode: () => string }) {
  const mobile = matchMedia(COMPACT_LAYOUT_QUERY),
    side = matchMedia(SIDE_LAYOUT_QUERY);
  const app = requiredElement('#app');
  const desiredLayout = () =>
    mobile.matches ? (side.matches ? 'compact-side' : 'compact-sheet') : 'desktop';
  const layout = () => {
    app.dataset.layout = desiredLayout();
  };
  // iOS/Android keyboards can resize only the visual viewport. Keep the
  // editing shell inside it, but never react to pinch zoom.
  const viewport = window.visualViewport;
  const fitViewport = () => {
    const normalScale = viewport && Math.abs(viewport.scale - 1) < 0.02;
    if (normalScale) app.style.setProperty('--studio-visual-height', viewport.height + 'px');
    else app.style.removeProperty('--studio-visual-height');
    const keyboard = !!normalScale && viewport.height < innerHeight - 120;
    app.classList.toggle('keyboard-open', keyboard);
    if (keyboard)
      requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(field instanceof HTMLElement)) return;
        const scroll = field.closest<HTMLElement>('.properties');
        if (!scroll) return;
        const r = field.getBoundingClientRect(),
          b = scroll.getBoundingClientRect();
        if (r.bottom > b.bottom - 10) scroll.scrollTop += r.bottom - b.bottom + 10;
        else if (r.top < b.top + 10) scroll.scrollTop -= b.top - r.top + 10;
      });
  };
  viewport?.addEventListener('resize', fitViewport);
  fitViewport();
  const dock = requiredElement('#mobile-dock');
  const viewDock = requiredElement('#mobile-view-dock');
  const planNavigation = requiredElement('.canvas-bottom');
  const designNavigation = requiredElement('.three-bottom');
  const menu = requiredElement('#mobile-menu-panel');
  const toggle = requiredElement('#mobile-menu');
  const tools = requiredElement('.tools-panel');
  const catalog = requiredElement('#furniture-catalog');
  const editTools = requiredElement('#three-edit-tools');
  const drawingMenu = requiredElement('#drawing-extra-tools');
  const drawingGrid = requiredElement('#drawing-extra-grid');
  const projectGrid = requiredElement('#studio-project-grid');
  const controls = ['project-settings', 'project-btn', 'export-btn', 'redo'].map((id) =>
    requiredElement('#' + id),
  );
  const secondary = [...document.querySelectorAll<HTMLElement>('#tool-list [data-tool]')].filter(
    (el) => ['window', 'column', 'label', 'pan'].includes(el.dataset.tool ?? ''),
  );
  const viewControls = ['three-cutaway', 'three-top'].map((id) => requiredElement('#' + id));
  const panels = ['view-options-panel', 'precision-panel'].map((id) => requiredElement('#' + id));
  const movable = [
    tools,
    catalog,
    editTools,
    drawingMenu,
    ...secondary,
    ...controls,
    ...panels,
    ...viewControls,
    planNavigation,
    designNavigation,
  ];
  const slots = new Map(
    movable.map((el) => {
      const marker = document.createComment('desktop slot');
      el.before(marker);
      return [el, marker] as const;
    }),
  );
  function closeMenu() {
    cancelDismiss(menu);
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function update() {
    layout();
    closeMenu();
    for (const [el, marker] of slots) marker.after(el);
    for (const el of secondary) {
      if (mobile.matches || ['label', 'pan'].includes(el.dataset.tool ?? ''))
        drawingGrid.append(el);
    }
    if (!mobile.matches) {
      requiredElement('.precision-shortcuts').prepend(requiredElement('#three-cutaway'));
      return;
    }
    if (getMode() === '3d') {
      dock.append(editTools);
      editTools.insertBefore(catalog, requiredElement('#studio-more'));
    } else dock.append(tools);
    if (side.matches) viewDock.append(getMode() === '3d' ? designNavigation : planNavigation);
    dock.before(drawingMenu, ...panels);
    projectGrid.append(...controls);
    requiredElement('#studio-view-buttons').append(...viewControls);
  }
  toggle.onclick = () => {
    cancelDismiss(menu);
    menu.hidden = !menu.hidden;
    toggle.setAttribute('aria-expanded', String(!menu.hidden));
  };
  requiredElement('#mobile-menu-close').onclick = () => {
    dismissWithMotion(menu, closeMenu);
    toggle.focus();
  };
  menu.addEventListener('click', (e) => {
    if (
      e.target instanceof Element &&
      e.target.closest('button') &&
      !e.target.closest('#mobile-menu-close')
    )
      closeMenu();
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        closeMenu();
        toggle.focus();
        e.stopPropagation();
      }
    },
    true,
  );
  // At rotation both media queries can report a change. Reparent once, as
  // early as the resized viewport is known, without disturbing a stable dock.
  const syncLayout = () => {
    if (app.dataset.layout !== desiredLayout()) update();
  };
  window.addEventListener('resize', syncLayout);
  mobile.addEventListener('change', syncLayout);
  side.addEventListener('change', syncLayout);
  update();
  return update;
}
