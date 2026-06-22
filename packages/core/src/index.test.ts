import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';

const engine = createEngine();

const SAMPLE = `flowchart TD
  A[Start] --> B{Choice}
  B -->|yes| C(Do thing)
  B -->|no| D(Stop)
  C --> D`;

describe('flowchart vertical slice', () => {
  it('parses + layouts into positioned IR', async () => {
    const ir = await engine.toPositioned(SAMPLE);
    expect(ir.type).toBe('flowchart');
    expect(ir.nodes.map((n) => n.id).sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(ir.edges).toHaveLength(4);
    // Every node has been positioned and sized.
    expect(ir.nodes.every((n) => n.width > 0 && n.height > 0)).toBe(true);
    // Longest-path layering: D is below C is below B is below A.
    const y = Object.fromEntries(ir.nodes.map((n) => [n.id, n.y]));
    expect(y.A).toBeLessThan(y.B);
    expect(y.B).toBeLessThan(y.C);
    expect(y.C).toBeLessThan(y.D);
  });

  it('renders DOM-free SVG with arrow + diamond', async () => {
    const svg = await engine.render(SAMPLE);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<polygon'); // the {Choice} diamond
    expect(svg).toContain('marker-end="url(#arrowEnd)"');
    expect(svg).toContain('yes'); // edge label
  });

  it('rejects unknown diagram types', async () => {
    await expect(engine.render('gantt\n title unsupported')).rejects.toThrow(/No diagram plugin/);
  });
});
