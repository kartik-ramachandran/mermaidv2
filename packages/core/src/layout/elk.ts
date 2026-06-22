import ELK from 'elkjs/lib/elk.bundled.js';
import type { DiagramIR, Direction, PositionedEdge, PositionedIR, PositionedNode, Point } from '../ir/types.js';
import type { LayoutEngine, LayoutOptions } from './engine.js';

const DEFAULTS = {
  nodeWidth: 120,
  nodeHeight: 44,
  layerGap: 60,
  nodeGap: 30,
};

const ELK_DIRECTION: Record<Direction, string> = {
  TB: 'DOWN',
  BT: 'UP',
  LR: 'RIGHT',
  RL: 'LEFT',
};

/**
 * Production-grade layout via ELK.js, behind the exact same LayoutEngine
 * interface as the dependency-free LayeredLayout. Swapping between them is a
 * one-line change at the call site — nothing else in the pipeline moves. That is
 * the entire point of the IR/LayoutEngine boundary.
 *
 * Uses the *bundled* ELK build, which runs in-process (no web worker), so it
 * works identically in the browser, Node, and the .NET render sidecar.
 */
export class ElkLayout implements LayoutEngine {
  name = 'elk';
  private elk = new ELK();

  async layout(ir: DiagramIR, opts: LayoutOptions = {}): Promise<PositionedIR> {
    const o = { ...DEFAULTS, ...opts };

    const graph = {
      id: 'root',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': ELK_DIRECTION[ir.direction],
        'elk.spacing.nodeNode': String(o.nodeGap),
        'elk.layered.spacing.nodeNodeBetweenLayers': String(o.layerGap),
      },
      children: ir.nodes.map((n) => ({ id: n.id, width: o.nodeWidth, height: o.nodeHeight })),
      edges: ir.edges.map((e, i) => ({ id: `e${i}`, sources: [e.from], targets: [e.to] })),
    };

    const res = await this.elk.layout(graph);

    const byId = new Map(ir.nodes.map((n) => [n.id, n]));
    const nodes: PositionedNode[] = (res.children ?? []).map((c) => {
      const src = byId.get(c.id)!;
      return {
        ...src,
        x: c.x ?? 0,
        y: c.y ?? 0,
        width: c.width ?? o.nodeWidth,
        height: c.height ?? o.nodeHeight,
      };
    });

    const sectionsById = new Map((res.edges ?? []).map((e) => [e.id, e]));
    const edges: PositionedEdge[] = ir.edges.map((e, i) => {
      const routed = sectionsById.get(`e${i}`);
      const section = routed?.sections?.[0];
      const points: Point[] = section
        ? [section.startPoint, ...(section.bendPoints ?? []), section.endPoint]
        : [];
      return { ...e, points };
    });

    return {
      type: ir.type,
      width: res.width ?? Math.max(0, ...nodes.map((n) => n.x + n.width)),
      height: res.height ?? Math.max(0, ...nodes.map((n) => n.y + n.height)),
      nodes,
      edges,
    };
  }
}
