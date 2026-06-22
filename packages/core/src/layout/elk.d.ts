// Minimal ambient typing for the bundled ELK entrypoint so `tsc` is happy
// without pulling extra @types. Covers only what ElkLayout uses.
declare module 'elkjs/lib/elk.bundled.js' {
  export interface ElkPoint {
    x: number;
    y: number;
  }
  export interface ElkEdgeSection {
    startPoint: ElkPoint;
    endPoint: ElkPoint;
    bendPoints?: ElkPoint[];
  }
  export interface ElkExtendedEdge {
    id: string;
    sources: string[];
    targets: string[];
    sections?: ElkEdgeSection[];
  }
  export interface ElkNode {
    id: string;
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    children?: ElkNode[];
    edges?: ElkExtendedEdge[];
    layoutOptions?: Record<string, string>;
  }
  export default class ELK {
    constructor(options?: unknown);
    layout(graph: ElkNode): Promise<ElkNode>;
  }
}
