import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';

const engine = createEngine();

const SAMPLE = `sequenceDiagram
  participant A as Alice
  participant B as Bob
  A->>B: Hello Bob
  B-->>A: Hi Alice
  A->>A: ponders`;

describe('sequence plugin + SequenceLayout', () => {
  it('parses participants (with aliases) and ordered messages', async () => {
    const ir = await engine.toPositioned(SAMPLE);
    expect(ir.type).toBe('sequence');
    expect(ir.nodes.map((n) => `${n.id}:${n.label}`)).toEqual(['A:Alice', 'B:Bob']);
    expect(ir.edges).toHaveLength(3);
    // Participants are columns at the top row; messages descend in declaration order.
    expect(ir.nodes.every((n) => n.y === 0)).toBe(true);
    const ys = ir.edges.map((e) => e.points[0].y);
    expect(ys[0]).toBeLessThan(ys[1]);
    expect(ys[1]).toBeLessThan(ys[2]);
  });

  it('uses the plugin preferredLayout automatically (no opts needed)', async () => {
    const ir = await engine.toPositioned(SAMPLE);
    // Lifelines are emitted as decorations — the layered layout would never do this.
    const lifelines = (ir.decorations ?? []).filter((d) => d.kind === 'line' && d.role === 'lifeline');
    expect(lifelines).toHaveLength(2);
  });

  it('renders lifelines + a self-message loop', async () => {
    const svg = await engine.render(SAMPLE);
    expect(svg).toContain('stroke-dasharray'); // dashed lifelines
    expect(svg).toContain('Hello Bob');
    // self-message A->>A produced a multi-point loop polyline
    const self = (await engine.toPositioned(SAMPLE)).edges.find((e) => e.from === e.to)!;
    expect(self.points.length).toBeGreaterThan(2);
  });
});
