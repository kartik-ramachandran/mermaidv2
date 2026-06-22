import type { DiagramIR, IREdge, IRNode } from '../../ir/types.js';
import type { DiagramPlugin } from '../../plugin/types.js';

/**
 * Class diagram plugin (`classDiagram`). Each class is a node (its members are
 * parsed into `node.data.members`, ready for a compartment renderer); each
 * relationship is a typed edge. Reuses the default layered layout.
 *
 *   classDiagram
 *     class Animal {
 *       +String name
 *       +makeSound() void
 *     }
 *     Animal <|-- Dog : extends
 *     Animal *-- Leg
 *     Dog ..> Bone
 */
const HEADER = /^\s*classDiagram\b/;
const REL = /^(\w+)\s*(<\|--|--\|>|\*--|o--|--\*|--o|\.\.\|>|\.\.>|<\.\.|-->|<--|--)\s*(\w+)\s*(?::\s*(.+))?$/;
const MEMBER_SHORTHAND = /^(\w+)\s*:\s*(.+)$/;

// Relationship operator -> human label (used when no explicit `: label` is given).
const REL_LABEL: Record<string, string> = {
  '<|--': 'inherits', '--|>': 'inherits',
  '*--': 'composition', '--*': 'composition',
  'o--': 'aggregation', '--o': 'aggregation',
  '..|>': 'realizes', '..>': 'depends', '<..': 'depends',
  '-->': '', '<--': '', '--': '',
};

export const classPlugin: DiagramPlugin = {
  type: 'class',

  detect(text) {
    return HEADER.test(firstMeaningfulLine(text));
  },

  parse(text) {
    const lines = text.split('\n').map((l) => l.trim());
    if (!HEADER.test(lines.shift() ?? '')) throw new Error('class: missing "classDiagram" header');

    const nodes = new Map<string, IRNode>();
    const edges: IREdge[] = [];
    const ensure = (id: string): IRNode => {
      let n = nodes.get(id);
      if (!n) {
        n = { id, label: id, shape: 'rect', data: { members: [] as string[] } };
        nodes.set(id, n);
      }
      return n;
    };
    const addMember = (id: string, member: string) => {
      const n = ensure(id);
      (n.data!.members as string[]).push(member.trim());
    };

    let current: string | null = null; // class currently being defined in a { } block
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('%%')) continue;

      if (current) {
        if (line === '}') { current = null; continue; }
        addMember(current, line);
        continue;
      }

      // class Foo {  | class Foo { } | class Foo
      const cls = /^class\s+(\w+)\s*(\{)?\s*(\})?$/.exec(line);
      if (cls) {
        ensure(cls[1]);
        if (cls[2] && !cls[3]) current = cls[1];
        continue;
      }

      const rel = REL.exec(line);
      if (rel) {
        const [, a, op, b, label] = rel;
        ensure(a);
        ensure(b);
        edges.push({ from: a, to: b, label: (label?.trim() || REL_LABEL[op]) || undefined, arrow: op });
        continue;
      }

      const short = MEMBER_SHORTHAND.exec(line);
      if (short) addMember(short[1], short[2]);
    }

    if (!nodes.size) throw new Error('class: no classes found');
    return { type: 'class', direction: 'TB', nodes: [...nodes.values()], edges } satisfies DiagramIR;
  },
};

function firstMeaningfulLine(text: string): string {
  return text.split('\n').map((l) => l.trim()).find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
}
