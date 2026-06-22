import type { DiagramIR, PositionedEdge, PositionedIR, PositionedNode } from '../ir/types.js';
import type { LayoutEngine, LayoutOptions } from './engine.js';

const COL_GAP = 56; // horizontal gap between depth levels
const ROW_GAP = 18; // vertical gap between sibling leaves
const NODE_HEIGHT = 40;
const MIN_WIDTH = 70;
const CHAR_WIDTH = 8.2;
const PAD_X = 26;

/**
 * Mindmap layout: a left-to-right tree. Roots sit on the left, each level of
 * children is a column to the right, and siblings stack vertically with parents
 * centered on their subtree (classic tidy-tree positioning).
 *
 * Like every layout it only consumes a DiagramIR (here: nodes + parent->child
 * edges) and emits a PositionedIR — so the mindmap plugin needed zero renderer
 * changes beyond its new node shapes.
 */
export class MindmapLayout implements LayoutEngine {
  name = 'mindmap';

  layout(ir: DiagramIR, _opts: LayoutOptions = {}): PositionedIR {
    const width = (label: string) => Math.max(MIN_WIDTH, label.length * CHAR_WIDTH + PAD_X);

    const childrenOf = new Map<string, string[]>();
    const hasParent = new Set<string>();
    for (const n of ir.nodes) childrenOf.set(n.id, []);
    for (const e of ir.edges) {
      childrenOf.get(e.from)?.push(e.to);
      hasParent.add(e.to);
    }
    const roots = ir.nodes.filter((n) => !hasParent.has(n.id)).map((n) => n.id);

    // Column x by depth; column width = widest node at that depth.
    const depth = new Map<string, number>();
    const order: string[] = [];
    const assignDepth = (id: string, d: number) => {
      depth.set(id, d);
      order.push(id);
      for (const c of childrenOf.get(id) ?? []) assignDepth(c, d + 1);
    };
    roots.forEach((r) => assignDepth(r, 0));

    const byId = new Map(ir.nodes.map((n) => [n.id, n]));
    const colWidth = new Map<number, number>();
    for (const id of order) {
      const d = depth.get(id)!;
      colWidth.set(d, Math.max(colWidth.get(d) ?? 0, width(byId.get(id)!.label)));
    }
    const colX = new Map<number, number>();
    let acc = 0;
    for (let d = 0; d < colWidth.size; d++) {
      colX.set(d, acc);
      acc += (colWidth.get(d) ?? MIN_WIDTH) + COL_GAP;
    }

    // Tidy-tree Y: leaves take sequential slots, parents center on their children.
    const yOf = new Map<string, number>();
    let cursorY = 0;
    const place = (id: string): number => {
      const kids = childrenOf.get(id) ?? [];
      let y: number;
      if (kids.length === 0) {
        y = cursorY + NODE_HEIGHT / 2;
        cursorY += NODE_HEIGHT + ROW_GAP;
      } else {
        const ys = kids.map(place);
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      yOf.set(id, y);
      return y;
    };
    roots.forEach(place);

    const nodes: PositionedNode[] = ir.nodes.map((n) => {
      const w = width(n.label);
      const cy = yOf.get(n.id) ?? 0;
      return { ...n, width: w, height: NODE_HEIGHT, x: colX.get(depth.get(n.id) ?? 0) ?? 0, y: cy - NODE_HEIGHT / 2 };
    });

    const pos = new Map(nodes.map((n) => [n.id, n]));
    const edges: PositionedEdge[] = ir.edges.map((e) => {
      const from = pos.get(e.from);
      const to = pos.get(e.to);
      if (!from || !to) return { ...e, points: [] };
      return {
        ...e,
        points: [
          { x: from.x + from.width, y: from.y + from.height / 2 },
          { x: to.x, y: to.y + to.height / 2 },
        ],
      };
    });

    const w = Math.max(0, ...nodes.map((n) => n.x + n.width));
    const h = Math.max(0, ...nodes.map((n) => n.y + n.height));
    return { type: ir.type, width: w, height: h, nodes, edges };
  }
}
