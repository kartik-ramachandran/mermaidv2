import type { DiagramIR, PositionedIR } from '../ir/types.js';

export interface LayoutOptions {
  /** Per-node sizing hints (the renderer/layout can refine with text metrics later). */
  nodeWidth?: number;
  nodeHeight?: number;
  /** Gap between layers and between nodes within a layer. */
  layerGap?: number;
  nodeGap?: number;
}

/**
 * Pluggable layout engine. The default is a tiny dependency-free layered layout
 * (see ./layered.ts) so the slice runs with zero install. The real v2 swaps in
 * ELK.js behind this exact interface — nothing downstream changes.
 */
export interface LayoutEngine {
  name: string;
  layout(ir: DiagramIR, opts?: LayoutOptions): PositionedIR | Promise<PositionedIR>;
}
