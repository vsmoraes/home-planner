type Locale = 'en' | 'es' | 'pt-BR';
interface TranslationState {
  raw: string;
  output: string;
}
import { translations } from './translations.mjs';
export const LOCALE_KEY = 'home-planner.language.v1';
export const LANGUAGES: Locale[] = ['en', 'es', 'pt-BR'];
export function normalizeLocale(value: unknown): Locale {
  return value === 'es' || value === 'pt-BR' ? value : 'en';
}
let locale: Locale = 'en';
try {
  locale = normalizeLocale(localStorage.getItem(LOCALE_KEY));
} catch {}
export const getLocale = () => locale;
export function setLocale(value: unknown) {
  locale = normalizeLocale(value);
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {}
  return locale;
}
const extra: Record<string, [string, string]> = {
  'Show the whole home': ['Ver toda la vivienda', 'Ver a casa inteira'],
  'Show one property': ['Ver una propiedad', 'Ver uma propriedade'],
  'Against left wall': ['Junto a la pared izquierda', 'Encostado à parede esquerda'],
  'Against right wall': ['Junto a la pared derecha', 'Encostado à parede direita'],
  'Against top wall': ['Junto a la pared superior', 'Encostado à parede superior'],
  'Against bottom wall': ['Junto a la pared inferior', 'Encostado à parede inferior'],
  'Held by the walls it joins. Move one of them to change it.': [
    'La fijan las paredes que une. Mueve una de ellas para cambiarla.',
    'Fixada pelas paredes que une. Mova uma delas para alterá-la.',
  ],
  'Locked in place. Unlock it to change it.': [
    'Bloqueado en su sitio. Desbloquéalo para cambiarlo.',
    'Bloqueado no lugar. Desbloqueie para alterar.',
  ],
  'Unlock object': ['Desbloquear objeto', 'Desbloquear objeto'],
  'View navigation': ['Navegación de la vista', 'Navegação da vista'],
  'Property sections': ['Secciones de propiedades', 'Seções de propriedades'],
  'Property preview': ['Vista previa de propiedades', 'Prévia de propriedades'],
  Size: ['Tamaño', 'Tamanho'],
  Coordinates: ['Coordenadas', 'Coordenadas'],
  Swing: ['Apertura', 'Abertura'],
  Endpoints: ['Extremos', 'Extremidades'],
  Text: ['Texto', 'Texto'],
  Rename: ['Renombrar', 'Renomear'],
  Defaults: ['Valores iniciales', 'Padrões'],
  Summary: ['Resumen', 'Resumo'],
  General: ['General', 'Geral'],
  'Choose property': ['Elegir propiedad', 'Escolher propriedade'],
  'Edit property': ['Editar propiedad', 'Editar propriedade'],
  'All properties': ['Todas las propiedades', 'Todas as propriedades'],
  'Back to quick properties': ['Volver a propiedades rápidas', 'Voltar às propriedades rápidas'],
  'Read only': ['Solo lectura', 'Somente leitura'],
  Details: ['Detalles', 'Detalhes'],
  On: ['Sí', 'Sim'],
  Off: ['No', 'Não'],
  Done: ['Listo', 'Concluir'],
  'Living / dining / kitchen': ['Salón / comedor / cocina', 'Sala / jantar / cozinha'],
  'Living / dining': ['Salón / comedor', 'Sala / jantar'],
  'Example home': ['Vivienda de ejemplo', 'Casa de exemplo'],
  'Example home · 100 m²': ['Vivienda de ejemplo · 100 m²', 'Casa de exemplo · 100 m²'],
  'Untitled home': ['Vivienda sin título', 'Casa sem título'],
  '3D:': ['3D:', '3D:'],
  'Dimension constrained by connections': [
    'Dimensión limitada por conexiones',
    'Dimensão limitada por conexões',
  ],
  'Enter a valid dimension.': ['Introduce una dimensión válida.', 'Insira uma dimensão válida.'],
  'Object categories': ['Categorías de objetos', 'Categorias de objetos'],
  'No matching items in All.': ['No hay resultados.', 'Nenhum resultado.'],
};
const lowerKeys = new Map(Object.keys(translations).map((key) => [key.toLowerCase(), key]));
const pick = (es: string, pt: string, lang: Locale) => (lang === 'es' ? es : pt);
const singular: Record<string, string> = {
  wall: 'Wall',
  door: 'Door',
  window: 'Window',
  column: 'Column',
  label: 'Label',
  dimension: 'Dimension',
  cutout: 'Cutout',
  furniture: 'Furniture',
  element: 'Element',
};
function noun(value: string, lang: Locale): string {
  return t(singular[value.toLowerCase()] ?? value, lang);
}
export function t(value: string, lang: Locale = locale): string {
  if (typeof value !== 'string' || lang === 'en' || !value.trim()) return value;
  const key = value.trim(),
    raw = translate(key, lang);
  return value.slice(0, value.indexOf(key)) + raw + value.slice(value.indexOf(key) + key.length);
}
function translate(key: string, lang: Exclude<Locale, 'en'>): string {
  if (Object.hasOwn(translations, key)) return translations[key][lang];
  if (Object.hasOwn(extra, key)) return pick(...extra[key], lang);
  let m: RegExpMatchArray | null;
  const f = (es: string, pt: string) => pick(es, pt, lang);
  if ((m = key.match(/^(.+) \((m|ft|°)\)$/))) return t(m[1], lang) + ' (' + m[2] + ')';
  if ((m = key.match(/^(Increase|Decrease) (.+)$/)))
    return (
      (m[1] === 'Increase' ? f('Aumentar ', 'Aumentar ') : f('Reducir ', 'Reduzir ')) +
      t(m[2], lang)
    );
  if ((m = key.match(/^(.+) slider$/))) return f('Control de ', 'Controle de ') + t(m[1], lang);
  if ((m = key.match(/^(.+) tool properties$/i)))
    return f('Propiedades de herramienta: ', 'Propriedades da ferramenta: ') + noun(m[1], lang);
  if ((m = key.match(/^(.+) properties$/i)))
    return f('Propiedades: ', 'Propriedades: ') + noun(m[1], lang);
  if ((m = key.match(/^(.+) tool active$/i)))
    return f('Herramienta activa: ', 'Ferramenta ativa: ') + noun(m[1], lang);
  if ((m = key.match(/^(.+) tool$/i))) return f('Herramienta: ', 'Ferramenta: ') + noun(m[1], lang);
  if ((m = key.match(/^(.+) \(([VWDNCLMH])\)$/))) return t(m[1], lang) + ' (' + m[2] + ')';
  if ((m = key.match(/^(\d+) (element|elements|item|items|object|objects)$/)))
    return (
      m[1] +
      ' ' +
      {
        element: 'elemento',
        elements: 'elementos',
        item: f('artículo', 'item'),
        items: f('artículos', 'itens'),
        object: f('objeto', 'objeto'),
        objects: 'objetos',
      }[m[2]]
    );
  if ((m = key.match(/^(.+) selected$/)))
    return (
      f('Selección: ', 'Seleção: ') +
      t(m[1].replace(' · Locked', ''), lang) +
      (m[1].endsWith(' · Locked') ? ' · ' + t('Locked', lang) : '')
    );
  if ((m = key.match(/^(wall|door|window|column|cutout|room) (\d+)(.*)$/i)))
    return noun(m[1], lang) + ' ' + m[2] + m[3];
  if ((m = key.match(/^(.+) floor$/))) return f('Suelo: ', 'Piso: ') + t(m[1], lang);
  if ((m = key.match(/^Locate (.+)$/))) return f('Localizar ', 'Localizar ') + noun(m[1], lang);
  if ((m = key.match(/^Delete (.+)$/))) return f('Eliminar ', 'Excluir ') + noun(m[1], lang);
  if ((m = key.match(/^Add (.+)$/))) return f('Añadir ', 'Adicionar ') + noun(m[1], lang);
  if ((m = key.match(/^Drawing (.+)$/))) return f('Dibujando: ', 'Desenhando: ') + noun(m[1], lang);
  if ((m = key.match(/^Nudge (.+)$/))) return f('Mover ', 'Mover ') + m[1];
  if ((m = key.match(/^Color (#[a-f0-9]+)$/i))) return t('Color', lang) + ' ' + m[1];
  if ((m = key.match(/^No matching items in (.+)\.$/)))
    return f('Sin resultados en ', 'Nenhum resultado em ') + t(m[1], lang) + '.';
  if ((m = key.match(/^Host wall: (.+)\. Opening remains attached to the wall\.$/)))
    return (
      f('Pared de soporte: ', 'Parede de suporte: ') +
      m[1] +
      f('. El hueco permanece unido a la pared.', '. A abertura permanece ligada à parede.')
    );
  if ((m = key.match(/^(.+) thick$/))) return m[1] + f(' de grosor', ' de espessura');
  if ((m = key.match(/^(.+) · (\d+)( \(locked\))?$/)))
    return t(m[1], lang) + ' · ' + m[2] + (m[3] ? ' (' + t('Locked', lang) + ')' : '');
  if ((m = key.match(/^(.+) · (\d+) (objects?)$/)))
    return t(m[1], lang) + ' · ' + t(m[2] + ' ' + m[3], lang);
  if ((m = key.match(/^Possible overlap: (.+?)(\. Check spacing\.)?$/)))
    return (
      f('Posible solapamiento: ', 'Possível sobreposição: ') +
      m[1]
        .split(', ')
        .map((v) => noun(v, lang))
        .join(', ') +
      (m[2] ? f('. Comprueba el espacio.', '. Verifique o espaço.') : '')
    );
  if ((m = key.match(/^Added (.+) · (Possible overlap: .+)$/)))
    return f('Añadido: ', 'Adicionado: ') + t(m[1], lang) + ' · ' + t(m[2], lang);
  if ((m = key.match(/^Added (.+)$/))) return f('Añadido: ', 'Adicionado: ') + t(m[1], lang);
  if ((m = key.match(/^Deleted (.+?)(?: and (\d+) attached openings?)?$/)))
    return (
      f('Eliminado: ', 'Excluído: ') +
      noun(m[1], lang) +
      (m[2] ? f(' y ', ' e ') + m[2] + f(' huecos asociados', ' aberturas vinculadas') : '')
    );
  if ((m = key.match(/^Missing (.+)$/))) return f('Falta: ', 'Ausente: ') + noun(m[1], lang);
  const canonical = lowerKeys.get(key.toLowerCase());
  return canonical ? translations[canonical][lang] : key;
}
/** Accent-insensitive search matches translated terms without changing stable product IDs. */
export function fold(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
export function searchTerms(...values: string[]) {
  return values.flatMap((v) => LANGUAGES.map((lang) => t(v, lang))).join(' ');
}
const originals = new WeakMap<Text, TranslationState>(),
  attrs = new WeakMap<Element, Record<string, TranslationState>>();
const translatable = ['title', 'aria-label', 'placeholder', 'alt', 'content'];
const skip = 'script, style, svg, canvas, [data-i18n-skip], #project-name, [data-saved-plan] b';
function localText(node: Text) {
  const parent = node.parentElement;
  if (!parent || parent.closest(skip)) return;
  const prev = originals.get(node),
    raw = prev && node.data === prev.output ? prev.raw : node.data,
    output = t(raw);
  originals.set(node, { raw, output });
  if (node.data !== output) node.data = output;
}
function localAttributes(el: Element) {
  if (el.closest(skip)) return;
  let states = attrs.get(el);
  if (!states) {
    states = {};
    attrs.set(el, states);
  }
  for (const key of translatable) {
    if (!el.hasAttribute(key) || (key === 'content' && !el.matches('meta[name=description]')))
      continue;
    const val = el.getAttribute(key) ?? '',
      prev = states[key],
      raw = prev && prev.output === val ? prev.raw : val,
      output = t(raw);
    states[key] = { raw, output };
    if (val !== output) el.setAttribute(key, output);
  }
}
export function localizeTree(root: Node) {
  if (root instanceof Text) {
    localText(root);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  if (root instanceof Element && root.closest(skip)) return;
  if (root instanceof Element) localAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      return n instanceof Element && n.matches(skip)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n instanceof Text) localText(n);
    else if (n instanceof Element) localAttributes(n);
  }
}
export function originalText(el: Element) {
  return [...el.childNodes]
    .map((n) => (n instanceof Text ? (originals.get(n)?.raw ?? n.data) : n.textContent))
    .join('');
}
function applyLocale() {
  document.documentElement.lang = locale;
  document.title = t('Home Planner — Floor plan editor');
  document.querySelector('#plan')?.setAttribute('aria-label', t('Editable floor plan canvas'));
  for (const el of document.querySelectorAll<HTMLSelectElement>('[data-language]'))
    el.value = locale;
  localizeTree(document.documentElement);
}
export function installLocalization(onChange?: () => void) {
  applyLocale();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData' && record.target instanceof Text)
        localText(record.target);
      else if (record.type === 'attributes' && record.target instanceof Element)
        localAttributes(record.target);
      else for (const n of record.addedNodes) localizeTree(n);
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: translatable,
  });
  document.addEventListener('change', (e) => {
    if (!(e.target instanceof HTMLSelectElement) || !e.target.matches('[data-language]')) return;
    setLocale(e.target.value);
    applyLocale();
    onChange?.();
  });
  return observer;
}
