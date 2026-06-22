/**
 * @mermaid2/core — the engine.
 *
 * Public surface is deliberately tiny: `render(text)` runs the full pipeline,
 * and everything else is exported so advanced users can drive stages directly
 * or register their own plugins / layout engines / themes.
 */
import { flowchartPlugin } from './diagrams/flowchart/index.js';
import { sequencePlugin } from './diagrams/sequence/index.js';
import { mindmapPlugin } from './diagrams/mindmap/index.js';
import { classPlugin } from './diagrams/class/index.js';
import { statePlugin } from './diagrams/state/index.js';
import { architecturePlugin } from './diagrams/architecture/index.js';
import type { DiagramIR, PositionedIR } from './ir/types.js';
import { LayeredLayout } from './layout/layered.js';
import type { LayoutEngine, LayoutOptions } from './layout/engine.js';
import type { DiagramPlugin } from './plugin/types.js';
import { PluginRegistry } from './plugin/registry.js';
import { renderSvg } from './render/svg.js';
import { defaultTheme, type Theme } from './render/theme.js';

export type * from './ir/types.js';
export type { DiagramPlugin } from './plugin/types.js';
export type { LayoutEngine, LayoutOptions } from './layout/engine.js';
export { PluginRegistry } from './plugin/registry.js';
export { LayeredLayout } from './layout/layered.js';
export { SequenceLayout } from './layout/sequence.js';
export { MindmapLayout } from './layout/mindmap.js';
export { ArchitectureLayout } from './layout/architecture.js';
export { ElkLayout } from './layout/elk.js';
export { renderSvg } from './render/svg.js';
export { defaultTheme, type Theme } from './render/theme.js';
export { flowchartPlugin } from './diagrams/flowchart/index.js';
export { sequencePlugin } from './diagrams/sequence/index.js';
export { mindmapPlugin } from './diagrams/mindmap/index.js';
export { classPlugin } from './diagrams/class/index.js';
export { statePlugin } from './diagrams/state/index.js';
export { architecturePlugin } from './diagrams/architecture/index.js';
export { serialize, serializeFlowchart } from './serialize.js';

const DEFAULT_PLUGINS: DiagramPlugin[] = [
  flowchartPlugin,
  sequencePlugin,
  mindmapPlugin,
  classPlugin,
  statePlugin,
  architecturePlugin,
];

export interface RenderOptions {
  layout?: LayoutEngine;
  layoutOptions?: LayoutOptions;
  theme?: Theme;
}

/** The default engine: flowchart + sequence plugins, layered layout as the fallback. */
export function createEngine(plugins = DEFAULT_PLUGINS, defaultLayout: LayoutEngine = new LayeredLayout()) {
  const registry = new PluginRegistry();
  plugins.forEach((p) => registry.register(p));

  async function toPositioned(text: string, opts: RenderOptions = {}): Promise<PositionedIR> {
    const plugin = registry.match(text);
    if (!plugin) throw new Error(`No diagram plugin matched. Registered: ${registry.list().join(', ') || '(none)'}`);
    const ir: DiagramIR = plugin.parse(text);
    // Layout resolution: explicit caller choice > plugin's preferred > engine default.
    const layout = opts.layout ?? plugin.preferredLayout ?? defaultLayout;
    return await layout.layout(ir, opts.layoutOptions);
  }

  return {
    registry,
    /** Full pipeline: text -> SVG string. */
    async render(text: string, opts: RenderOptions = {}): Promise<string> {
      const positioned = await toPositioned(text, opts);
      return renderSvg(positioned, opts.theme ?? defaultTheme);
    },
    /** Stop before rendering — useful for tests, alternative renderers, debugging. */
    toPositioned,
  };
}

/** Convenience singleton for the common case. */
const engine = createEngine();
export const render = engine.render;
export const toPositioned = engine.toPositioned;
