/** Appearance is a device preference, never part of a plan or its undo history. */
export const appearanceKey = 'home-planner.appearance.v1';
export const appearances = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof appearances)[number];
export type ResolvedAppearance = Exclude<Appearance, 'system'>;
export const normalizeAppearance = (value: unknown): Appearance =>
  value === 'light' || value === 'dark' ? value : 'system';
export const resolveAppearance = (value: unknown, systemDark = false): ResolvedAppearance =>
  normalizeAppearance(value) === 'system'
    ? systemDark
      ? 'dark'
      : 'light'
    : value === 'dark'
      ? 'dark'
      : 'light';
export const palettes = {
  light: {
    paper: '#f7f5ef',
    gridMinor: '#eae4da',
    gridMajor: '#dcd4c6',
    wall: '#403c34',
    wallDetail: '#555148',
    label: '#555c51',
    dimension: '#5b665b',
    selection: '#648574',
    selectionEdge: '#466b56',
    glass: '#d9e8e4',
    glassEdge: '#547d79',
    ghost: '#e5eee0',
    columnDetail: '#d9d4c8',
    handle: '#fffdf8',
    scene: '#e8e1d6',
    sceneGrid: '#bcb4a5',
    sceneAxis: '#a19989',
  },
  dark: {
    paper: '#252a26',
    gridMinor: '#303730',
    gridMajor: '#3d463f',
    wall: '#d0cabe',
    wallDetail: '#bfb8ac',
    label: '#e7e2d7',
    dimension: '#c2cbbf',
    selection: '#9dbba6',
    selectionEdge: '#b8d7b9',
    glass: '#344f4c',
    glassEdge: '#a5c9c4',
    ghost: '#415846',
    columnDetail: '#5b6258',
    handle: '#252a26',
    scene: '#292e29',
    sceneGrid: '#414b42',
    sceneAxis: '#647064',
  },
};
const drawingColors: Record<string, keyof typeof palettes.light> = {
  '#f8fafb': 'paper',
  '#e5ebee': 'gridMinor',
  '#d3dfe4': 'gridMajor',
  '#40545d': 'wall',
  '#283e48': 'wall',
  '#172f3a': 'wallDetail',
  '#35505b': 'wallDetail',
  '#47606f': 'label',
  '#56717d': 'label',
  '#45605b': 'label',
  '#607e89': 'dimension',
  '#80929d': 'dimension',
  '#69837e': 'dimension',
  '#087f77': 'selection',
  '#008d82': 'selection',
  '#079a8a': 'selection',
  '#219e91': 'selection',
  '#32c6b3': 'selectionEdge',
  '#00c7ac': 'selectionEdge',
  '#00a698': 'selectionEdge',
  '#08988d': 'selectionEdge',
  '#438b94': 'glassEdge',
  '#d9eff1': 'glass',
  '#d8fbf2': 'ghost',
  '#d5f7f1': 'ghost',
  '#bbd7da': 'columnDetail',
  '#fff': 'handle',
  '#087f7740': 'selection',
};
/** Change SVG presentation attributes only, not saved material colors or geometry. */
export function themeDrawing(markup: string, appearance: ResolvedAppearance) {
  const palette = palettes[appearance] || palettes.light;
  return markup.replace(
    /(\b(?:fill|stroke)=")(#[\da-f]{3,8})(")/gi,
    (whole, prefix, color, suffix) => {
      const key = drawingColors[color.toLowerCase()];
      return key ? prefix + palette[key] + (color.length === 9 ? '40' : '') + suffix : whole;
    },
  );
}
