import type { DiagramIR, IREdge, IRNode } from '../../ir/types.js';
import type { DiagramPlugin } from '../../plugin/types.js';

/**
 * State diagram plugin (`stateDiagram-v2`). States are nodes, transitions are
 * labeled edges, and `[*]` is the start/end pseudo-state (a small circle). This
 * is a near-perfect fit for the node+edge IR, so it reuses the default layered
 * layout and generic renderer with zero changes.
 *
 *   stateDiagram-v2
 *     [*] --> Idle
 *     Idle --> Running : start
 *     Running --> Idle : stop
 *     Running --> [*]
 */
const HEADER = /^\s*stateDiagram(?:-v2)?\b/;
const TRANSITION = /^(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)\s*(?::\s*(.+))?$/;
const STATE_DECL = /^state\s+(?:"([^"]+)"\s+as\s+)?(\w+)$/;

export const statePlugin: DiagramPlugin = {
  type: 'state',

  detect(text) {
    return HEADER.test(firstMeaningfulLine(text));
  },

  parse(text) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('%%'));
    if (!HEADER.test(lines.shift() ?? '')) throw new Error('state: missing "stateDiagram" header');

    const nodes = new Map<string, IRNode>();
    const edges: IREdge[] = [];

    const ensureState = (token: string): string => {
      if (token === '[*]') {
        // Disambiguated by caller into start/end; handled there.
        return token;
      }
      if (!nodes.has(token)) nodes.set(token, { id: token, label: token, shape: 'round' });
      return token;
    };
    const pseudo = (role: 'start' | 'end'): string => {
      const id = `__${role}`;
      if (!nodes.has(id)) nodes.set(id, { id, label: role === 'start' ? '' : '', shape: 'circle', data: { pseudo: role } });
      return id;
    };

    for (const line of lines) {
      const decl = STATE_DECL.exec(line);
      if (decl) {
        const id = decl[2];
        nodes.set(id, { id, label: decl[1] ?? id, shape: 'round' });
        continue;
      }
      const t = TRANSITION.exec(line);
      if (t) {
        const from = t[1] === '[*]' ? pseudo('start') : ensureState(t[1]);
        const to = t[2] === '[*]' ? pseudo('end') : ensureState(t[2]);
        edges.push({ from, to, label: t[3]?.trim(), arrow: 'arrow' });
      }
    }

    if (!nodes.size) throw new Error('state: no states found');
    return { type: 'state', direction: 'TB', nodes: [...nodes.values()], edges } satisfies DiagramIR;
  },
};

function firstMeaningfulLine(text: string): string {
  return text.split('\n').map((l) => l.trim()).find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
}
