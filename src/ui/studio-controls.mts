import { cancelDismiss, dismissWithMotion } from './motion.mjs';
import { t } from '../i18n/i18n.mjs';
import { COMPACT_LAYOUT_QUERY } from './mobile-layout.mjs';
// The visual shell delegates to the original editor commands. It owns only
// disclosure state, never project data, selection, or undo history.
type Icon = (name: string) => string;
type Action = { label: string; icon: string; target: string; danger?: boolean };
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing studio control: ' + id);
  return node as T;
};
const click = (id: string) => $(id).click();
export function installStudioControls(icon: Icon) {
  const app = $('app'),
    view = $('view3d'),
    mobile = matchMedia(COMPACT_LAYOUT_QUERY);
  const drawing = $('drawing-extra-tools'),
    project = $('mobile-menu-panel');
  const sheet = $('studio-action-sheet'),
    bar = $('studio-selection-bar');
  const inline = $('studio-inspector-menu'),
    inlineSection = $('studio-inspector-actions');
  const more = $('more-tools'),
    selectionMore = $('studio-selection-more');
  const inspectorMore = $('studio-inspector-more');
  const rooms = document.createElement('button');
  rooms.type = 'button';
  rooms.id = 'adaptive-rooms';
  rooms.className = 'action-tool adaptive-rooms';
  rooms.innerHTML = icon('layers') + '<span></span>';
  rooms.onclick = () => click('precision-toggle');
  $('three-edit-tools').append(rooms);
  const actions2: Action[] = [
    { label: 'Properties', icon: 'sliders', target: 'inspector-toggle' },
    { label: 'Delete', icon: 'trash', target: 'quick-delete', danger: true },
  ];
  const actions3: Action[] = [
    { label: 'Duplicate', icon: 'copy', target: 'quick-duplicate' },
    { label: 'Lock', icon: 'lock', target: 'precision-lock' },
    { label: 'Locate', icon: 'eye', target: 'three-selected' },
    { label: 'Material', icon: 'layers', target: 'studio-materials' },
    { label: 'Properties', icon: 'sliders', target: 'three-properties' },
    { label: 'Height', icon: 'vertical', target: 'studio-elevation-command' },
    { label: 'Extend', icon: 'plus', target: 'quick-module' },
    { label: 'Lock proportions', icon: 'lock', target: 'proportional-resize' },
    { label: 'Focus room', icon: 'eye', target: 'quick-focus-room' },
    { label: 'Cutout', icon: 'wall', target: 'quick-cutout' },
    { label: 'Delete', icon: 'trash', target: 'three-quick-delete', danger: true },
  ];
  const drawingActions: Action[] = [
    { label: 'Rectangle', icon: 'room', target: 'start-rectangle' },
    { label: 'Grid', icon: 'grid', target: 'grid-toggle' },
    { label: 'Snap', icon: 'magnet', target: 'snap-toggle' },
    { label: 'Dimensions', icon: 'measure', target: 'dim-toggle' },
    { label: 'Project properties', icon: 'sliders', target: 'project-settings' },
  ];
  function proxy(action: Action, after?: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'studio-menu-item' + (action.danger ? ' danger' : '');
    button.dataset.command = action.target;
    button.innerHTML = icon(action.icon) + '<span></span>';
    button.querySelector('span')!.textContent = action.label;
    button.addEventListener('click', () => {
      after?.();
      click(action.target);
    });
    return button;
  }
  $('drawing-extra-grid').append(...drawingActions.map((a) => proxy(a, () => setDrawing(false))));
  const projectGrid = $('studio-project-grid');
  projectGrid.append(
    proxy({ label: 'New plan', icon: 'plus', target: 'studio-new-plan' }),
    proxy({ label: 'Undo', icon: 'undo', target: 'undo' }),
  );
  function setDrawing(open: boolean) {
    cancelDismiss(drawing);
    if (drawing.hidden === open) drawing.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    document.querySelector('.tools-panel')?.classList.toggle('more-open', open);
  }
  function setSheet(open: boolean) {
    cancelDismiss(sheet);
    if (sheet.hidden === open) sheet.hidden = !open;
    selectionMore.setAttribute('aria-expanded', String(open));
  }
  function setInline(open: boolean) {
    cancelDismiss(inline);
    inline.hidden = !open;
    inspectorMore.setAttribute('aria-expanded', String(open));
    if (open) inline.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  function closeProject() {
    cancelDismiss(project);
    if (!project.hidden) project.hidden = true;
    $('mobile-menu').setAttribute('aria-expanded', 'false');
  }
  function closeEditingPanels() {
    if ($('inspector').classList.contains('open')) click('close-inspector');
    if ($('design-inspector').classList.contains('open')) click('design-close');
    if ($('object-panel').classList.contains('catalog-open')) click('catalog-close');
    if (!$('view-options-panel').hidden) click('view-options-close');
    if (!$('precision-panel').hidden) click('precision-close');
  }
  // Existing app handlers own the commands. These listeners only manage disclosure.
  more.addEventListener('click', () => {
    if (more.getAttribute('aria-expanded') === 'true') {
      closeProject();
      setSheet(false);
      if (mobile.matches) closeEditingPanels();
      setDrawing(true);
    } else setDrawing(false);
  });
  $('drawing-extra-close').onclick = () => {
    dismissWithMotion(drawing, () => setDrawing(false));
    more.focus();
  };
  // The project toggle changes visibility in its own click handler. Close
  // competing panels first, before an observer can reconcile the new state.
  $('mobile-menu').addEventListener(
    'click',
    () => {
      if (project.hidden) {
        setDrawing(false);
        setSheet(false);
        closeEditingPanels();
      }
    },
    { capture: true },
  );
  $('studio-action-close').onclick = () => {
    dismissWithMotion(sheet, () => setSheet(false));
    selectionMore.focus();
  };
  selectionMore.onclick = () => {
    const open = sheet.hidden;
    if (open) {
      closeProject();
      setDrawing(false);
      closeEditingPanels();
    }
    setSheet(open);
  };
  $('studio-selection-edit').onclick = () => {
    setSheet(false);
    closeProject();
    setDrawing(false);
    click(app.classList.contains('is-3d') ? 'three-properties' : 'inspector-toggle');
  };
  inspectorMore.onclick = () => {
    if (inline.hidden) setInline(true);
    else dismissWithMotion(inline, () => setInline(false));
  };
  $('studio-plan-delete').onclick = () => click('quick-delete');
  $('studio-inspector-copy').onclick = () => click('quick-duplicate');
  for (const id of [
    'studio-more',
    'furniture-catalog',
    'studio-materials',
    'view-options',
    'precision-toggle',
    'three-properties',
    'inspector-toggle',
  ]) {
    $(id).addEventListener('click', () => {
      closeProject();
      setDrawing(false);
      setSheet(false);
      if (id !== 'studio-more' && id !== 'view-options' && !$('view-options-panel').hidden)
        click('view-options-close');
    });
  }
  let previousMode = '',
    previousSelection = '',
    previousCompact = false,
    previousTool = '',
    pendingAuto = false,
    signature = '';
  function fill(container: HTMLElement, actions: Action[], after?: () => void) {
    container.replaceChildren(...actions.map((a) => proxy(a, after)));
  }
  function synchronize() {
    const three = app.classList.contains('is-3d'),
      mode = three ? '3d' : '2d';
    const selection = three
      ? view.classList.contains('has-selection')
      : app.classList.contains('has-2d-selection');
    const name = $('studio-selection-name').dataset[three ? 'three' : 'plan'] || '';
    const detail = $('studio-selection-detail').dataset[three ? 'three' : 'plan'] || '';
    const currentSelection = selection
      ? $('studio-selection-name').dataset[three ? 'threeKey' : 'planKey'] || name
      : '';
    const tool =
      mode === '2d' && app.classList.contains('has-2d-tool')
        ? ($('studio-selection-name').dataset.planKey ?? '')
        : '';
    rooms.hidden = !mobile.matches || !three;
    const roomLabel = t('Rooms');
    if (rooms.lastElementChild?.textContent !== roomLabel)
      rooms.lastElementChild!.textContent = roomLabel;
    const label = $('studio-more').lastElementChild;
    const moreLabel = t(mobile.matches ? 'View' : 'More');
    if (label && label.textContent !== moreLabel) label.textContent = moreLabel;
    const selectionChanged = mode !== previousMode || currentSelection !== previousSelection;
    if (mobile.matches && (selectionChanged || !previousCompact || tool !== previousTool))
      pendingAuto = !!currentSelection || !!tool;
    if (!mobile.matches) pendingAuto = false;
    previousCompact = mobile.matches;
    previousTool = tool;
    if (selectionChanged) {
      setSheet(false);
      setInline(false);
      if (mode !== previousMode) {
        setDrawing(false);
        closeProject();
      }
      previousMode = mode;
      previousSelection = currentSelection;
    }
    if (more.getAttribute('aria-expanded') !== 'true' && !drawing.hidden) drawing.hidden = true;
    if (three && !drawing.hidden) setDrawing(false);
    // Open the existing property system once per new selection (including
    // newly placed objects and multi-select), unless a tool/catalog is active.
    const competing =
      !drawing.hidden ||
      !project.hidden ||
      !sheet.hidden ||
      (three &&
        (view.classList.contains('catalog-visible') ||
          !$('view-options-panel').hidden ||
          !$('precision-panel').hidden));
    if (pendingAuto && mobile.matches && !competing) {
      pendingAuto = false;
      const panel = $(three ? 'design-inspector' : 'inspector');
      if (!panel.classList.contains('open')) click(three ? 'three-properties' : 'inspector-toggle');
    }
    const inspectorOpen = three
      ? view.classList.contains('design-open')
      : $('inspector').classList.contains('open');
    const otherPanel =
      inspectorOpen ||
      (three &&
        (view.classList.contains('catalog-visible') ||
          !$('view-options-panel').hidden ||
          !$('precision-panel').hidden));
    if (otherPanel && mobile.matches) {
      if (!sheet.hidden) setSheet(false);
      if (!project.hidden) closeProject();
      if (!drawing.hidden) setDrawing(false);
    }
    bar.hidden =
      mobile.matches ||
      (!selection && !(mode === '2d' && app.classList.contains('has-2d-tool'))) ||
      (otherPanel && !(mobile.matches && inspectorOpen)) ||
      !drawing.hidden ||
      !sheet.hidden ||
      !project.hidden;
    selectionMore.hidden = !selection;
    const iconName = three
      ? 'box'
      : /wall/i.test(name)
        ? 'wall'
        : /door/i.test(name)
          ? 'door'
          : /window/i.test(name)
            ? 'window'
            : /column/i.test(name)
              ? 'column'
              : 'select';
    const selectionIcon = bar.querySelector<HTMLElement>('.studio-selection-icon')!;
    if (selectionIcon.dataset.icon !== iconName) {
      selectionIcon.dataset.icon = iconName;
      selectionIcon.innerHTML = icon(iconName);
    }
    if ($('studio-selection-name').textContent !== name)
      $('studio-selection-name').textContent = name;
    if ($('studio-selection-detail').textContent !== detail)
      $('studio-selection-detail').textContent = detail;
    if ($('studio-action-title').textContent !== name + ' · Actions')
      $('studio-action-title').textContent = name + ' · Actions';
    const available = (action: Action) => {
      const target = $<HTMLButtonElement>(action.target);
      if (action.target === 'precision-lock') return !$('precision-selected-tools').hidden;
      return !target.hidden && !target.disabled;
    };
    const actions = (three ? actions3 : actions2)
      .filter(available)
      .map((a) =>
        a.target === 'precision-lock'
          ? { ...a, label: $('precision-lock').textContent || 'Lock' }
          : a,
      );
    const next = mode + String(selection) + JSON.stringify(actions);
    if (next !== signature) {
      signature = next;
      fill($('studio-action-grid'), actions, () => setSheet(false));
      // Primary object actions are directly visible in the editor footer.
      // All remaining applicable commands live in its Actions tab, not a menu.
      const direct = actions.filter((a) =>
        three
          ? [
              'quick-duplicate',
              'precision-lock',
              'three-quick-delete',
              'quick-cutout',
              'quick-focus-room',
            ].includes(a.target)
          : a.target === 'quick-delete',
      );
      const secondary = actions.filter(
        (a) =>
          !direct.includes(a) &&
          !['studio-materials', 'three-properties', 'inspector-toggle'].includes(a.target),
      );
      if (three && selection) {
        secondary.push({ label: 'Precision', icon: 'sliders', target: 'precision-toggle' });
        secondary.push({ label: 'Deselect', icon: 'x', target: 'studio-select' });
      }

      const editorId = three ? 'design-inspector' : 'inspector';
      const footer = document.getElementById(editorId + '-direct-actions'),
        extra = document.getElementById(editorId + '-extra-actions');
      if (footer) fill(footer, selection ? direct : []);
      if (extra) fill(extra, selection ? secondary : []);
      fill(
        inline,
        actions.filter(
          (a) => !['quick-duplicate', 'studio-materials', 'three-properties'].includes(a.target),
        ),
        () => setInline(false),
      );
    }
    inlineSection.hidden = !three || !selection;
    $<HTMLButtonElement>('studio-inspector-copy').hidden = !available(actions3[0]);
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-command]')) {
      const target = document.getElementById(b.dataset.command!) as HTMLButtonElement | null;
      if (!target) {
        b.disabled = true;
        continue;
      }
      b.disabled = target.disabled;
      if (target.hasAttribute('aria-pressed'))
        b.setAttribute('aria-pressed', target.getAttribute('aria-pressed')!);
    }
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      synchronize();
    });
  }
  const observer = new MutationObserver(schedule);
  for (const id of [
    'app',
    'view3d',
    'inspector',
    'design-inspector',
    'object-panel',
    'more-tools',
    'mobile-menu-panel',
    'drawing-extra-tools',
    'studio-action-sheet',
    'view-options-panel',
    'precision-panel',
    'precision-selected-tools',
    'precision-lock',
    'quick-duplicate',
    'studio-elevation-command',
    'quick-module',
    'proportional-resize',
    'quick-focus-room',
    'quick-cutout',
    'three-quick-delete',
    'three-selected',
    'quick-delete',
    'studio-selection-name',
    'studio-selection-detail',
    'undo',
    'redo',
    'grid-toggle',
    'snap-toggle',
    'dim-toggle',
  ]) {
    observer.observe($(id), {
      attributes: true,
      attributeFilter: [
        'class',
        'hidden',
        'disabled',
        'aria-expanded',
        'aria-pressed',
        'data-three',
        'data-plan',
        'data-three-key',
        'data-plan-key',
      ],
      childList: id === 'precision-lock',
    });
  }
  mobile.addEventListener('change', schedule);
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      if (!sheet.hidden) {
        setSheet(false);
        selectionMore.focus();
      } else if (!drawing.hidden) {
        setDrawing(false);
        more.focus();
      } else if (!inline.hidden) {
        setInline(false);
        inspectorMore.focus();
      } else return;
      e.stopPropagation();
    },
    true,
  );
  schedule();
}
