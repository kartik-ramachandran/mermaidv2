import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';
import { flowchartPlugin } from './diagrams/flowchart/index.js';

const engine = createEngine();

const SRC = `flowchart TD
  web[Web App] --> gw[API Gateway]
  gw --> db[Database]
  click gw "gateway"
  click db "https://example.com/db"`;

describe('flowchart drill-down (click directives)', () => {
  it('strips click lines and attaches drilldown targets to nodes', () => {
    const ir = flowchartPlugin.parse(SRC);
    expect(ir.nodes.find((n) => n.id === 'gw')!.data?.drilldown).toBe('gateway');
    expect(ir.nodes.find((n) => n.id === 'db')!.data?.drilldown).toBe('https://example.com/db');
    expect(ir.nodes.find((n) => n.id === 'web')!.data?.drilldown).toBeUndefined();
    // click lines must not become spurious nodes/edges
    expect(ir.nodes.map((n) => n.id).sort()).toEqual(['db', 'gw', 'web']);
    expect(ir.edges).toHaveLength(2);
  });

  it('renders clickable nodes with a data-drill attribute', async () => {
    const svg = await engine.render(SRC);
    expect(svg).toContain('data-drill="gateway"');
    expect(svg).toContain('class="m2-drill"');
    expect(svg).toContain('cursor:pointer');
    // non-clickable node has no drill marker on it
    expect(svg.split('data-drill=').length - 1).toBe(2);
  });
});
