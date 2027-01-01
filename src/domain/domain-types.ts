import type { SunSettings } from './sun.mjs';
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

export type WallSide = 'left' | 'right';
export type Endpoint = 'a' | 'b';
export interface WallFinish {
  material: string;
  color: string;
}
export interface FloorFinish extends WallFinish {
  scale: number;
  rotation: number;
}
export interface WallGeometry extends Segment {
  id: string;
  thickness: number;
  height: number;
}
export interface Wall extends WallGeometry {
  kind: 'wall';
  finishes?: Partial<Record<WallSide, WallFinish>>;
}
export interface Opening {
  id: string;
  kind: 'door' | 'window' | 'cutout';
  wallId: string;
  offset: number;
  width: number;
  sill: number;
  height: number;
  swing?: number;
  hinge?: string;
  shape?: string;
}
export interface RectObject extends Point {
  width: number;
  depth: number;
  height: number;
  rotation: number;
  elevation?: number;
}
export interface Column extends RectObject {
  id: string;
  kind: 'column';
  finish?: WallFinish;
}
export interface Furniture extends RectObject {
  id: string;
  kind: 'furniture';
  product: string;
  name: string;
  elevation: number;
  color: string;
  material: string;
  locked?: boolean;
  groupId?: string;
}
export interface Label extends Point {
  id: string;
  kind: 'label';
  name: string;
}
export interface Dimension extends Segment {
  id: string;
  kind: 'dimension';
}
export type PlanElement = Wall | Opening | Column | Furniture | Label | Dimension;
export interface Level {
  id: string;
  name: string;
  elevation: number;
  walls: Wall[];
  openings: Opening[];
  columns: Column[];
  labels: Label[];
  dimensions: Dimension[];
  furniture: Furniture[];
  roomFinishes?: Record<string, FloorFinish>;
}
export interface Project extends ProjectIdentity {
  version: number;
  unit: Unit;
  grid: number;
  snap: boolean;
  showGrid: boolean;
  showDimensions: boolean;
  defaultWallThickness: number;
  defaultHeight: number;
  levels: Level[];
  activeLevel: number;
  /** Which way the plan faces. Absent in older files: north is up. */
  sun?: SunSettings;
}
export interface RoomSegment extends Segment {
  u: Point;
  wallId: string;
  side: WallSide;
  normal: Point;
  length: number;
}
export interface Room {
  id: string;
  name: string;
  points: Point[];
  centrelinePoints: Point[];
  area: number;
  centrelineArea: number;
  segments: RoomSegment[];
  walls: RoomWall[];
}
/** One compartment of a modular cabinet, listed from top to bottom. */
export interface CabinetCell {
  /** Millimetres; cells without a height share what is left. */
  height?: number;
  cols?: number;
  front?:
    | 'open'
    | 'door'
    | 'drawer'
    | 'glass'
    | 'mirror'
    | 'flap'
    | 'pull'
    | 'blank'
    | 'oven'
    | 'microwave';
  hingeRight?: boolean;
  shelves?: number;
  rail?: boolean;
  drawers?: number;
  shoes?: boolean;
}
export interface CabinetLayout {
  /** Modules of one family snap to and extend each other. */
  family: 'base' | 'upper' | 'wardrobe';
  plinth?: number;
  /** False for an open frame. */
  fronts?: boolean;
  style?: 'flat' | 'shaker';
  handle?: 'bar' | 'none';
  sliding?: number;
  mirror?: boolean;
  /** Arm depth of an L-shaped corner module. */
  corner?: number;
  columns: { width?: number; rows: CabinetCell[] }[];
}
export interface Product {
  id: string;
  name: string;
  category: string;
  shape: string;
  width: number;
  depth: number;
  height: number;
  color: string;
  material: string;
  elevation: number;
  mount: string;
  layout?: CabinetLayout;
}
export interface FurniturePart {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  role: string;
  type: string;
}

export interface ModelAsset {
  file: string;
  source: string;
  rotation: number;
  preview?: string;
}
export interface TextureAsset {
  source: string;
  albedo: string;
  normal: string;
  roughness: string;
}
export interface AssetManifest {
  license: string;
  source: string;
  models: Record<string, ModelAsset>;
  materials: Record<string, TextureAsset>;
  environment: string;
}
