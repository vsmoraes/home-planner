import { readdirSync, readFileSync } from 'node:fs';
import postcss, { type Declaration, type Root, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const parse = (path: string) => postcss.parse(read(path));
const tokens = parse('src/design-system/tokens.css');
const components = parse('src/design-system/components.css');
const layout = parse('src/layout.css');
const html = read('index.html');

const inKeyframes = (rule: Rule) =>
  rule.parent?.type === 'atrule' && /keyframes/.test((rule.parent as postcss.AtRule).name);
function declarations(root: Root) {
  const result: { where: string; rule: Rule; decl: Declaration }[] = [];
  root.walkDecls((decl) => {
    const rule = decl.parent as Rule;
    if (rule.type !== 'rule' || inKeyframes(rule)) return;
    result.push({ where: rule.selector.replace(/\s+/g, ' ') + ' { ' + decl + ' }', rule, decl });
  });
  return result;
}

describe('design system', () => {
  it('keeps every stylesheet in one of its three places', () => {
    const files = readdirSync(new URL('../src', import.meta.url), { recursive: true })
      .map(String)
      .filter((name) => name.endsWith('.css'))
      .map((name) => name.replaceAll('\\', '/'))
      .sort();
    expect(files).toEqual([
      'design-system/components.css',
      'design-system/tokens.css',
      'layout.css',
    ]);
  });

  it('defines colours only as tokens', () => {
    const raw = [...declarations(components), ...declarations(layout)]
      .filter(({ decl }) => /#[\da-f]{3,8}\b|\b(rgb|hsl)a?\(/i.test(decl.value))
      // A mask is a shape; its colour is never seen.
      .filter(({ decl }) => !/mask/.test(decl.prop))
      .map(({ where }) => where);
    expect(raw).toEqual([]);
  });

  it('takes type, shape and depth from the scale', () => {
    const scaled = /^(font-size|font-weight|border-radius|box-shadow)$/;
    const allowed =
      /^(none|inherit|0|inset 0 0 0 (1|2)px var\(--[\w-]+\)|[^#]*var\(--[\w-]+\)[^#]*)$/;
    const off = declarations(components)
      .filter(
        ({ decl }) => scaled.test(decl.prop) && !allowed.test(decl.value.replace(/\s+/g, ' ')),
      )
      .map(({ where }) => where);
    expect(off).toEqual([]);
  });

  it('never goes below 12px', () => {
    const sizes = declarations(tokens)
      .filter(({ decl }) => decl.prop.startsWith('--text-'))
      .map(({ decl }) => parseFloat(decl.value));
    expect(sizes.length).toBeGreaterThan(4);
    expect(Math.min(...sizes)).toBe(12);
  });

  it('leaves appearance out of the layout', () => {
    const look =
      /^(background|color$|border|box-shadow|backdrop-filter|font|letter-spacing|line-height|text-shadow|text-transform|outline|accent-color|stroke|fill$|mask)/;
    const leaks = declarations(layout)
      .filter(({ decl }) => look.test(decl.prop))
      .map(({ where }) => where);
    expect(leaks).toEqual([]);
  });

  it('insists only to hide something', () => {
    const shouting = [...declarations(components), ...declarations(layout)]
      .filter(({ decl }) => decl.important && !(decl.prop === 'display' && decl.value === 'none'))
      .map(({ where }) => where);
    expect(shouting).toEqual([]);
  });

  it('uses no undefined token', () => {
    const scripts = readdirSync(new URL('../src', import.meta.url), { recursive: true })
      .map(String)
      .filter((name) => name.endsWith('.mts') && !name.includes('vendor'))
      .map((name) => read('src/' + name.replaceAll('\\', '/')))
      .join('\n');
    const defined = new Set<string>();
    for (const root of [tokens, components, layout])
      root.walkDecls(/^--/, (decl) => void defined.add(decl.prop));
    const missing = new Set<string>();
    for (const root of [tokens, components, layout])
      root.walkDecls((decl) => {
        for (const [, name] of decl.value.matchAll(/var\((--[\w-]+)/g))
          if (!defined.has(name) && !scripts.includes(name)) missing.add(name);
      });
    for (const [, name] of scripts.matchAll(/var\((--[a-z][\w-]+)\)/g))
      if (!defined.has(name) && !name.startsWith('--furniture')) missing.add(name);
    expect([...missing]).toEqual([]);
  });

  it('gives every button on the page a shared component', () => {
    const shared =
      /\b(button|icon-btn|icon-square|tool|action-tool|floating-btn|precision-trigger|title-button|switch-row|studio-menu-item|immersive-exit)\b/;
    // These take their look from the group they sit in.
    const grouped =
      /data-(view|unit|appearance|nudge|align|turn|walk|design-section)=|id="(module-(left|right)|three-selected|studio-new-plan)"/;
    const local = [...html.matchAll(/<button\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => !shared.test(tag.match(/class="([^"]*)"/)?.[1] ?? '') && !grouped.test(tag));
    expect(local).toEqual([]);
  });

  it('does not repeat a command on the same screen', () => {
    for (const id of [
      'view-options-done',
      'precision-done',
      'design-done',
      'inspector-done',
      'studio-footer-walk',
      'studio-selection-bar',
      'studio-action-sheet',
    ])
      expect(html).not.toContain('id="' + id + '"');
    expect(html.match(/id="walk-start"/g)).toHaveLength(1);
    expect(html).not.toContain('data-lighting=');
  });

  it('has one kind of panel: one header, one place per layout, no floating bars', () => {
    const css = readFileSync(new URL('../src/layout.css', import.meta.url), 'utf8');
    const code =
      css + readFileSync(new URL('../src/ui/property-panel.mts', import.meta.url), 'utf8');
    expect(code).not.toMatch(/quick-property|property-pill|sheet-grip|selection-bar/);
    // Every panel on the page has the shared header with its close button first.
    const panels = [...html.matchAll(/<(?:aside|section) [^>]*class="[^"]*(?<!-)\bpanel"[^>]*>/g)]
      .filter(([tag]) => !tag.includes('id="blank-start"'))
      .map((tag) => html.slice(tag.index, tag.index + tag[0].length + 90));
    expect(panels.length).toBeGreaterThan(6);
    for (const panel of panels) expect(panel).toContain('window-header');
    // Only the shared rules may set a phone panel's position.
    const placed = css.match(
      /:is\(\.inspector, \.design-inspector, \.object-panel, \.studio-menu, \.precision-panel\) \{/g,
    );
    expect(placed).toHaveLength(2);
  });
});
