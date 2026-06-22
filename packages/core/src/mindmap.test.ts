import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';
import { mindmapPlugin } from './diagrams/mindmap/index.js';

const engine = createEngine();

const SAMPLE = `mindmap
  root((mindmap))
    Origins
      Long history
      ::icon(fa fa-book)
      Popularisation
    Research[On effectiveness]
    Tools{{Hexagon}}
    Cloudy)in the sky)
    Boom)Bang(:::urgent`;

describe('mindmap plugin', () => {
  it('builds a tree from indentation', () => {
    const ir = mindmapPlugin.parse(SAMPLE);
    const byLabel = (l: string) => ir.nodes.find((n) => n.label === l)!;
    // root -> Origins -> Long history
    const root = byLabel('mindmap');
    const origins = byLabel('Origins');
    const longHistory = byLabel('Long history');
    expect(ir.edges).toContainEqual({ from: root.id, to: origins.id });
    expect(ir.edges).toContainEqual({ from: origins.id, to: longHistory.id });
    // Research/Tools/Cloudy/Boom are siblings of Origins (children of root)
    expect(ir.edges).toContainEqual({ from: root.id, to: byLabel('On effectiveness').id });
  });

  it('parses every node shape from its delimiters', () => {
    const ir = mindmapPlugin.parse(SAMPLE);
    const shapeOf = (l: string) => ir.nodes.find((n) => n.label === l)!.shape;
    expect(shapeOf('mindmap')).toBe('circle'); // ((..))
    expect(shapeOf('Origins')).toBe('rect'); // default
    expect(shapeOf('On effectiveness')).toBe('rect'); // [..]
    expect(shapeOf('Hexagon')).toBe('hexagon'); // {{..}}
    expect(shapeOf('in the sky')).toBe('cloud'); // )..)
    expect(shapeOf('Bang')).toBe('bang'); // )..(
  });

  it('attaches ::icon to the previous node and :::class to its node', () => {
    const ir = mindmapPlugin.parse(SAMPLE);
    expect(ir.nodes.find((n) => n.label === 'Long history')!.data?.icon).toBe('fa fa-book');
    expect(ir.nodes.find((n) => n.label === 'Bang')!.data?.classes).toEqual(['urgent']);
  });

  it('renders headless SVG with the new shapes', async () => {
    const svg = await engine.render(SAMPLE);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<polygon'); // hexagon + bang
    expect(svg).toContain('mindmap');
  });

  it('strips markdown emphasis from labels', () => {
    const ir = mindmapPlugin.parse('mindmap\n  Root\n    **Bold** idea');
    expect(ir.nodes.find((n) => n.label === 'Bold idea')).toBeTruthy();
  });
});
