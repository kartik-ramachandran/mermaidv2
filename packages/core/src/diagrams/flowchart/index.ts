import type { DiagramPlugin } from '../../plugin/types.js';
import { parseFlowchart } from './parser.js';

/**
 * Flowchart plugin. The grammar lives in ./parser.ts (Chevrotain). This file is
 * now just the plugin shell — `detect` + delegate to `parse`. Note how swapping
 * the parser implementation (regex -> grammar) changed ONLY this folder; the IR
 * it emits is unchanged, so layout, rendering, the engine, and all tests are
 * untouched. That is the extensibility guarantee the IR boundary buys you.
 */
const HEADER = /^\s*(flowchart|graph)\s+(TB|TD|BT|LR|RL)\b/i;

export const flowchartPlugin: DiagramPlugin = {
  type: 'flowchart',

  detect(text) {
    const first =
      text
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
    return HEADER.test(first);
  },

  parse(text) {
    // Pull out `click <id> "<target>"` directives (drill-down / links) before parsing,
    // since the grammar doesn't model them, then attach them to the matching nodes.
    const { clicks, stripped } = extractClicks(text);
    const ir = parseFlowchart(stripped);
    if (clicks.size) {
      for (const node of ir.nodes) {
        const target = clicks.get(node.id);
        if (target) node.data = { ...node.data, drilldown: target };
      }
    }
    return ir;
  },
};

const CLICK = /^\s*click\s+(\w+)\s+(?:"([^"]+)"|(\S+))/;

function extractClicks(text: string): { clicks: Map<string, string>; stripped: string } {
  const clicks = new Map<string, string>();
  const kept: string[] = [];
  for (const line of text.split('\n')) {
    const m = CLICK.exec(line);
    if (m) clicks.set(m[1], (m[2] ?? m[3]).trim());
    else kept.push(line);
  }
  return { clicks, stripped: kept.join('\n') };
}
