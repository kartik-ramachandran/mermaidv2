import type { Decoration, Point, PositionedEdge, PositionedIR, PositionedNode } from '../ir/types.js';
import { defaultTheme, type Theme } from './theme.js';

/** A polished, headless SVG renderer shared by browser, Node, and .NET paths. */
export function renderSvg(ir: PositionedIR, theme: Theme = defaultTheme): string {
  const pad = 28;
  const w = Math.ceil(ir.width + pad * 2);
  const h = Math.ceil(ir.height + pad * 2);
  const body = [
    `<rect width="${w}" height="${h}" rx="18" fill="url(#surface)"/>`,
    `<circle cx="${w - 28}" cy="28" r="44" fill="${theme.nodeStroke}" opacity=".035"/>`,
    `<g transform="translate(${pad},${pad})">`,
    ...(ir.decorations ?? []).map((d) => renderDecoration(d, theme)),
    ...ir.edges.map((e) => renderEdge(e, theme)),
    ...ir.nodes.map((n) => renderNode(n, theme)),
    `</g>`,
  ].join('\n  ');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${theme.fontFamily}" font-size="${theme.fontSize}">`,
    `  ${definitions(theme)}`,
    `  ${body}`,
    `</svg>`,
  ].join('\n');
}

function renderNode(n: PositionedNode, t: Theme): string {
  // Architecture diagram: groups are containers, services are icon tiles.
  if (n.shape === 'group') return archGroup(n, t);
  if (n.shape === 'service') return archService(n, t);

  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const isRound = n.shape === 'round' || n.shape === 'stadium' || n.shape === 'circle';
  let shape: string;
  let plainTop = false; // rect-likes get a subtle top highlight
  switch (n.shape) {
    case 'diamond': shape = diamond(n, t); break;
    case 'hexagon': shape = hexagon(n, t); break;
    case 'cloud': shape = cloud(n, t); break;
    case 'bang': shape = bang(n, t); break;
    default:
      shape = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${isRound ? n.height / 2 : Math.max(12, t.cornerRadius)}" fill="url(#${isRound ? 'roundNode' : 'node'})" stroke="${t.nodeStroke}" stroke-opacity=".78" stroke-width="${t.strokeWidth}"/>`;
      plainTop = true;
  }
  const highlight = plainTop ? `<path d="M${n.x + 16},${n.y + 1.5} H${n.x + n.width - 16}" stroke="#fff" stroke-opacity=".72" stroke-linecap="round"/>` : '';
  const icon = n.data?.icon ? `<text x="${n.x + 11}" y="${cy}" font-size="${Math.max(11, t.fontSize - 1)}" dominant-baseline="central">${escapeXml(String(n.data.icon))}</text>` : '';
  const body = `<g filter="url(#nodeShadow)">${shape}${highlight}</g>${icon}<text x="${cx}" y="${cy}" fill="${t.nodeText}" font-weight="600" letter-spacing="-.18" text-anchor="middle" dominant-baseline="central">${escapeXml(n.label)}</text>`;

  // Drill-down / link node: mark it clickable and add a small badge in the corner.
  const drill = (n.data?.drilldown ?? n.data?.link) as string | undefined;
  if (!drill) return body;
  const bx = n.x + n.width - 9;
  const by = n.y + 9;
  const badge = `<g transform="translate(${bx},${by})" pointer-events="none"><circle r="7.5" fill="${t.nodeStroke}"/><path d="M-2.6,-2.6 L2.4,2.4 M2.6,-1 V2.6 H-1" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return `<g class="m2-drill" data-drill="${escapeXml(drill)}" style="cursor:pointer">${body}${badge}</g>`;
}

/** Architecture group: a dashed rounded container with an icon + title in the header. */
function archGroup(n: PositionedNode, t: Theme): string {
  const icon = n.data?.icon ? `${escapeXml(String(n.data.icon))} ` : '';
  return (
    `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="14" ` +
    `fill="${t.nodeStroke}" fill-opacity=".04" stroke="${t.nodeStroke}" stroke-opacity=".5" ` +
    `stroke-width="${t.strokeWidth}" stroke-dasharray="5 5"/>` +
    `<text x="${n.x + 14}" y="${n.y + 16}" fill="${t.nodeText}" font-size="${Math.max(11, t.fontSize - 1)}" font-weight="700" opacity=".75">${icon}${escapeXml(n.label)}</text>`
  );
}

/** Architecture service: a tile with a big icon glyph above the label. */
function archService(n: PositionedNode, t: Theme): string {
  const cx = n.x + n.width / 2;
  const iconSize = Math.min(26, n.height * 0.42);
  const icon = n.data?.icon
    ? `<text x="${cx}" y="${n.y + n.height * 0.4}" font-size="${iconSize}" text-anchor="middle" dominant-baseline="central">${escapeXml(String(n.data.icon))}</text>`
    : '';
  const box = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${Math.max(12, t.cornerRadius)}" fill="url(#node)" stroke="${t.nodeStroke}" stroke-opacity=".78" stroke-width="${t.strokeWidth}"/>`;
  const label = `<text x="${cx}" y="${n.y + n.height - 13}" fill="${t.nodeText}" font-size="${Math.max(10, t.fontSize - 2)}" font-weight="600" text-anchor="middle" dominant-baseline="central">${escapeXml(n.label)}</text>`;
  return `<g filter="url(#nodeShadow)">${box}</g>${icon}${label}`;
}

function diamond(n: PositionedNode, t: Theme): string {
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const pts = [[cx, n.y], [n.x + n.width, cy], [cx, n.y + n.height], [n.x, cy]].map((p) => p.join(',')).join(' ');
  return `<polygon points="${pts}" fill="url(#decisionNode)" stroke="${t.nodeStroke}" stroke-width="${t.strokeWidth + .35}"/>`;
}

function hexagon(n: PositionedNode, t: Theme): string {
  const cy = n.y + n.height / 2;
  const inset = Math.min(n.height * 0.5, n.width * 0.16);
  const pts = [
    [n.x + inset, n.y], [n.x + n.width - inset, n.y], [n.x + n.width, cy],
    [n.x + n.width - inset, n.y + n.height], [n.x + inset, n.y + n.height], [n.x, cy],
  ].map((p) => p.join(',')).join(' ');
  return `<polygon points="${pts}" fill="url(#node)" stroke="${t.nodeStroke}" stroke-opacity=".78" stroke-width="${t.strokeWidth}"/>`;
}

function cloud(n: PositionedNode, t: Theme): string {
  const { x, y, width: w, height: h } = n;
  const d = [
    `M${x + w * 0.25},${y + h}`,
    `C${x},${y + h} ${x},${y + h * 0.5} ${x + w * 0.18},${y + h * 0.46}`,
    `C${x + w * 0.1},${y} ${x + w * 0.4},${y - h * 0.05} ${x + w * 0.46},${y + h * 0.2}`,
    `C${x + w * 0.52},${y - h * 0.05} ${x + w * 0.78},${y} ${x + w * 0.74},${y + h * 0.26}`,
    `C${x + w},${y + h * 0.16} ${x + w},${y + h * 0.62} ${x + w * 0.82},${y + h * 0.5}`,
    `C${x + w},${y + h} ${x + w * 0.75},${y + h} ${x + w * 0.7},${y + h}`,
    'Z',
  ].join(' ');
  return `<path d="${d}" fill="url(#roundNode)" stroke="${t.nodeStroke}" stroke-opacity=".7" stroke-width="${t.strokeWidth}"/>`;
}

function bang(n: PositionedNode, t: Theme): string {
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const rx = n.width / 2;
  const ry = n.height / 2;
  const spikes = 14;
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (Math.PI / spikes) * i - Math.PI / 2;
    const f = i % 2 === 0 ? 1 : 0.82;
    pts.push(`${(cx + Math.cos(ang) * rx * f).toFixed(1)},${(cy + Math.sin(ang) * ry * f).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="url(#decisionNode)" stroke="${t.nodeStroke}" stroke-width="${t.strokeWidth}"/>`;
}

function renderEdge(e: PositionedEdge, t: Theme): string {
  if (e.points.length < 2) return '';
  const d = smoothPath(e.points);
  const { start, end } = arrowEnds(e.arrow);
  const markers = `${start ? ` marker-start="url(#arrowStart)"` : ''}${end ? ` marker-end="url(#arrowEnd)"` : ''}`;
  const dash = isDashedLink(e.arrow) ? ` stroke-dasharray="6 5"` : '';
  const path = `<path d="${d}" fill="none" stroke="${t.edgeStroke}" stroke-opacity=".82" stroke-width="${Math.max(1.8, t.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${dash}${markers}/>`;
  if (!e.label) return path;
  const mid = pathMidpoint(e.points);
  const labelWidth = Math.max(34, e.label.length * t.fontSize * .57 + 16);
  return `${path}<g filter="url(#labelShadow)"><rect x="${mid.x - labelWidth / 2}" y="${mid.y - 11}" width="${labelWidth}" height="22" rx="11" fill="${t.background}" stroke="${t.nodeStroke}" stroke-opacity=".2"/></g><text x="${mid.x}" y="${mid.y}" fill="${t.edgeText}" font-size="${Math.max(10, t.fontSize - 2)}" font-weight="600" text-anchor="middle" dominant-baseline="central">${escapeXml(e.label)}</text>`;
}

function smoothPath(points: Point[]): string {
  if (points.length === 2) {
    const [a, b] = points;
    const mostlyHorizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    return mostlyHorizontal
      ? `M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`
      : `M${a.x},${a.y} C${a.x},${(a.y + b.y) / 2} ${b.x},${(a.y + b.y) / 2} ${b.x},${b.y}`;
  }
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], next = points[i + 1];
    d += ` Q${p.x},${p.y} ${(p.x + next.x) / 2},${(p.y + next.y) / 2}`;
  }
  const last = points[points.length - 1];
  return `${d} T${last.x},${last.y}`;
}

