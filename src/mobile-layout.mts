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
  const mobile = matchMedia('(max-width:900px)'),
    dock = requiredElement('#mobile-dock'),
    menu = requiredElement('#mobile-menu-panel'),
    toggle = requiredElement('#mobile-menu');
  const tools = requiredElement('.tools-panel'),
    catalog = requiredElement('#furniture-catalog');
  const navs = [
    requiredElement('.canvas-bottom .navigation-controls'),
    requiredElement('.three-bottom .navigation-controls'),
  ];
  const controls = [
    'project-settings',
    'project-btn',
    'export-btn',
    'help-btn',
    'grid-toggle',
    'snap-toggle',
    'dim-toggle',
    'fit-btn',
    'three-cutaway',
    'three-top',
    'three-reset',
  ].map((id) => requiredElement('#' + id));
  const movable = [tools, catalog, ...navs, ...controls],
    slots = new Map(
      movable.map((el) => {
        const marker = document.createComment('desktop slot');
        el.before(marker);
        return [el, marker] as const;
      }),
    );
  function closeMenu() {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function update() {
    closeMenu();
    for (const [el, marker] of slots) marker.after(el);
    if (!mobile.matches) return;
    const mode = getMode();
    dock.append(mode === '3d' ? catalog : tools, navs[mode === '3d' ? 1 : 0]);
    // Inactive navigation remains in the hidden view, not in the dock.
    menu.append(...controls);
    for (const el of controls) {
      const three = el.id.startsWith('three-'),
        plan = ['grid-toggle', 'snap-toggle', 'dim-toggle', 'fit-btn'].includes(el.id);
      el.hidden = three ? mode !== '3d' : plan ? mode === '3d' : false;
    }
  }
  toggle.onclick = () => {
    menu.hidden = !menu.hidden;
    toggle.setAttribute('aria-expanded', String(!menu.hidden));
  };
  menu.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('button')) closeMenu();
  });
  document.addEventListener('pointerdown', (e) => {
    if (
      !menu.hidden &&
      e.target instanceof Node &&
      !menu.contains(e.target) &&
      !toggle.contains(e.target)
    )
      closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      closeMenu();
      toggle.focus();
    }
  });
  mobile.addEventListener('change', () => {
    if (!mobile.matches) controls.forEach((el) => (el.hidden = false));
    update();
  });
  update();
  return update;
}
