import type { DiagramIR, IREdge, IRNode, NodeShape } from '../../ir/types.js';
import type { DiagramPlugin } from '../../plugin/types.js';
import { MindmapLayout } from '../../layout/mindmap.js';

/**
 * Mindmap plugin — implements the full syntax from
 * https://mermaid.js.org/syntax/mindmap.html
 *
 *   mindmap
 *     root((Big idea))            %% circle
 *       Origins                   %% default (rect)
 *         Long history
 *         ::icon(fa fa-book)      %% icon attaches to the previous node
 *       Research[Square]          %% [..] square, (..) rounded, ((..)) circle,
 *       Tools{{Hexagon}}          %% {{..}} hexagon, )..( bang, ).. ) cloud
 *       Hot)Bang(:::urgent        %% :::class attaches classes
 *
 * Hierarchy is set purely by indentation. The result is a tree, modeled in the
 * shared IR as nodes + parent->child edges, so layout/render need no special cases
 * beyond the new mindmap node shapes.
 */
const HEADER = /^\s*mindmap\b/;

export const mindmapPlugin: DiagramPlugin = {
  type: 'mindmap',
  preferredLayout: new MindmapLayout(),

  detect(text) {
    return HEADER.test(firstMeaningfulLine(text));
  },

  parse(text) {
    const rawLines = text.split('\n');
    const nodes: IRNode[] = [];
    const edges: IREdge[] = [];
    // Stack of {indent, id} tracking the current ancestor chain.
    const stack: { indent: number; id: string }[] = [];
    let counter = 0;
    let lastNodeId: string | null = null;
    let seenHeader = false;

    for (const raw of rawLines) {
      if (!raw.trim() || raw.trim().startsWith('%%')) continue;
      if (!seenHeader) {
        if (!HEADER.test(raw)) throw new Error('mindmap: must start with "mindmap"');
        seenHeader = true;
        continue;
      }

      const indent = leadingWidth(raw);
      const content = raw.trim();

      // Decorators attach to the most recent node, they don't create one.
      if (content.startsWith('::icon(')) {
        const icon = /^::icon\(([^)]*)\)/.exec(content)?.[1]?.trim();
        if (icon && lastNodeId) byId(nodes, lastNodeId).data = { ...byId(nodes, lastNodeId).data, icon };
        continue;
      }
      if (content.startsWith(':::')) {
        const classes = content.slice(3).trim().split(/\s+/).filter(Boolean);
        if (lastNodeId) byId(nodes, lastNodeId).data = { ...byId(nodes, lastNodeId).data, classes };
        continue;
      }

      const node = parseNodeLine(content, `mm${counter++}`);
      nodes.push(node);
      lastNodeId = node.id;

      // Find this node's parent: nearest ancestor with smaller indent.
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      if (stack.length) edges.push({ from: stack[stack.length - 1].id, to: node.id });
      stack.push({ indent, id: node.id });
    }

    if (!nodes.length) throw new Error('mindmap: no nodes found');
    return { type: 'mindmap', direction: 'LR', nodes, edges } satisfies DiagramIR;
  },
};

/** Shape delimiters, longest/most-specific first so `((` wins over `(`, etc. */
const SHAPES: { open: string; close: string; shape: NodeShape }[] = [
  { open: '((', close: '))', shape: 'circle' },
  { open: '{{', close: '}}', shape: 'hexagon' },
  { open: ')', close: ')', shape: 'cloud' },
  { open: ')', close: '(', shape: 'bang' },
  { open: '[', close: ']', shape: 'rect' },
  { open: '(', close: ')', shape: 'round' },
];

function parseNodeLine(content: string, id: string): IRNode {
  // Optional trailing :::classes
  let classes: string[] | undefined;
  const classIdx = content.indexOf(':::');
  if (classIdx !== -1) {
    classes = content.slice(classIdx + 3).trim().split(/\s+/).filter(Boolean);
    content = content.slice(0, classIdx).trim();
  }

  for (const { open, close, shape } of SHAPES) {
    const start = content.indexOf(open);
    if (start === -1) continue;
    const end = content.lastIndexOf(close);
    // For same-delimiter shapes (cloud `)..)`) the close must be a *different* char position.
    if (end <= start + open.length - 1) continue;
    const label = stripMarkdown(content.slice(start + open.length, end));
    const node: IRNode = { id, label: label || id, shape };
    if (classes) node.data = { classes };
    return node;
  }

  // Default: plain text (rounded-rect look).
  const node: IRNode = { id, label: stripMarkdown(content), shape: 'rect' };
  if (classes) node.data = { classes };
  return node;
}

// Markdown strings: drop surrounding quotes, bold/italic asterisk markers, collapse whitespace.
function stripMarkdown(s: string): string {
  return s
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function leadingWidth(line: string): number {
  let w = 0;
  for (const ch of line) {
    if (ch === ' ') w += 1;
    else if (ch === '\t') w += 4;
    else break;
  }
  return w;
}

function byId(nodes: IRNode[], id: string): IRNode {
  return nodes.find((n) => n.id === id)!;
}

function firstMeaningfulLine(text: string): string {
  return text.split('\n').map((l) => l.trim()).find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
}
