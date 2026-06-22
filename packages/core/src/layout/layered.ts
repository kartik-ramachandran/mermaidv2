import type {
  DiagramIR,
  Direction,
  PositionedEdge,
  PositionedIR,
  PositionedNode,
  Point,
} from '../ir/types.js';
import type { LayoutEngine, LayoutOptions } from './engine.js';

const DEFAULTS = {
  nodeWidth: 148,
  nodeHeight: 54,
  layerGap: 78,
  nodeGap: 44,
};

/**
 * Dependency-free layered ("Sugiyama-lite") layout.
 *
 * 1. Assign each node a layer = longest path from a root (topological rank).
 * 2. Order nodes within each layer (insertion order — good enough for the slice).
 * 3. Place layers along the flow axis, nodes along the cross axis.
 * 4. Route each edge as a straight 2-point polyline between node centers.
 *
 * This is intentionally simple. Its only contract is the LayoutEngine interface,
 * so replacing it with ELK.js later touches nothing else.
 */
export class LayeredLayout implements LayoutEngine {
  name = 'layered';

  layout(ir: DiagramIR, opts: LayoutOptions = {}): PositionedIR {
    const o = { ...DEFAULTS, ...opts };
    const layerOf = rankNodes(ir);

    // Bucket nodes by layer, preserving declaration order within each layer.
    const layers: string[][] = [];
    for (const node of ir.nodes) {
      const l = layerOf.get(node.id) ?? 0;
      (layers[l] ??= []).push(node.id);
    }

    const horizontal = ir.direction === 'LR' || ir.direction === 'RL';
    const positions = new Map<string, PositionedNode>();

    layers.forEach((ids, layerIndex) => {
      const along = layerIndex * (mainExtent(o, horizontal) + o.layerGap);
      ids.forEach((id, i) => {
        const cross = i * (crossExtent(o, horizontal) + o.nodeGap);
        const node = ir.nodes.find((n) => n.id === id)!;
        positions.set(id, {
          ...node,
          width: o.nodeWidth,
          height: o.nodeHeight,
          x: horizontal ? along : cross,
          y: horizontal ? cross : along,
        });
      });
    });

    const nodes = [...positions.values()];
    const edges: PositionedEdge[] = ir.edges.map((e) => ({
      ...e,
      points: routeEdge(positions.get(e.from), positions.get(e.to), ir.direction),
    }));

    const width = Math.max(0, ...nodes.map((n) => n.x + n.width));
    const height = Math.max(0, ...nodes.map((n) => n.y + n.height));

    return { type: ir.type, width, height, nodes, edges };
  }
}

function mainExtent(o: typeof DEFAULTS, horizontal: boolean): number {
  return horizontal ? o.nodeWidth : o.nodeHeight;
}

function crossExtent(o: typeof DEFAULTS, horizontal: boolean): number {
  return horizontal ? o.nodeHeight : o.nodeWidth;
}

/** Longest-path layer assignment via memoized DFS over incoming edges. */
function rankNodes(ir: DiagramIR): Map<string, number> {
  const incoming = new Map<string, string[]>();
  for (const n of ir.nodes) incoming.set(n.id, []);
  for (const e of ir.edges) incoming.get(e.to)?.push(e.from);

  const rank = new Map<string, number>();
  const visiting = new Set<string>();

  const compute = (id: string): number => {
    if (rank.has(id)) return rank.get(id)!;
    if (visiting.has(id)) return 0; // cycle guard
    visiting.add(id);
    const parents = incoming.get(id) ?? [];
    const r = parents.length === 0 ? 0 : Math.max(...parents.map((p) => compute(p) + 1));
    visiting.delete(id);
    rank.set(id, r);
    return r;
  };

  for (const n of ir.nodes) compute(n.id);
  return rank;
}

/** Straight line between the facing edges of two node centers. */
function routeEdge(
  from: PositionedNode | undefined,
  to: PositionedNode | undefined,
  _dir: Direction,
): Point[] {
  if (!from || !to) return [];
  return [center(from), center(to)];
}

function center(n: PositionedNode): Point {
  return { x: n.x + n.width / 2, y: n.y + n.height / 2 };
}
