import type { DiagramIR } from '../ir/types.js';
import type { LayoutEngine } from '../layout/engine.js';

/**
 * A diagram type (flowchart, sequence, class, ...) is a plugin.
 *
 * A plugin's ONLY job is text -> DiagramIR. It knows nothing about layout or
 * rendering. This is what makes v2 extensible: third parties ship a plugin
 * package, register it, and get layout + rendering + theming for free.
 */
export interface DiagramPlugin {
  /** Unique diagram type id, e.g. "flowchart". */
  type: string;

  /**
   * Cheap check: could this text be my diagram type?
   * Typically inspects the first non-empty line (the header keyword).
   */
  detect(text: string): boolean;

  /** Turn diagram source into the shared IR. Throw on parse errors. */
  parse(text: string): DiagramIR;

  /**
   * Optional default layout for this diagram type (e.g. sequence diagrams want a
   * time-ordered layout, not a graph layout). It's only a default: a caller can
   * always override per-render. Resolution order: caller opt > preferredLayout > engine default.
   */
  preferredLayout?: LayoutEngine;
}
