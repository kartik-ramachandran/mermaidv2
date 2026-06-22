import { mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { createEngine, ElkLayout } from '@mermaid2/core';

const engine = createEngine();
const out = 'C:/tmp/m2';
mkdirSync(out, { recursive: true });

const flow = `flowchart TD
  A[Start] --> B{Logged in?}
  B -->|yes| C(Dashboard)
  B -->|no| D(Login)
  D --> C`;

const seq = `sequenceDiagram
  participant U as User
  participant A as API
  U->>A: GET /diagrams
  A-->>U: 200 OK
  U->>U: render`;

const items: [string, string][] = [
  ['flowchart-layered', await engine.render(flow)],
  ['flowchart-elk', await engine.render(flow, { layout: new ElkLayout() })],
  ['sequence', await engine.render(seq)],
];

for (const [name, svg] of items) {
  const m = /width="(\d+)" height="(\d+)"/.exec(svg)!;
  writeFileSync(`${out}/${name}.svg`, svg);
  const png = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: 2 },
    font: { loadSystemFonts: true },
  })
    .render()
    .asPng();
  writeFileSync(`${out}/${name}.png`, png);
  console.log(`${name} ${m[1]}x${m[2]} -> ${name}.png (${png.length} bytes)`);
}
