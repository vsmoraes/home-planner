/** Domain coordinates and lengths use canonical millimetres. */
export interface Point {
  x: number;
  y: number;
}
export interface Segment {
  a: Point;
  b: Point;
}
export type Unit = 'metric' | 'imperial';
export type ViewMode = '2d' | '3d';
export interface EntityRef {
  id: string;
  kind?: string;
}
export interface ProjectIdentity {
  id: string;
  name: string;
  variationOf?: string;
}
export interface RoomWall {
  wallId: string;
  side: 'left' | 'right';
}
export interface CameraDirection {
  x: number;
  y: number;
  z: number;
}