function pathMidpoint(points: Point[]): Point {
  if (points.length === 2) return { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
  const i = Math.floor((points.length - 1) / 2);
  return { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
}

function renderDecoration(d: Decoration, t: Theme): string {
  if (d.kind === 'line') {
    const dash = d.dashed ? ` stroke-dasharray="3 6"` : '';
    return `<line x1="${d.x1}" y1="${d.y1}" x2="${d.x2}" y2="${d.y2}" stroke="${t.edgeStroke}" stroke-opacity=".48" stroke-width="${t.strokeWidth}"${dash}/>`;
  }
  return `<rect x="${d.x}" y="${d.y}" width="${d.width}" height="${d.height}" rx="6" fill="url(#node)" stroke="${t.nodeStroke}" stroke-opacity=".55" stroke-width="${t.strokeWidth}"/>`;
}

function definitions(t: Theme): string {
  return `<defs>
    <linearGradient id="surface" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.background}"/><stop offset="1" stop-color="${t.nodeFill}" stop-opacity=".34"/></linearGradient>
    <linearGradient id="node" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${t.background}"/><stop offset="1" stop-color="${t.nodeFill}"/></linearGradient>
    <linearGradient id="roundNode" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.nodeFill}"/><stop offset="1" stop-color="${t.background}"/></linearGradient>
    <linearGradient id="decisionNode" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.background}"/><stop offset=".55" stop-color="${t.nodeFill}"/><stop offset="1" stop-color="${t.nodeStroke}" stop-opacity=".16"/></linearGradient>
    <filter id="nodeShadow" x="-30%" y="-40%" width="160%" height="190%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="${t.nodeStroke}" flood-opacity=".14"/></filter>
    <filter id="labelShadow" x="-30%" y="-80%" width="160%" height="260%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="${t.edgeStroke}" flood-opacity=".12"/></filter>
    <marker id="arrowEnd" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1,1 L9,5 L1,9" fill="none" stroke="${t.edgeStroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
    <marker id="arrowStart" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M9,1 L1,5 L9,9" fill="none" stroke="${t.edgeStroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
  </defs>`;
}

/**
 * Mermaid-strict arrowheads from the edge operator stored in `edge.arrow`:
 *   '--'        -> no heads        '-->'  -> head at target
 *   '<--'       -> head at source  '<-->' -> heads at both ends
 * Legacy keyword 'arrow'/'dashed' (flowchart/sequence/state) means a target head.
 */
function arrowEnds(arrow?: string): { start: boolean; end: boolean } {
  if (!arrow || arrow === 'none') return { start: false, end: false };
  if (arrow === 'arrow' || arrow === 'dashed') return { start: false, end: true };
  return { start: arrow.startsWith('<'), end: arrow.endsWith('>') };
}

/** Dotted/dashed link: sequence replies ('dashed') and class `..>` / `..|>` operators. */
function isDashedLink(arrow?: string): boolean {
  return arrow === 'dashed' || (arrow?.includes('..') ?? false);
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'\"]/g, (c) => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c === "'" ? '&apos;' : '&quot;');
}
