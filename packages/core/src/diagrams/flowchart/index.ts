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
    return parseFlowchart(text);
  },
};
