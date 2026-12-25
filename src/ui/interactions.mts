import type { EntityRef, Point } from '../domain/domain-types';
/** Shared gesture rules. Selection is a precondition, not a side effect of movement. */
export function canDragSelection(selection: EntityRef | null, hit: EntityRef | null) {
  return (
    !!selection &&
    !!hit &&
    selection.id === hit.id &&
    (!selection.kind || !hit.kind || selection.kind === hit.kind)
  );
}
export function planGesture({
  tool,
  selected,
  hit,
  pan = false,
  shift = false,
}: {
  tool: string;
  selected?: string | null;
  hit: EntityRef | null;
  pan?: boolean;
  shift?: boolean;
}) {
  if (pan || tool === 'pan') return 'pan';
  if (
    tool === 'select' &&
    canDragSelection(selected ? { id: selected } : null, hit) &&
    hit?.kind !== 'furniture'
  )
    return 'element';
  if (shift && tool === 'select') return 'pan';
  if (tool === 'wall' || tool === 'measure') return 'draw';
  return 'tap';
}
export function previewEndpoints({
  draft,
  start,
  end,
  snap,
  shift = false,
}: {
  draft?: Point | null;
  start: Point;
  end: Point;
  snap: (point: Point, anchor?: Point, shift?: boolean) => Point;
  shift?: boolean;
}) {
  const a = draft ?? snap(start);
  return { a, b: snap(end, a, shift) };
}
