import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';

const engine = createEngine();

describe('strict mermaid arrowheads', () => {
  it('architecture: -- has no heads, --> has an end head, <-- has a start head', async () => {
    const svg = await engine.render(`architecture-beta
  service a(server)[A]
  service b(server)[B]
  service c(server)[C]
  a:R -- L:b
  b:R --> L:c`);
    // exactly one end head (b-->c), zero start heads, one plain link (a--b)
    expect(count(svg, 'marker-end="url(#arrowEnd)"')).toBe(1);
    expect(count(svg, 'marker-start="url(#arrowStart)"')).toBe(0);
  });

  it('architecture <-- puts the head at the source', async () => {
    const svg = await engine.render(`architecture-beta
  service a(server)[A]
  service b(server)[B]
  a:R <-- L:b`);
    expect(count(svg, 'marker-start="url(#arrowStart)"')).toBe(1);
    expect(count(svg, 'marker-end="url(#arrowEnd)"')).toBe(0);
  });

  it('flowchart: --> keeps an arrow, --- is a plain link', async () => {
    const withArrow = await engine.render('flowchart LR\n A --> B');
    const plain = await engine.render('flowchart LR\n A --- B');
    expect(count(withArrow, 'marker-end="url(#arrowEnd)"')).toBe(1);
    expect(count(plain, 'marker-end=')).toBe(0);
  });
});

function count(s: string, sub: string): number {
  return s.split(sub).length - 1;
}
