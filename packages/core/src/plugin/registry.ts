import type { DiagramPlugin } from './types.js';

/**
 * Minimal plugin registry. Plugins are registered once at startup and matched
 * against incoming text by their `detect()` method.
 */
export class PluginRegistry {
  private plugins = new Map<string, DiagramPlugin>();

  register(plugin: DiagramPlugin): this {
    this.plugins.set(plugin.type, plugin);
    return this;
  }

  /** First plugin whose detect() accepts the text wins. */
  match(text: string): DiagramPlugin | undefined {
    for (const plugin of this.plugins.values()) {
      if (plugin.detect(text)) return plugin;
    }
    return undefined;
  }

  get(type: string): DiagramPlugin | undefined {
    return this.plugins.get(type);
  }

  list(): string[] {
    return [...this.plugins.keys()];
  }
}
