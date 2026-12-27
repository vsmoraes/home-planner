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
    paper: '#f8fafc',
    roomPaper: '#fdfcf9',
    gridMinor: '#edf0f5',
    gridMajor: '#dfe5ec',
    wall: '#33343a',
    wallDetail: '#53565d',
    label: '#24262a',
    dimension: '#3e4651',
    selection: '#365deb',
    selectionEdge: '#2346bd',
    glass: '#d9e8e4',
    glassEdge: '#547d79',
    ghost: '#e3eafe',
    columnDetail: '#d9d4c8',
    handle: '#ffffff',
    scene: '#f3f4f6',
    sceneGrid: '#c1ccdc',
    sceneAxis: '#a3b2c7',
  },
  dark: {
    paper: '#182131',
    roomPaper: '#222b37',
    gridMinor: '#293649',
    gridMajor: '#37465d',
    wall: '#dae2ef',
    wallDetail: '#aebbd0',
    label: '#e8eef8',
    dimension: '#b9c9de',
    selection: '#8da9ff',
    selectionEdge: '#b4c6ff',
    glass: '#344f4c',
    glassEdge: '#a5c9c4',
    ghost: '#344c80',
    columnDetail: '#5b6258',
    handle: '#182131',
    scene: '#1a2333',
    sceneGrid: '#34435b',
    sceneAxis: '#657892',
  },
};
const drawingColors: Record<string, keyof typeof palettes.light> = {
  '#f8fafb': 'paper',
  '#fdfcf9': 'roomPaper',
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
