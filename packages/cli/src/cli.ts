import { readFileSync, writeFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { createEngine, ElkLayout, LayeredLayout, type LayoutEngine } from '@mermaid2/core';

/**
 * mermaid2 — headless renderer. Turns a .mmd file into .svg or .png using
 * @mermaid2/core (no browser). PNG goes through resvg, the same DOM-free path
 * the render-service and snapshot tooling use.
 *
 *   mermaid2 render diagram.mmd -o diagram.svg
 *   mermaid2 render diagram.mmd -o diagram.png --layout elk --scale 2
 *   cat diagram.mmd | mermaid2 render -            # read stdin, write SVG to stdout
 */
const HELP = `mermaid2 — render Mermaid v2 diagrams headlessly

Usage:
  mermaid2 render <input.mmd|-> [options]

Options:
  -o, --out <file>     Output file (.svg or .png). Defaults to <input>.svg, or stdout for '-'.
  -l, --layout <name>  auto | layered | elk   (default: auto)
  -s, --scale <n>      PNG pixel scale factor  (default: 2)
  -h, --help           Show this help
`;

const engine = createEngine();

function layoutFor(name: string | undefined): LayoutEngine | undefined {
  if (name === 'elk') return new ElkLayout();
  if (name === 'layered') return new LayeredLayout();
  return undefined; // auto
}

function parseArgs(argv: string[]) {
  const opts: { input?: string; out?: string; layout?: string; scale: number; help: boolean } = { scale: 2, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '-o' || a === '--out') opts.out = argv[++i];
    else if (a === '-l' || a === '--layout') opts.layout = argv[++i];
    else if (a === '-s' || a === '--scale') opts.scale = Number(argv[++i]) || 2;
    else if (!opts.input) opts.input = a;
  }
  return opts;
}

async function main() {
  const argv = process.argv.slice(2);
  const command = argv[0];
  if (!command || command === '-h' || command === '--help' || command === 'help') {
    process.stdout.write(HELP);
    return;
  }
  if (command !== 'render') {
    process.stderr.write(`Unknown command "${command}".\n\n${HELP}`);
    process.exitCode = 1;
    return;
  }

  const opts = parseArgs(argv.slice(1));
  if (opts.help || !opts.input) {
    process.stdout.write(HELP);
    if (!opts.input) process.exitCode = 1;
    return;
  }

  const source = opts.input === '-' ? readFileSync(0, 'utf8') : readFileSync(opts.input, 'utf8');
  const svg = await engine.render(source, { layout: layoutFor(opts.layout) });

  // Resolve output target.
  const out = opts.out ?? (opts.input === '-' ? '-' : `${basename(opts.input, extname(opts.input))}.svg`);
  if (out === '-') {
    process.stdout.write(svg);
    return;
  }

  if (extname(out).toLowerCase() === '.png') {
    const png = new Resvg(svg, { fitTo: { mode: 'zoom', value: opts.scale }, font: { loadSystemFonts: true } })
      .render()
      .asPng();
    writeFileSync(out, png);
  } else {
    writeFileSync(out, svg);
  }
  process.stderr.write(`Rendered ${opts.input} -> ${out}\n`);
}

main().catch((err) => {
  process.stderr.write(`error: ${(err as Error).message}\n`);
  process.exitCode = 1;
});
