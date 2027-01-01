import type { Point } from '../domain/domain-types';
interface Size {
  width: number;
  depth: number;
  height: number;
}
interface Furnishing extends Size, Point {
  rotation: number;
  elevation: number;
}
/** Pure 3D furnishing transforms in the plan's millimetre coordinate system. */
export const MIN_OBJECT_SIZE = 10,
  MAX_OBJECT_SIZE = 50000;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const quantize = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(6));
export const normalizedRotation = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;
export function resizeObject(
  o: Furnishing,
  dx: number,
  dy: number,
  { a = 0, b = 0, step = 10, proportional = false } = {},
): Partial<Furnishing> {
  const r = (o.rotation * Math.PI) / 180,
    u = [Math.cos(r), Math.sin(r)],
    v = [-Math.sin(r), Math.cos(r)];
  let width = o.width,
    depth = o.depth,
    height = o.height;
  const dw = a * (dx * u[0] + dy * u[1]),
    dd = b * (dx * v[0] + dy * v[1]);
  if (proportional) {
    const factors = [...(a ? [1 + dw / o.width] : []), ...(b ? [1 + dd / o.depth] : [])];
    if (!factors.length) return {};
    const raw = factors.reduce((x, y) => x + y, 0) / factors.length;
    const scale = clamp(
      raw,
      MIN_OBJECT_SIZE / Math.min(width, depth, height),
      MAX_OBJECT_SIZE / Math.max(width, depth, height),
    );
    width = clamp(quantize(o.width * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
    depth = clamp(quantize(o.depth * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
    height = clamp(quantize(o.height * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
  } else {
    if (a) width = clamp(quantize(o.width + dw, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
    if (b) depth = clamp(quantize(o.depth + dd, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
  }
  const du = (a * (width - o.width)) / 2,
    dv = (b * (depth - o.depth)) / 2;
  return { width, depth, height, x: o.x + du * u[0] + dv * v[0], y: o.y + du * u[1] + dv * v[1] };
}
export function rotateObject(o: Furnishing, start: Point, point: Point, magnet = true) {
  const before = Math.atan2(start.y - o.y, start.x - o.x),
    after = Math.atan2(point.y - o.y, point.x - o.x);
  let rotation = normalizedRotation(o.rotation + ((after - before) * 180) / Math.PI);
  if (magnet) {
    // Five-degree steps that settle on right angles.
    const right = Math.round(rotation / 90) * 90;
    rotation = normalizedRotation(
      Math.abs(rotation - right) < 5 ? right : Math.round(rotation / 5) * 5,
    );
  }
  return { rotation };
}
export function verticalObject(
  o: Furnishing,
  delta: number,
  { kind = 'height', step = 10, proportional = false } = {},
): Partial<Furnishing> {
  if (kind === 'elevation')
    return { elevation: clamp(quantize(o.elevation + delta, step), 0, MAX_OBJECT_SIZE) };
  const height = clamp(quantize(o.height + delta, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE);
  if (!proportional) return { height };
  const scale = clamp(
    height / o.height,
    MIN_OBJECT_SIZE / Math.min(o.width, o.depth, o.height),
    MAX_OBJECT_SIZE / Math.max(o.width, o.depth, o.height),
  );
  return {
    height: clamp(quantize(o.height * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE),
    width: clamp(quantize(o.width * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE),
    depth: clamp(quantize(o.depth * scale, step), MIN_OBJECT_SIZE, MAX_OBJECT_SIZE),
  };
}

/** Fit a selected object's bounding sphere in the shorter viewport dimension,
 * with nearby context. Metres in the camera, millimetres in saved furniture. */
export function objectFocusDistance(
  o: Size,
  { aspect = 1, fov = 42, current = Infinity, min = 0.08, max = Infinity } = {},
) {
  const halfAngle = Math.atan(
    Math.tan((fov * Math.PI) / 360) * Math.min(1, Math.max(0.05, aspect)),
  );
  const radius = Math.hypot(o.width, o.depth, o.height) / 2000;
  const fit = (radius / Math.sin(halfAngle)) * 1.3;
  return Math.min(max, Math.max(min, fit, Math.min(current, Math.max(3, fit * 1.25))));
}
