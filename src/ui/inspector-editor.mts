import { originalText, t } from '../i18n/i18n.mjs';
import type { PlanElement, Room, Unit } from '../domain/domain-types';
import { editableDistance, unitName, formatArea, distance } from '../domain/model.mjs';
import { furnitureParts, getProduct } from '../domain/furniture.mjs';

// The editor is a presentation of the original controls, not another form.
// Sections are classified by stable source names, never translated labels.
type Tab =
  | 'size'
  | 'position'
  | 'appearance'
  | 'swing'
  | 'elevation'
  | 'area'
  | 'pattern'
  | 'openings'
  | 'text'
  | 'distance'
  | 'advanced'
  | 'general'
  | 'defaults'
  | 'summary'
  | 'actions';
const order: Tab[] = [
  'size',
  'distance',
  'area',
  'text',
  'position',
  'swing',
  'elevation',
  'appearance',
  'pattern',
  'openings',
  'general',
  'defaults',
  'summary',
  'advanced',
  'actions',
];
const labels: Record<Tab, string> = {
  size: 'Size',
  position: 'Position',
  appearance: 'Appearance',
  swing: 'Swing',
  elevation: 'Elevation',
  area: 'Area',
  pattern: 'Pattern',
  openings: 'Openings',
  text: 'Text',
  distance: 'Distance',
  advanced: 'Details',
  general: 'General',
  defaults: 'Defaults',
  summary: 'Summary',
  actions: 'Actions',
};
export function sectionTab(name: string, context: string): Tab {
  if (name === 'Actions') return 'actions';
  if (context === 'project') {
    if (/defaults/i.test(name)) return 'defaults';
    if (/summary|room areas/i.test(name)) return 'summary';
    return 'general';
  }
  if (/^(Position|End point)/.test(name)) return 'position';
  if (
    /^(Geometry|Dimensions|Opening size|Wall defaults|Opening defaults|Column defaults|Exact placement)$/.test(
      name,
    )
  )
    return 'size';
  if (/^(Door swing)$/.test(name)) return 'swing';
  if (/^(Elevation)$/.test(name)) return 'elevation';
  if (/^(Room area)$/.test(name)) return 'area';
  if (/^(Material|Color|Wall color|Column color|Finish|Appearance)$/.test(name))
    return 'appearance';
  if (/^(Pattern)$/.test(name)) return 'pattern';
  if (/^(Openings)$/.test(name)) return 'openings';
  if (/^(Room label)$/.test(name)) return 'text';
  if (/^(Measurement)$/.test(name)) return 'distance';
  if (/^(Drawing setup|Measurement system)$/.test(name)) return 'general';
  if (/^(Plan summary|Internal room areas)$/.test(name)) return 'summary';
  if (/^(Selection|Locked object)$/.test(name)) return 'general';
  return 'advanced';
}
type Preview = {
  kind: string;
  w?: number;
  d?: number;
  h?: number;
  sill?: number;
  angle?: number;
  x?: number;
  y?: number;
  name?: string;
  points?: number[][];
  area?: number;
  unit: Unit;
  color?: string;
  hinge?: string;
  swing?: number;
  shape?: string;
};
export function previewData(
  value: PlanElement | Room | null | undefined,
  unit: Unit,
  clearLength?: number,
  color?: string,
): string {
  if (!value) return '';
  const p: Preview = { kind: 'kind' in value ? value.kind : 'floor', unit, color };
  if (!('kind' in value)) {
    p.points = value.points.map((q) => [q.x, q.y]);
    p.area = value.area;
    p.name = value.name;
  } else if (value.kind === 'wall') {
    p.w = clearLength ?? distance(value.a, value.b);
    p.d = value.thickness;
    p.h = value.height;
    p.angle = (Math.atan2(value.b.y - value.a.y, value.b.x - value.a.x) * 180) / Math.PI;
    p.x = value.a.x;
    p.y = value.a.y;
  } else if (value.kind === 'dimension') {
    p.w = distance(value.a, value.b);
    p.angle = (Math.atan2(value.b.y - value.a.y, value.b.x - value.a.x) * 180) / Math.PI;
    p.x = value.a.x;
    p.y = value.a.y;
  } else if (value.kind === 'door' || value.kind === 'window' || value.kind === 'cutout') {
    p.w = value.width;
    p.h = value.height;
    p.sill = value.sill;
    p.x = value.offset;
    p.hinge = value.hinge;
    p.swing = value.swing;
    p.shape = value.shape;
  } else if (value.kind === 'label') {
    p.name = value.name;
    p.x = value.x;
    p.y = value.y;
  } else if (value.kind === 'column' || value.kind === 'furniture') {
    p.w = value.width;
    p.d = value.depth;
    p.h = value.height;
    p.angle = value.rotation;
    p.x = value.x;
    p.y = value.y;
    p.sill = value.elevation;
    if (value.kind === 'furniture') {
      p.color = value.color;
      p.shape = getProduct(value.product)?.shape;
    } else p.color = value.finish?.color ?? color;
  }
  return JSON.stringify(p);
}
const escape = (v: unknown) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
function diagram(p: Preview, tab: Tab) {
  const num = (v: number | undefined) =>
    v === undefined ? '' : escape(editableDistance(v, p.unit) + ' ' + unitName(p.unit));
  const rect = (x: number, y: number, w: number, h: number, fill = 'var(--fill-hover)', r = 3) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="var(--accent)" stroke-width="1.3"/>`;
  const line = (x1: number, y1: number, x2: number, y2: number, stroke = 'var(--accent)') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.3"/>`;
  const txt = (x: number, y: number, v: string, anchor = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="10" fill="var(--muted)">${v}</text>`;
  const hdim = (x: number, y: number, w: number, v: string) =>
    line(x, y, x + w, y) +
    line(x, y - 4, x, y + 4) +
    line(x + w, y - 4, x + w, y + 4) +
    txt(x + w / 2, y + 13, v);
  const vdim = (x: number, y: number, h: number, v: string) =>
    line(x, y, x, y + h) +
    line(x - 4, y, x + 4, y) +
    line(x - 4, y + h, x + 4, y + h) +
    `<text x="${x + 12}" y="${y + h / 2}" transform="rotate(-90 ${x + 12} ${y + h / 2})" text-anchor="middle" font-size="10" fill="var(--muted)">${v}</text>`;
  let content = '';
  const safeColor = p.color && /^#[a-f0-9]{6}$/i.test(p.color) ? p.color : 'var(--fill-hover)';
  if (tab === 'position' && p.x !== undefined) {
    content =
      line(42, 91, 254, 91, 'var(--line)') +
      line(42, 91, 42, 12, 'var(--line)') +
      txt(253, 105, 'X') +
      txt(31, 17, 'Y') +
      `<g transform="translate(145 51) rotate(${p.angle ?? 0})">${rect(-21, -13, 42, 26)}${line(0, 0, 29, 0)}</g>` +
      line(42, 51, 145, 51) +
      line(145, 51, 145, 91) +
      txt(91, 44, num(p.x)) +
      txt(156, 78, num(p.y), 'start') +
      (p.angle !== undefined ? txt(205, 23, `${Number(p.angle.toFixed(1))}°`) : '');
  } else if (p.kind === 'wall') {
    const scale = Math.min(210 / Math.max(1, p.w ?? 1), 65 / Math.max(1, p.h ?? 1)),
      w = Math.max(4, (p.w ?? 1) * scale),
      h = Math.max(4, (p.h ?? 1) * scale);
    const x = (300 - w) / 2,
      y = 15 + (65 - h) / 2;
    content =
      rect(x, y, w, h, safeColor) +
      hdim(x, y + h + 12, w, num(p.w)) +
      vdim(x + w + 12, y, h, num(p.h)) +
      txt(150, 114, escape(t('Thickness')) + ' · ' + num(p.d));
  } else if (p.kind === 'door' || p.kind === 'window' || p.kind === 'cutout') {
    if (tab === 'swing' && p.kind === 'door') {
      const left = p.hinge !== 'end',
        hx = left ? 98 : 202,
        ex = left ? 202 : 98,
        sy = p.swing === -1 ? 95 : 13,
        by = 54;
      content =
        line(35, by, 98, by, 'var(--muted)') +
        line(202, by, 265, by, 'var(--muted)') +
        line(hx, by, hx, sy) +
        `<path d="M${hx} ${sy} Q${ex} ${sy} ${ex} ${by}" stroke="var(--accent)" stroke-dasharray="4 3" fill="none"/>` +
        hdim(98, 105, 104, num(p.w));
    } else {
      const scale = Math.min(
          140 / Math.max(1, p.w ?? 1),
          66 / Math.max(1, (p.h ?? 1) + (p.sill ?? 0)),
        ),
        w = (p.w ?? 1) * scale,
        h = (p.h ?? 1) * scale,
        s = (p.sill ?? 0) * scale,
        x = (300 - w) / 2,
        y = 87 - h - s;
      content = line(40, 87, 260, 87, 'var(--muted)') + rect(x, y, w, h);
      if (p.kind === 'window')
        content += line(150, y, 150, y + h) + line(x, y + h / 2, x + w, y + h / 2);
      if (p.kind === 'cutout' && p.shape === 'arch')
        content += `<path d="M${x} ${y + h} V${y + w / 2} Q150 ${y - w / 2} ${x + w} ${y + w / 2} V${y + h}" fill="none" stroke="var(--accent)" stroke-width="2"/>`;
      content += hdim(x, y + h + 6, w, num(p.w)) + vdim(x + w + 11, y, h, num(p.h));
      if (s > 2) content += vdim(x - 12, y + h, s, num(p.sill));
    }
  } else if (p.kind === 'floor' && p.points?.length) {
    const xs = p.points.map((q) => q[0]),
      ys = p.points.map((q) => q[1]),
      minX = Math.min(...xs),
      minY = Math.min(...ys);
    const scale = Math.min(
      195 / Math.max(1, Math.max(...xs) - minX),
      80 / Math.max(1, Math.max(...ys) - minY),
    );
    const pts = p.points
      .map((q) => `${52 + (q[0] - minX) * scale},${11 + (q[1] - minY) * scale}`)
      .join(' ');
    content =
      `<polygon points="${pts}" fill="${safeColor}" stroke="var(--accent)" stroke-width="2"/>` +
      txt(150, 112, escape(formatArea(p.area ?? 0, p.unit)));
  } else if (p.kind === 'dimension') {
    content = hdim(43, 58, 214, num(p.w));
  } else if (p.kind === 'label') {
    content = rect(50, 27, 200, 65) + txt(150, 65, escape((p.name ?? '').slice(0, 25)));
  } else if (p.kind === 'furniture' || p.kind === 'column') {
    const scale = Math.min(170 / Math.max(1, p.w ?? 1), 66 / Math.max(1, p.d ?? 1)),
      w = Math.max(8, (p.w ?? 1) * scale),
      h = Math.max(8, (p.d ?? 1) * scale),
      x = (300 - w) / 2,
      y = (84 - h) / 2;
    content = rect(x, y, w, h, safeColor);
    if (p.kind === 'furniture' && p.shape) {
      // The exact same normalized geometry drives the procedural scene model.
      // Layer top surfaces to make the individual object's silhouette readable.
      const parts = furnitureParts(p.shape).sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2);
      for (const part of parts) {
        const pw = part.w * w,
          ph = part.d * h;
        const px = x + w / 2 + part.x * w - pw / 2,
          py = y + h / 2 + part.z * h - ph / 2;
        const fill = ['body', 'fabric'].includes(part.role) ? safeColor : 'var(--panel)';
        content += rect(px, py, pw, ph, fill, part.type === 'roundbox' ? 3 : 1);
      }
    }
    content += hdim(x, y + h + 8, w, num(p.w)) + vdim(x + w + 12, y, h, num(p.d));
    if (p.h !== undefined) content += txt(150, 114, escape(t('Height')) + ' · ' + num(p.h));
  }
  return content
    ? `<svg viewBox="0 0 300 122" role="img" aria-label="${escape(t('Property preview'))}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`
    : '';
}
export function installInspectorEditor(panel: HTMLElement, body: HTMLElement) {
  const nav = document.createElement('nav');
  nav.className = 'editor-tabs';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', t('Property sections'));
  const preview = document.createElement('div');
  preview.className = 'editor-preview';
  preview.hidden = true;
  const additional = document.createElement('section');
  additional.className = 'editor-more-actions';
  additional.id = panel.id + '-extra-actions';
  additional.dataset.editorGroup = 'actions';
  additional.hidden = true;
  const actions = document.createElement('div');
  actions.className = 'editor-action-footer';
  actions.id = panel.id + '-direct-actions';
  actions.hidden = true;
  body.before(nav);
  body.prepend(preview);
  body.append(additional);
  panel.append(actions);
  let tab: Tab = 'size',
    signature = '',
    context = '',
    previewKey = '',
    groupList: Tab[] = [];
  let sections: HTMLElement[] = [];
  let wasEnabled = false;
  let previousPreferred = '';
  const memory = new Map<string, { tab: Tab; scrolls: Map<Tab, number>; preferred: string }>();
  let scrolls = new Map<Tab, number>();
  const capture = () => {
    if (!wasEnabled || !context || !body.getClientRects().length) return;
    scrolls.set(tab, body.scrollTop);
    memory.set(context, { tab, scrolls, preferred: previousPreferred });
    if (memory.size > 40) memory.delete(memory.keys().next().value!);
  };
  body.id ||= panel.id + '-property-body';
  body.setAttribute('role', 'tabpanel');
  const apply = () => {
    for (const n of sections) n.dataset.editorVisible = String(n.dataset.editorGroup === tab);
    nav.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      const on = b.dataset.editorTab === tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) body.setAttribute('aria-labelledby', b.id);
    });
    const key =
      (panel.dataset.editorPreview ?? '') + '|' + tab + '|' + document.documentElement.lang;
    if (previewKey !== key) {
      previewKey = key;
      let markup = '';
      try {
        const p = JSON.parse(panel.dataset.editorPreview ?? 'null') as Preview | null;
        if (
          p &&
          !['actions', 'advanced', 'general', 'defaults', 'summary', 'openings'].includes(tab)
        )
          markup = diagram(p, tab);
      } catch {}
      preview.innerHTML = markup;
      preview.hidden = !markup;
    }
  };
  function choose(next: Tab, focus = false) {
    if (!groupList.includes(next)) return;
    if (tab !== next) {
      capture();
      if (body.contains(document.activeElement)) (document.activeElement as HTMLElement)?.blur();
      tab = next;
      apply();
      body.scrollTop = scrolls.get(tab) ?? 0;
      capture();
    }
    if (focus)
      nav.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus({ preventScroll: true });
  }
  nav.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const i = groupList.indexOf(tab);
    choose(
      groupList[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? groupList.length - 1
            : (i + (e.key === 'ArrowRight' ? 1 : -1) + groupList.length) % groupList.length
      ],
      true,
    );
  });
  function sync(enabled: boolean, ctx: string, preferred?: HTMLElement) {
    if (!enabled) {
      if (wasEnabled) capture();
      wasEnabled = false;
      previewKey = '';
      panel.removeAttribute('data-editor-active');
      nav.hidden = true;
      preview.hidden = true;
      actions.hidden = true;
      additional.hidden = true;
      return;
    }
    const entering = !wasEnabled;
    wasEnabled = true;
    panel.dataset.editorActive = '';
    const kind = panel.dataset.editorKind ?? 'project';
    const next = ctx + '|' + kind;
    const fresh = next !== context;
    if (fresh) {
      context = next;
      const saved = memory.get(next);
      tab = saved?.tab ?? 'size';
      scrolls = saved?.scrolls ?? new Map();
      previousPreferred = saved?.preferred ?? '';
      previewKey = '';
    }
    sections = [
      ...body.querySelectorAll<HTMLElement>('.property-section,details.studio-advanced'),
    ].filter(
      (n) =>
        !n.parentElement?.closest('.property-section,details.studio-advanced') &&
        !n.closest('#studio-inspector-menu') &&
        !n.hidden,
    );
    const tabs = new Set<Tab>();
    for (const n of sections) {
      const name =
        n.dataset.editorSection ??
        (n.matches('details') ? 'Advanced' : originalText(n.querySelector('.section-title') ?? n));
      const group = n.matches('.measurement-settings')
        ? 'general'
        : n.matches('.furniture-summary')
          ? 'appearance'
          : sectionTab(name, kind);
      n.dataset.editorGroup = group;
      tabs.add(group);
    }
    additional.hidden = !additional.childElementCount;
    if (!additional.hidden) {
      sections.push(additional);
      tabs.add('actions');
    }
    actions.hidden = !actions.childElementCount;
    groupList = order.filter((g) => tabs.has(g));
    const preferredGroup = preferred?.closest<HTMLElement>('[data-editor-group]')?.dataset
      .editorGroup as Tab | undefined;
    const preferredKey = preferred?.querySelector('[id]')?.id ?? preferredGroup ?? '';
    if (
      !groupList.includes(tab) ||
      ((fresh || entering) && preferredGroup && preferredKey !== previousPreferred)
    ) {
      tab =
        (preferredGroup && groupList.includes(preferredGroup) ? preferredGroup : groupList[0]) ??
        'general';
    }
    previousPreferred = preferredKey;
    const displayLabel = (g: Tab) =>
      t(
        g === 'size' && kind === 'wall'
          ? 'Geometry'
          : g === 'position' && kind === 'dimension'
            ? 'Coordinates'
            : labels[g],
      );
    const sig = JSON.stringify(groupList.map((g) => [g, displayLabel(g)]));
    if (signature !== sig) {
      signature = sig;
      nav.replaceChildren(
        ...groupList.map((g) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.editorTab = g;
          b.setAttribute('role', 'tab');
          b.id = panel.id + '-tab-' + g;
          b.setAttribute('aria-controls', body.id);
          b.textContent = displayLabel(g);
          b.onclick = () => choose(g);
          return b;
        }),
      );
    }
    nav.style.setProperty('--editor-tab-count', String(Math.min(groupList.length, 4)));
    nav.hidden = groupList.length <= 1;
    apply();
    if (fresh || entering) body.scrollTop = scrolls.get(tab) ?? 0;
  }
  return { sync, choose, capture, actions, additional };
}
