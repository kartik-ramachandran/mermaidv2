/**
 * The Intermediate Representation (IR) is the contract that decouples every
 * stage of the pipeline:
 *
 *   text --[plugin.parse]--> DiagramIR --[layout]--> PositionedIR --[render]--> SVG
 *
 * - A *diagram plugin* only needs to produce a `DiagramIR` (it never touches layout or rendering).
 * - A *layout engine* only needs to turn a `DiagramIR` into a `PositionedIR`.
 * - A *renderer* only needs to turn a `PositionedIR` into output (SVG today; Canvas/DOM later).
 *
 * This is the single most important boundary in the v2 architecture. Keep it stable
 * and keep it free of any rendering- or grammar-specific concepts.
 */

export type Direction = 'TB' | 'BT' | 'LR' | 'RL';

export type NodeShape =
  | 'rect'
  | 'round'
  | 'stadium'
  | 'circle'
  | 'diamond'
  // mindmap shapes
  | 'hexagon'
  | 'cloud'
  | 'bang'
  // architecture shapes
  | 'group'
  | 'service';

/** Semantic node, before layout. No coordinates. */
export interface IRNode {
  id: string;
  label: string;
  shape: NodeShape;
  /** Free-form bag for plugin-specific data the renderer/layout may opt into. */
  data?: Record<string, unknown>;
}

/** Semantic edge, before layout. No geometry. */
export interface IREdge {
  from: string;
  to: string;
  label?: string;
  /** 'arrow' | 'none' | ... — kept open for plugins. */
  arrow?: string;
  /** Free-form bag for plugin-specific data (e.g. architecture port sides). */
  data?: Record<string, unknown>;
}

/** Output of a diagram plugin's parse step. The layout engine consumes this. */
export interface DiagramIR {
  type: string;
  direction: Direction;
  nodes: IRNode[];
  edges: IREdge[];
}

/* ---- Positioned IR: output of layout, input to renderer ---- */

export interface PositionedNode extends IRNode {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface PositionedEdge extends IREdge {
  /** Polyline from source to target, in diagram coordinates. */
  points: Point[];
}

/**
 * Low-level drawing primitives a layout may emit for visuals that aren't nodes
 * or edges — e.g. sequence-diagram lifelines and activation bars. This keeps the
 * renderer generic (it just draws primitives) while letting any diagram family
 * contribute its own chrome without the renderer learning about that family.
 */
export type Decoration =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; dashed?: boolean; role?: string }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; role?: string };

export interface PositionedIR {
  type: string;
  width: number;
  height: number;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  /** Optional layout-emitted primitives, drawn beneath nodes/edges. */
  decorations?: Decoration[];
}
