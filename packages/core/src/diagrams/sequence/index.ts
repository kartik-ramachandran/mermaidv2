import type { DiagramIR, IREdge, IRNode } from '../../ir/types.js';
import type { DiagramPlugin } from '../../plugin/types.js';
import { SequenceLayout } from '../../layout/sequence.js';

/**
 * Sequence diagram plugin. A deliberately different shape from flowchart, to
 * prove the plugin + layout seams hold for a non-graph diagram family.
 *
 * Supported subset:
 *   sequenceDiagram
 *   participant A as Alice      // declare + alias (order = column order)
 *   actor B                     // actor is treated as a participant
 *   A->>B: Hello                // solid arrow
 *   B-->>A: Hi back             // dashed arrow (reply)
 *   A->>A: think                // self-message
 *
 * Emits the shared IR: nodes = participants, edges = messages in chronological order.
 */
const HEADER = /^\s*sequenceDiagram\b/;
const DECL = /^(?:participant|actor)\s+(\w+)(?:\s+as\s+(.+))?$/i;
const MESSAGE = /^(\w+)\s*(-{1,2}>>?)\s*(\w+)\s*:\s*(.*)$/;

export const sequencePlugin: DiagramPlugin = {
  type: 'sequence',
  preferredLayout: new SequenceLayout(),

  detect(text) {
    return HEADER.test(firstMeaningfulLine(text));
  },

  parse(text) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('%%'));

    if (!HEADER.test(lines.shift() ?? '')) {
      throw new Error('sequence: missing "sequenceDiagram" header');
    }

    const nodes = new Map<string, IRNode>();
    const edges: IREdge[] = [];

    const ensure = (id: string, label?: string): void => {
      const existing = nodes.get(id);
      if (!existing) {
        nodes.set(id, { id, label: label ?? id, shape: 'rect' });
      } else if (label) {
        existing.label = label;
      }
    };

    for (const line of lines) {
      const decl = DECL.exec(line);
      if (decl) {
        ensure(decl[1], decl[2]?.trim());
        continue;
      }
      const msg = MESSAGE.exec(line);
      if (msg) {
        const [, from, op, to, label] = msg;
        ensure(from);
        ensure(to);
        edges.push({
          from,
          to,
          label: label.trim() || undefined,
          arrow: 'arrow',
          // dashed replies use the `--` form; stash for renderers that care.
        });
        if (op.startsWith('--')) (edges[edges.length - 1] as IREdge & { data?: object }).arrow = 'dashed';
      }
      // Unknown lines (notes, loops, ...) are ignored in the slice.
    }

    return { type: 'sequence', direction: 'TB', nodes: [...nodes.values()], edges } satisfies DiagramIR;
  },
};

function firstMeaningfulLine(text: string): string {
  return (
    text
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('%%')) ?? ''
  );
}
