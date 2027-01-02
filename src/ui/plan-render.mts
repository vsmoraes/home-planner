interface LayerData {
  walls: unknown;
  labels: unknown;
  openings: unknown;
  columns: unknown;
  furniture: unknown;
  dimensions: unknown;
}
interface LayerOptions {
  scale: number;
  appearance: unknown;
  selected: unknown;
  unit: unknown;
  showDimensions: boolean;
  tool: unknown;
  draft: unknown;
  hover: unknown;
  preview: unknown;
  wallThickness: number;
  wallHeight: number;
  grid: number;
  snap: boolean;
  openingWidth?: number;
  column: unknown;
}
/** Cache SVG layers independently; viewport translation never changes model
 * markup. Millimetre geometry is independent of the screen-space style scale. */
export function planLayerKeys(
  l: LayerData,
  {
    scale,
    appearance,
    selected,
    unit,
    showDimensions,
    tool,
    draft,
    hover,
    preview,
    wallThickness,
    wallHeight,
    grid,
    snap,
    openingWidth,
    column,
  }: LayerOptions,
) {
  const walls = JSON.stringify(l.walls),
    labels = JSON.stringify(l.labels);
  const style = [scale, appearance],
    architecture = JSON.stringify([walls, l.openings, l.columns, selected, ...style]);
  return {
    architecture,
    furniture: JSON.stringify([l.furniture, appearance, selected]),
    labels: JSON.stringify([labels, walls, unit, selected, showDimensions, ...style]),
    dimensions: JSON.stringify([
      walls,
      labels,
      l.dimensions,
      l.columns,
      selected,
      unit,
      showDimensions,
      ...style,
    ]),
    preview: JSON.stringify([
      architecture,
      // The turning handle travels with the selected object.
      Array.isArray(l.furniture) ? l.furniture.find((f) => f.id === selected) : null,
      tool,
      draft,
      hover,
      preview,
      unit,
      wallThickness,
      wallHeight,
      grid,
      snap,
      openingWidth,
      column,
    ]),
  };
}
export function geometryMemo<I, O, K>(compute: (input: I) => O, key: (input: I) => K) {
  let cached: { key: K; value: O } | undefined;
  return (input: I): O => {
    const next = key(input);
    if (!cached || next !== cached.key) cached = { key: next, value: compute(input) };
    return cached.value;
  };
}
/** Coalesce high-frequency motion into at most one paint per display frame. */
export function frameScheduler(
  render: () => void,
  request: (callback: () => void) => number,
  cancel: (id: number) => void,
) {
  let pending: number | null = null;
  return {
    schedule() {
      if (pending !== null) return;
      pending = request(() => {
        pending = null;
        render();
      });
    },
    flush() {
      if (pending !== null) {
        cancel(pending);
        pending = null;
      }
      render();
    },
  };
}
