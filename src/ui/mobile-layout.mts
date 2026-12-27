import { cancelDismiss, dismissWithMotion } from './motion.mjs';
// The same controls move between desktop slots and the mobile dock; there are
// no duplicate IDs, disconnected handlers, or second project state.
const levels = ['collapsed', 'compact', 'expanded'] as const;
export type SheetLevel = (typeof levels)[number];
export function sheetLevel(value: unknown): SheetLevel {
  return value === 'collapsed' || value === 'compact' || value === 'expanded' ? value : 'compact';
}
export function nextSheetLevel(level: unknown, delta: number): SheetLevel {
  return levels[Math.max(0, Math.min(2, levels.indexOf(sheetLevel(level)) + delta))];
}
export function bindSheetGrip(
  panel: HTMLElement,
  onChange: (level: SheetLevel) => void,
  getLevel: () => SheetLevel,
) {
  const grip = panel.querySelector<HTMLElement>('.sheet-grip');
  if (!grip) return;
  let gesture: { id: number; y: number } | null = null,
    suppress = false;
  grip.addEventListener('pointerdown', (e) => {
    gesture = { id: e.pointerId, y: e.clientY };
    suppress = false;
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointerup', (e) => {
    if (gesture?.id !== e.pointerId) return;
    const dy = e.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dy) > 22) {
      suppress = true;
      onChange(nextSheetLevel(getLevel(), dy < 0 ? 1 : -1));
    }
  });
  grip.addEventListener('pointercancel', () => {
    gesture = null;
    suppress = false;
  });
  grip.addEventListener('click', () => {
    if (suppress) {
      suppress = false;
      return;
    }
    onChange(
      getLevel() === 'expanded' ? 'compact' : getLevel() === 'collapsed' ? 'compact' : 'expanded',
    );
  });
}
function requiredElement(selector: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing mobile layout element: ${selector}`);
  return el;
}
export function installMobileLayout({ getMode }: { getMode: () => string }) {
  const mobile = matchMedia('(max-width:900px)');
  const dock = requiredElement('#mobile-dock');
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
  mobile.addEventListener('change', update);
  update();
  return update;
}
