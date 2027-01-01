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
    paper: '#f3f1ec',
    roomPaper: '#faf8f3',
    gridMinor: '#e9e6df',
    gridMajor: '#dcd7ce',
    wall: '#383630',
    wallDetail: '#5c584f',
    label: '#252421',
    dimension: '#514c43',
    selection: '#686156',
    selectionEdge: '#514c43',
    glass: '#d9e8e4',
    glassEdge: '#547d79',
    ghost: '#e7e2d9',
    columnDetail: '#d9d4c8',
    handle: '#ffffff',
    scene: '#efede7',
    sceneGrid: '#d1cbc0',
    sceneAxis: '#aaa397',
  },
  dark: {
    paper: '#292927',
    roomPaper: '#30302e',
    gridMinor: '#393936',
    gridMajor: '#484844',
    wall: '#e5e1d8',
    wallDetail: '#bcb8ae',
    label: '#f6f3ed',
    dimension: '#d2cec6',
    selection: '#ddd8cb',
    selectionEdge: '#eee9df',
    glass: '#344f4c',
    glassEdge: '#a5c9c4',
    ghost: '#535049',
    columnDetail: '#5b6258',
    handle: '#292927',
    scene: '#292927',
    sceneGrid: '#41413d',
    sceneAxis: '#77746b',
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
