import type { ModelCredit } from '../catalog/types';
import { credits } from '../catalog/generated-credits.mjs';
import licence from '../../LICENSE?raw';
import { t } from '../i18n/i18n.mjs';

const LICENCES: Record<ModelCredit['license'], [label: string, url: string]> = {
  'CC0-1.0': ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  'CC-BY-3.0': ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'],
  'CC-BY-4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
};
const SOURCES: Record<string, string> = {
  'polyhaven.com': 'Poly Haven',
  'mint.gg': 'Mint',
  'github.com': 'GitHub',
  'sketchfab.com': 'Sketchfab',
  'blendswap.com': 'Blend Swap',
};
const sourceName = (url: string) => {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return SOURCES[host] ?? host;
};
/** Models grouped by where they were published, largest group first. */
export function creditGroups(list: ModelCredit[] = credits) {
  const groups = new Map<string, ModelCredit[]>();
  for (const credit of list) {
    const key = sourceName(credit.source);
    groups.set(key, [...(groups.get(key) ?? []), credit]);
  }
  return [...groups].sort(([, a], [, b]) => b.length - a.length);
}
export function licencesBody(safe: (value: string) => string, list: ModelCredit[] = credits) {
  const link = (url: string, text: string) =>
    '<a href="' +
    safe(url) +
    '" target="_blank" rel="noopener noreferrer" data-i18n-skip>' +
    safe(text) +
    '</a>';
  const row = (c: ModelCredit) =>
    '<li>' +
    link(c.source, c.title ?? t(c.name)) +
    '<small data-i18n-skip>' +
    safe(c.author) +
    ' · ' +
    link(LICENCES[c.license][1], LICENCES[c.license][0]) +
    (c.changes ? ' · ' + safe(t(c.changes)) : '') +
    '</small></li>';
  return (
    '<div class="licences"><h3 class="section-title">App</h3>' +
    '<p>Home Planner is open source under the MIT licence.</p>' +
    '<details><summary>MIT licence</summary><pre data-i18n-skip>' +
    safe(licence) +
    '</pre></details>' +
    '<h3 class="section-title">3D models</h3>' +
    '<p>Models belong to their authors, who shared them under open licences.</p>' +
    creditGroups(list)
      .map(
        ([source, items]) =>
          '<details><summary><span data-i18n-skip>' +
          safe(source) +
          '</span><small data-i18n-skip>' +
          items.length +
          '</small></summary><ul>' +
          items.map(row).join('') +
          '</ul></details>',
      )
      .join('') +
    '<h3 class="section-title">Textures and lighting</h3><p>' +
    link('https://polyhaven.com/license', 'Poly Haven, CC0 1.0') +
    '</p><h3 class="section-title">Software</h3><p>' +
    link('./vendor-licenses/THREE-LICENSE.txt', 'Three.js, MIT') +
    '</p><p class="licences-note">Home Planner is not affiliated with or endorsed by IKEA, any other furniture brand, or the authors listed here.</p></div>'
  );
}
