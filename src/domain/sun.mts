/** Where the sun stands for a plan. A mid-season day at a middle latitude: good
 * enough to see which rooms get light and when, without asking for a location. */
export interface SunSettings {
  /** Direction of north on the plan, clockwise from straight up, in degrees. */
  north: number;
  hemisphere?: 'south';
}
export const DEFAULT_SUN: SunSettings = { north: 0 };
export const DAY_START = 6,
  DAY_END = 22,
  LAMPS_ON = 18.5;
const LATITUDE = (40 * Math.PI) / 180;
export const validSun = (s: unknown): s is SunSettings => {
  if (!s || typeof s !== 'object') return false;
  const { north, hemisphere } = s as Partial<SunSettings>;
  return (
    Number.isFinite(north) &&
    north! >= 0 &&
    north! < 360 &&
    [undefined, 'south'].includes(hemisphere)
  );
};
export const isEvening = (hour: number) => hour >= LAMPS_ON || hour < 6;
export const clampHour = (hour: number) =>
  Number.isFinite(hour) ? Math.min(DAY_END, Math.max(DAY_START, hour)) : 15;
/** Unit vector towards the sun: x to the right of the plan, y up, z down the plan. */
export function sunVector(hour: number, { north, hemisphere }: SunSettings = DEFAULT_SUN) {
  const h = ((hour - 12) * Math.PI) / 12,
    side = hemisphere === 'south' ? 1 : -1,
    east = -Math.sin(h),
    northward = side * Math.sin(LATITUDE) * Math.cos(h),
    up = Math.cos(LATITUDE) * Math.cos(h),
    n = (north * Math.PI) / 180;
  return {
    x: east * Math.cos(n) + northward * Math.sin(n),
    y: up,
    z: east * Math.sin(n) - northward * Math.cos(n),
  };
}
export const formatHour = (hour: number) => {
  const minutes = Math.round(hour * 60);
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  );
};
