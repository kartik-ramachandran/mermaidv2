import type { DiagramIR, IRNode, PositionedEdge, PositionedIR, PositionedNode, Point } from '../ir/types.js';
import type { LayoutEngine, LayoutOptions } from './engine.js';

const SERVICE_W_MIN = 92;
const SERVICE_H = 74;
const JUNCTION = 16;
const GAP = 26;
const PAD = 18;
const HEADER = 30; // group title bar height
const EXT = 16; // how far edges extend out of a port before turning

type Side = 'T' | 'B' | 'L' | 'R';
type Size = { w: number; h: number };
type Placement = { id: string; dx: number; dy: number };

/**
 * Architecture-beta layout. Recursively lays out groups: each group arranges its
 * children (services, junctions, nested groups) in a flow grid, then grows to fit
 * them plus a title header. Edges connect explicit L/R/T/B ports with orthogonal
 * elbows. Containers are emitted before their contents so they render behind.
 */
export class ArchitectureLayout implements LayoutEngine {
  name = 'architecture';

  layout(ir: DiagramIR, _opts: LayoutOptions = {}): PositionedIR {
    const childrenOf = new Map<string | null, IRNode[]>();
    const parentOf = new Map<string, string | null>();
    for (const n of ir.nodes) {
      const p = (n.data?.parent as string | undefined) ?? null;
      parentOf.set(n.id, p);
      if (!childrenOf.has(p)) childrenOf.set(p, []);
      childrenOf.get(p)!.push(n);
    }

    const size = new Map<string, Size>();
    const plan = new Map<string, Placement[]>();
    const labelW = (n: IRNode) => Math.max(SERVICE_W_MIN, n.label.length * 7 + 22);

    const flow = (items: { n: IRNode; s: Size }[]) => {
      const cols = Math.max(1, Math.ceil(Math.sqrt(items.length)));
      const placements: Placement[] = [];
      let y = 0;
      let contentW = 0;
      for (let i = 0; i < items.length; i += cols) {
        const row = items.slice(i, i + cols);
        const rowH = Math.max(...row.map((r) => r.s.h));
        let x = 0;
        for (const r of row) {
          placements.push({ id: r.n.id, dx: x, dy: y + (rowH - r.s.h) / 2 });
          x += r.s.w + GAP;
        }
        contentW = Math.max(contentW, x - GAP);
        y += rowH + GAP;
      }
      return { contentW, contentH: Math.max(0, y - GAP), placements };
    };

    const measure = (n: IRNode): Size => {
      if (size.has(n.id)) return size.get(n.id)!;
      if (n.shape !== 'group') {
        const s = n.data?.kind === 'junction' ? { w: JUNCTION, h: JUNCTION } : { w: labelW(n), h: SERVICE_H };
        size.set(n.id, s);
        return s;
      }
      const kids = childrenOf.get(n.id) ?? [];
      const { contentW, contentH, placements } = flow(kids.map((k) => ({ n: k, s: measure(k) })));
      const s = { w: Math.max(contentW, n.label.length * 7) + PAD * 2, h: contentH + HEADER + PAD };
      size.set(n.id, s);
      plan.set(n.id, placements);
      return s;
    };

    const pos = new Map<string, PositionedNode>();
    const byId = new Map(ir.nodes.map((n) => [n.id, n]));
    const place = (n: IRNode, x: number, y: number) => {
      const s = size.get(n.id)!;
      pos.set(n.id, { ...n, x, y, width: s.w, height: s.h });
      if (n.shape === 'group') {
        for (const pl of plan.get(n.id) ?? []) place(byId.get(pl.id)!, x + PAD + pl.dx, y + HEADER + pl.dy);
      }
    };

    const tops = childrenOf.get(null) ?? [];
    const top = flow(tops.map((n) => ({ n, s: measure(n) })));
    for (const pl of top.placements) place(byId.get(pl.id)!, PAD + pl.dx, PAD + pl.dy);

    // Render order: groups (outer first) behind services/junctions.
    const depthOf = (id: string): number => {
      let d = 0;
      let p = parentOf.get(id) ?? null;
      while (p) { d++; p = parentOf.get(p) ?? null; }
      return d;
    };
    const nodes = [...pos.values()].sort((a, b) => {
      const rank = (n: PositionedNode) => (n.shape === 'group' ? 0 : 1);
      return rank(a) - rank(b) || depthOf(a.id) - depthOf(b.id);
    });

    const edges: PositionedEdge[] = ir.edges.map((e) => {
      const from = pos.get(e.from);
      const to = pos.get(e.to);
      if (!from || !to) return { ...e, points: [] };
      const sf = ((e.data?.fromSide as Side) ?? 'R');
      const st = ((e.data?.toSide as Side) ?? 'L');
      return { ...e, points: route(port(from, sf), sf, port(to, st), st) };
    });

    const w = Math.max(0, ...nodes.map((n) => n.x + n.width)) + PAD;
    const h = Math.max(0, ...nodes.map((n) => n.y + n.height)) + PAD;
    return { type: ir.type, width: w, height: h, nodes, edges };
  }
}

function port(n: PositionedNode, side: Side): Point {
  const cx = n.x + n.width / 2;
  const cy = n.y + n.height / 2;
  if (side === 'L') return { x: n.x, y: cy };
  if (side === 'R') return { x: n.x + n.width, y: cy };
  if (side === 'T') return { x: cx, y: n.y };
  return { x: cx, y: n.y + n.height };
}

function extend(p: Point, side: Side, by: number): Point {
  if (side === 'L') return { x: p.x - by, y: p.y };
  if (side === 'R') return { x: p.x + by, y: p.y };
  if (side === 'T') return { x: p.x, y: p.y - by };
  return { x: p.x, y: p.y + by };
}

/** Orthogonal elbow between two ports. */
function route(p1: Point, s1: Side, p2: Point, s2: Side): Point[] {
  const o1 = extend(p1, s1, EXT);
  const o2 = extend(p2, s2, EXT);
  const h1 = s1 === 'L' || s1 === 'R';
  const h2 = s2 === 'L' || s2 === 'R';
  if (h1 && h2) {
    const midX = (o1.x + o2.x) / 2;
    return [p1, o1, { x: midX, y: o1.y }, { x: midX, y: o2.y }, o2, p2];
  }
  if (!h1 && !h2) {
    const midY = (o1.y + o2.y) / 2;
    return [p1, o1, { x: o1.x, y: midY }, { x: o2.x, y: midY }, o2, p2];
  }
  const corner = h1 ? { x: o2.x, y: o1.y } : { x: o1.x, y: o2.y };
  return [p1, o1, corner, o2, p2];
}
