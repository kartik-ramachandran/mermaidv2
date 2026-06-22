import { describe, expect, it } from 'vitest';
import { flowchartPlugin } from './diagrams/flowchart/index.js';
import { serializeFlowchart } from './serialize.js';
import type { DiagramIR } from './ir/types.js';

// A canvas-like graph: ids are synthetic (n1/n2/...), labels are human text.
const canvasIR: DiagramIR = {
  type: 'flowchart',
  direction: 'TB',
  nodes: [
    { id: 'n1', label: 'Process', shape: 'rect' },
    { id: 'n2', label: 'Decision', shape: 'diamond' },
    { id: 'n3', label: 'Done', shape: 'round' },
  ],
  edges: [
    { from: 'n1', to: 'n2' },
    { from: 'n2', to: 'n3', label: 'yes' },
  ],
};

describe('serialize: IR -> Mermaid (inverse of the parser)', () => {
  it('emits valid flowchart source from a graph', () => {
    const text = serializeFlowchart(canvasIR);
    expect(text).toContain('flowchart TD');
    expect(text).toContain('n1[Process] --> n2{Decision}');
    expect(text).toContain('n2 -->|yes| n3(Done)');
  });

  it('round-trips: parse(serialize(ir)) reproduces nodes, shapes, and edges', () => {
    const reparsed = flowchartPlugin.parse(serializeFlowchart(canvasIR));
    expect(reparsed.nodes).toEqual(canvasIR.nodes);
    expect(reparsed.edges.map((e) => ({ from: e.from, to: e.to, label: e.label }))).toEqual([
      { from: 'n1', to: 'n2', label: undefined },
      { from: 'n2', to: 'n3', label: 'yes' },
    ]);
  });

  it('includes nodes that have no edges', () => {
    const text = serializeFlowchart({
      type: 'flowchart',
      direction: 'LR',
      nodes: [{ id: 'solo', label: 'Lonely', shape: 'rect' }],
      edges: [],
    });
    expect(text).toBe('flowchart LR\n  solo[Lonely]');
  });
});
