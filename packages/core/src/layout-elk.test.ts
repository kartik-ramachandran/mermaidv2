import { describe, expect, it } from 'vitest';
import { createEngine, ElkLayout, LayeredLayout } from './index.js';

const engine = createEngine();

const FLOW = `flowchart TD
  A[Start] --> B{Choice}
  B -->|yes| C(Do thing)
  B -->|no| D(Stop)
  C --> D`;

describe('ELK layout is swappable behind LayoutEngine', () => {
  it('positions all nodes and routes every edge', async () => {
    const ir = await engine.toPositioned(FLOW, { layout: new ElkLayout() });
    expect(ir.nodes).toHaveLength(4);
    expect(ir.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
    // ELK returns routed edge geometry (>= 2 points each).
    expect(ir.edges.every((e) => e.points.length >= 2)).toBe(true);
    expect(ir.width).toBeGreaterThan(0);
  });

  it('is a drop-in for the default layered layout (same IR contract)', async () => {
    const elk = await engine.toPositioned(FLOW, { layout: new ElkLayout() });
    const layered = await engine.toPositioned(FLOW, { layout: new LayeredLayout() });
    // Same nodes/edges regardless of engine — only coordinates differ.
    expect(elk.nodes.map((n) => n.id).sort()).toEqual(layered.nodes.map((n) => n.id).sort());
    expect(elk.edges.length).toBe(layered.edges.length);
  });
});
