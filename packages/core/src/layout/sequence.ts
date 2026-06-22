import type {
  Decoration,
  DiagramIR,
  PositionedEdge,
  PositionedIR,
  PositionedNode,
  Point,
} from '../ir/types.js';
import type { LayoutEngine, LayoutOptions } from './engine.js';

const DEFAULTS = {
  participantWidth: 132,
  participantHeight: 48,
  participantGap: 82,
  messageGap: 46,
  topPad: 28,
  selfLoopWidth: 34,
};

/**
 * Sequence-diagram layout. Deliberately a SEPARATE LayoutEngine from the layered
 * graph layout — this is the payoff of the LayoutEngine seam: a diagram family
 * with totally different geometry plugs in without changing the renderer or the IR
 * contract. Participants become columns; messages become horizontal arrows at
 * increasing Y; lifelines + self-loops are emitted as generic `decorations`.
 *
 * Reads the IR as: nodes = participants (declaration order), edges = messages
 * (array order = chronological order).
 */
export class SequenceLayout implements LayoutEngine {
  name = 'sequence';

  layout(ir: DiagramIR, opts: LayoutOptions = {}): PositionedIR {
    const o = DEFAULTS;
    const colX = new Map<string, number>();
    const nodes: PositionedNode[] = ir.nodes.map((p, i) => {
      const x = i * (o.participantWidth + o.participantGap);
      colX.set(p.id, x + o.participantWidth / 2);
      return { ...p, x, y: 0, width: o.participantWidth, height: o.participantHeight };
    });

    const firstMessageY = o.participantHeight + o.topPad;
    let y = firstMessageY;
    const edges: PositionedEdge[] = [];

    for (const m of ir.edges) {
      const from = colX.get(m.from);
      const to = colX.get(m.to);
      if (from === undefined || to === undefined) continue;

      if (m.from === m.to) {
        // Self-message: a small rightward loop.
        const loop = o.selfLoopWidth;
        edges.push({
          ...m,
          points: [
            { x: from, y },
            { x: from + loop, y },
            { x: from + loop, y: y + 14 },
            { x: from, y: y + 14 },
          ],
        });
        y += o.messageGap + 14;
      } else {
        edges.push({ ...m, points: [{ x: from, y }, { x: to, y }] satisfies Point[] });
        y += o.messageGap;
      }
    }

    const bottom = y + o.topPad;
    const width = Math.max(0, ...nodes.map((n) => n.x + n.width));

    // Lifelines: dashed verticals under each participant, behind everything.
    const decorations: Decoration[] = nodes.map((n) => ({
      kind: 'line',
      x1: n.x + n.width / 2,
      y1: n.height,
      x2: n.x + n.width / 2,
      y2: bottom,
      dashed: true,
      role: 'lifeline',
    }));

    return { type: ir.type, width, height: bottom, nodes, edges, decorations };
  }
}
