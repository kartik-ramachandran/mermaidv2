/**
 * Theming in v2 is a typed token object, NOT CSS strings. This makes themes
 * composable, validatable, and consistent across renderers (SVG/Canvas/DOM).
 */
export interface Theme {
  background: string;
  nodeFill: string;
  nodeStroke: string;
  nodeText: string;
  edgeStroke: string;
  edgeText: string;
  fontFamily: string;
  fontSize: number;
  strokeWidth: number;
  cornerRadius: number;
}

export const defaultTheme: Theme = {
  background: '#ffffff',
  nodeFill: '#eef2ff',
  nodeStroke: '#6366f1',
  nodeText: '#1e1b4b',
  edgeStroke: '#64748b',
  edgeText: '#334155',
  fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  fontSize: 14,
  strokeWidth: 1.5,
  cornerRadius: 6,
};
