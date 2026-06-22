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
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const isRound = n.shape === 'round' || n.shape === 'stadium' || n.shape === 'circle';
  const shape = n.shape === 'diamond'
    ? diamond(n, t)
    : `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${isRound ? n.height / 2 : Math.max(12, t.cornerRadius)}" fill="url(#${isRound ? 'roundNode' : 'node'})" stroke="${t.nodeStroke}" stroke-opacity=".78" stroke-width="${t.strokeWidth}"/>`;
  const highlight = n.shape === 'diamond' ? '' : `<path d="M${n.x + 16},${n.y + 1.5} H${n.x + n.width - 16}" stroke="#fff" stroke-opacity=".72" stroke-linecap="round"/>`;
  return `<g filter="url(#nodeShadow)">${shape}${highlight}</g><text x="${cx}" y="${cy}" fill="${t.nodeText}" font-weight="600" letter-spacing="-.18" text-anchor="middle" dominant-baseline="central">${escapeXml(n.label)}</text>`;
}

function diamond(n: PositionedNode, t: Theme): string {
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  const pts = [[cx, n.y], [n.x + n.width, cy], [cx, n.y + n.height], [n.x, cy]].map((p) => p.join(',')).join(' ');
  return `<polygon points="${pts}" fill="url(#decisionNode)" stroke="${t.nodeStroke}" stroke-width="${t.strokeWidth + .35}"/>`;
}

function renderEdge(e: PositionedEdge, t: Theme): string {
  if (e.points.length < 2) return '';
  const d = smoothPath(e.points);
  const path = `<path d="${d}" fill="none" stroke="${t.edgeStroke}" stroke-opacity=".82" stroke-width="${Math.max(1.8, t.strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#arrow)"/>`;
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
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1,1 L9,5 L1,9" fill="none" stroke="${t.edgeStroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
  </defs>`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'\"]/g, (c) => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c === "'" ? '&apos;' : '&quot;');
}
