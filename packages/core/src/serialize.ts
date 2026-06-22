import type { DiagramIR, IRNode, NodeShape } from './ir/types.js';

/**
 * IR -> Mermaid text. The exact inverse of the flowchart parser, and the key to
 * "draw on the canvas, get code on the left": a drawing is just a graph, a graph
 * is a DiagramIR, and this turns that IR back into Mermaid source. Pure function,
 * fully deterministic — no AI needed for structured input.
 *
 *   canvas --build--> DiagramIR --serialize--> Mermaid text --parse--> DiagramIR (round-trips)
 */

// Flowchart node shapes only — mindmap-specific shapes never appear in flowchart source.
const WRAP: Partial<Record<NodeShape, [string, string]>> = {
  rect: ['[', ']'],
  round: ['(', ')'],
  stadium: ['([', '])'],
  circle: ['((', '))'],
  diamond: ['{', '}'],
};

export function serialize(ir: DiagramIR): string {
  // Only flowchart has a text grammar in the slice; extend per diagram type later.
  if (ir.type !== 'flowchart') {
    throw new Error(`serialize: no emitter for diagram type "${ir.type}" yet`);
  }
  return serializeFlowchart(ir);
}

export function serializeFlowchart(ir: DiagramIR): string {
  const byId = new Map(ir.nodes.map((n) => [n.id, n]));
  const declared = new Set<string>();

  // First mention of a node carries its label/shape; later mentions are just the id.
  const ref = (id: string): string => {
    if (declared.has(id)) return id;
    declared.add(id);
    return declNode(byId.get(id), id);
  };

  const dir = ir.direction === 'TB' ? 'TD' : ir.direction;
  const lines = [`flowchart ${dir}`];

  for (const e of ir.edges) {
    const label = e.label ? `|${sanitizeLabel(e.label)}|` : '';
    lines.push(`  ${ref(e.from)} -->${label} ${ref(e.to)}`);
  }

  // Nodes with no edges still need to appear.
  for (const n of ir.nodes) {
    if (!declared.has(n.id)) lines.push(`  ${ref(n.id)}`);
  }

  // Preserve drill-down / link directives so canvas <-> code round-trips.
  for (const n of ir.nodes) {
    const drill = (n.data?.drilldown ?? n.data?.link) as string | undefined;
    if (drill) lines.push(`  click ${n.id} "${drill}"`);
  }

  return lines.join('\n');
}

function declNode(node: IRNode | undefined, id: string): string {
  if (!node) return id;
  // If the label is just the id, emit the bare id (a rect with id-label round-trips fine).
  if (node.label === node.id && node.shape === 'rect') return node.id;
  const [open, close] = WRAP[node.shape] ?? ['[', ']'];
  return `${node.id}${open}${sanitizeLabel(node.label)}${close}`;
}

/** Keep labels on one line and free of characters that would break the simple grammar. */
function sanitizeLabel(label: string): string {
  return label.replace(/\s+/g, ' ').replace(/[[\](){}|]/g, '').trim();
}
