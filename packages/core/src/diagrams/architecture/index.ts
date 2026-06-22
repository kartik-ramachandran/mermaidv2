import type { DiagramIR, IREdge, IRNode } from '../../ir/types.js';
import type { DiagramPlugin } from '../../plugin/types.js';
import { ArchitectureLayout } from '../../layout/architecture.js';

/**
 * Architecture-beta plugin — https://mermaid.js.org/syntax/architecture.html
 *
 *   architecture-beta
 *     group api(cloud)[API]
 *     service db(database)[Database] in api
 *     service server(server)[Server] in api
 *     db:R -- L:server
 *     server:B --> T:internet
 *
 * Groups become container nodes, services become icon tiles, junctions become
 * small dots, and edges carry their L/R/T/B ports in `data` for the layout to
 * route. Renders with the new group/service SVG components + ArchitectureLayout.
 */
const HEADER = /^\s*architecture(?:-beta)?\b/;
const GROUP = /^group\s+(\w+)\s*(?:\(([^)]*)\))?\s*(?:\[([^\]]*)\])?\s*(?:in\s+(\w+))?$/;
const SERVICE = /^service\s+(\w+)\s*(?:\(([^)]*)\))?\s*(?:\[([^\]]*)\])?\s*(?:in\s+(\w+))?$/;
const JUNCTION = /^junction\s+(\w+)(?:\s+in\s+(\w+))?$/;
const EDGE = /^(\w+)(?:\{\w+\})?:([TBLR])\s*(<?--+>?)\s*([TBLR]):(\w+)(?:\{\w+\})?$/;

// Built-in icon names -> glyphs (iconify "set:name" falls back to a generic tile).
const ICONS: Record<string, string> = {
  cloud: '☁️', database: '🗄️', disk: '💽', internet: '🌐', server: '🖥️',
};
const iconFor = (name?: string): string | undefined => {
  if (!name) return undefined;
  return ICONS[name] ?? '⬡'; // unknown / iconify "set:name" -> generic tile glyph
};

export const architecturePlugin: DiagramPlugin = {
  type: 'architecture',
  preferredLayout: new ArchitectureLayout(),

  detect(text) {
    return HEADER.test(firstMeaningfulLine(text));
  },

  parse(text) {
    const lines = text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('%%'));
    if (!HEADER.test(lines.shift() ?? '')) throw new Error('architecture: missing "architecture-beta" header');

    const nodes = new Map<string, IRNode>();
    const edges: IREdge[] = [];

    for (const line of lines) {
      const g = GROUP.exec(line);
      if (g) {
        nodes.set(g[1], { id: g[1], label: g[3] || g[1], shape: 'group', data: pruneUndefined({ kind: 'group', icon: iconFor(g[2]), parent: g[4] }) });
        continue;
      }
      const s = SERVICE.exec(line);
      if (s) {
        nodes.set(s[1], { id: s[1], label: s[3] || s[1], shape: 'service', data: pruneUndefined({ kind: 'service', icon: iconFor(s[2]), parent: s[4] }) });
        continue;
      }
      const j = JUNCTION.exec(line);
      if (j) {
        nodes.set(j[1], { id: j[1], label: '', shape: 'circle', data: pruneUndefined({ kind: 'junction', parent: j[2] }) });
        continue;
      }
      const e = EDGE.exec(line);
      if (e) {
        const [, from, fromSide, op, toSide, to] = e;
        edges.push({ from, to, arrow: op, data: { fromSide, toSide } });
      }
    }

    if (!nodes.size) throw new Error('architecture: no services or groups found');
    return { type: 'architecture', direction: 'LR', nodes: [...nodes.values()], edges } satisfies DiagramIR;
  },
};

function pruneUndefined<T extends Record<string, unknown>>(obj: T): T {
  for (const k of Object.keys(obj)) if (obj[k] === undefined) delete obj[k];
  return obj;
}

function firstMeaningfulLine(text: string): string {
  return text.split('\n').map((l) => l.trim()).find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
}
