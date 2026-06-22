import { createEngine, type RenderOptions } from '@mermaid2/core';

/**
 * Browser drop-in. Bundled to an IIFE (dist/mermaid2.min.js), it exposes a global
 * `Mermaid2` and, on load, renders every `.mermaid` block in place — the classic
 * "<script src=...></script> + <pre class=mermaid>" integration, powered by the
 * same DOM-free engine (it only builds SVG strings; here we drop them into the DOM).
 *
 *   <script src="mermaid2.min.js"></script>
 *   <pre class="mermaid">flowchart TD\n A --> B</pre>
 *   <script>Mermaid2.run()</script>   // optional: re-run after dynamic inserts
 */
const engine = createEngine();

export interface RunOptions extends RenderOptions {
  selector?: string;
}

async function run(options: RunOptions = {}): Promise<void> {
  const { selector = '.mermaid', ...renderOptions } = options;
  const blocks = Array.from(document.querySelectorAll<HTMLElement>(selector));
  await Promise.all(
    blocks.map(async (el) => {
      if (el.dataset.processed === 'true') return;
      const source = (el.textContent ?? '').trim();
      if (!source) return;
      try {
        el.innerHTML = await engine.render(source, renderOptions);
        el.dataset.processed = 'true';
      } catch (err) {
        el.innerHTML = `<pre style="color:#b91c1c;font:12px/1.4 monospace;white-space:pre-wrap">${
          (err as Error).message
        }</pre>`;
      }
    }),
  );
}

const Mermaid2 = {
  run,
  render: (text: string, options?: RenderOptions) => engine.render(text, options),
  diagrams: () => engine.registry.list(),
};

// Expose the global and auto-render on load.
(globalThis as unknown as { Mermaid2: typeof Mermaid2 }).Mermaid2 = Mermaid2;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => run());
  else void run();
}

export default Mermaid2;
