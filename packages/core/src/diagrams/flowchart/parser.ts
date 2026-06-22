import { createToken, CstParser, Lexer, type CstNode, type IToken } from 'chevrotain';
import type { DiagramIR, Direction, IREdge, IRNode, NodeShape } from '../../ir/types.js';

/**
 * Real grammar-based flowchart parser (Chevrotain): lexer + parser + CST visitor.
 * It replaces the hand-rolled regex parser and emits the EXACT same DiagramIR —
 * which is the whole point: because the IR is the contract, swapping the parser
 * touches only this file. The engine, layout, renderer, and tests don't change.
 *
 * (Langium would be the choice if/when we also want an in-editor language server;
 * for a pure runtime parser, Chevrotain is lighter and codegen-free.)
 */

/* ------------------------------- tokens ------------------------------- */

const Comment = createToken({ name: 'Comment', pattern: /%%[^\n]*/, group: Lexer.SKIPPED });
const Newline = createToken({ name: 'Newline', pattern: /\r?\n/ });
const WhiteSpace = createToken({ name: 'WhiteSpace', pattern: /[ \t]+/, group: Lexer.SKIPPED });
// Bracketed labels captured whole (no lexer modes needed for the slice).
const SquareLabel = createToken({ name: 'SquareLabel', pattern: /\[[^\]]*\]/ });
const RoundLabel = createToken({ name: 'RoundLabel', pattern: /\([^)]*\)/ });
const CurlyLabel = createToken({ name: 'CurlyLabel', pattern: /\{[^}]*\}/ });
const EdgeLabel = createToken({ name: 'EdgeLabel', pattern: /\|[^|]*\|/ });
const Arrow = createToken({ name: 'Arrow', pattern: /-{2,}>?/ });
const Ident = createToken({ name: 'Ident', pattern: /[A-Za-z0-9_]+/ });
const FlowchartKw = createToken({ name: 'FlowchartKw', pattern: /flowchart|graph/, longer_alt: Ident });

const ALL_TOKENS = [
  Comment,
  Newline,
  WhiteSpace,
  SquareLabel,
  RoundLabel,
  CurlyLabel,
  EdgeLabel,
  Arrow,
  FlowchartKw,
  Ident,
];

const lexer = new Lexer(ALL_TOKENS);

/* ------------------------------- parser ------------------------------- */

class FlowchartParser extends CstParser {
  constructor() {
    super(ALL_TOKENS);
    this.performSelfAnalysis();
  }

  diagram = this.RULE('diagram', () => {
    this.MANY(() => this.CONSUME(Newline));
    this.CONSUME(FlowchartKw);
    this.CONSUME(Ident, { LABEL: 'direction' });
    this.MANY2(() => {
      this.OR([
        { ALT: () => this.CONSUME2(Newline) },
        { ALT: () => this.SUBRULE(this.statement) },
      ]);
    });
  });

  statement = this.RULE('statement', () => {
    this.SUBRULE(this.nodeRef);
    this.MANY(() => this.SUBRULE(this.segment));
  });

  // An edge operator + optional label + the next node, grouped so a label stays
  // correlated with its arrow even in chains like `A -->|x| B --> C`.
  segment = this.RULE('segment', () => {
    this.CONSUME(Arrow);
    this.OPTION(() => this.CONSUME(EdgeLabel));
    this.SUBRULE(this.nodeRef);
  });

  nodeRef = this.RULE('nodeRef', () => {
    this.CONSUME(Ident);
    this.OPTION(() => {
      this.OR([
        { ALT: () => this.CONSUME(SquareLabel) },
        { ALT: () => this.CONSUME(RoundLabel) },
        { ALT: () => this.CONSUME(CurlyLabel) },
      ]);
    });
  });
}

const parser = new FlowchartParser();
const BaseVisitor = parser.getBaseCstVisitorConstructor();

/* ------------------------------- visitor ------------------------------ */

class FlowchartInterpreter extends BaseVisitor {
  private nodes = new Map<string, IRNode>();
  private edges: IREdge[] = [];

  constructor() {
    super();
    this.validateVisitor();
  }

  build(cst: CstNode): DiagramIR {
    this.nodes = new Map();
    this.edges = [];
    return this.visit(cst);
  }

  diagram(ctx: any): DiagramIR {
    const direction = normalizeDir((ctx.direction[0] as IToken).image);
    (ctx.statement ?? []).forEach((s: CstNode) => this.visit(s));
    return { type: 'flowchart', direction, nodes: [...this.nodes.values()], edges: this.edges };
  }

  statement(ctx: any): void {
    let prev: string = this.visit(ctx.nodeRef[0]);
    (ctx.segment ?? []).forEach((seg: CstNode) => {
      const { id, label, arrow } = this.visit(seg) as { id: string; label?: string; arrow: string };
      this.edges.push({ from: prev, to: id, label, arrow });
      prev = id;
    });
  }

  segment(ctx: any): { id: string; label?: string; arrow: string } {
    const label = ctx.EdgeLabel ? stripWrap(ctx.EdgeLabel[0].image) : undefined;
    // Pass the operator through so the renderer honors `-->` (arrow) vs `---` (plain link).
    const arrow = (ctx.Arrow?.[0] as IToken | undefined)?.image ?? '-->';
    return { id: this.visit(ctx.nodeRef[0]), label: label || undefined, arrow };
  }

  nodeRef(ctx: any): string {
    const id = (ctx.Ident[0] as IToken).image;
    let label = id;
    let shape: NodeShape = 'rect';
    if (ctx.SquareLabel) {
      label = stripWrap(ctx.SquareLabel[0].image);
    } else if (ctx.RoundLabel) {
      label = stripWrap(ctx.RoundLabel[0].image);
      shape = 'round';
    } else if (ctx.CurlyLabel) {
      label = stripWrap(ctx.CurlyLabel[0].image);
      shape = 'diamond';
    }
    label = label || id;

    const existing = this.nodes.get(id);
    if (!existing) {
      this.nodes.set(id, { id, label, shape });
    } else if (label !== id && existing.label === id) {
      existing.label = label;
      existing.shape = shape;
    }
    return id;
  }
}

const interpreter = new FlowchartInterpreter();

/* ------------------------------- entry -------------------------------- */

export function parseFlowchart(text: string): DiagramIR {
  const lexed = lexer.tokenize(text);
  if (lexed.errors.length > 0) {
    throw new Error(`flowchart: lex error — ${lexed.errors[0].message}`);
  }
  parser.input = lexed.tokens;
  const cst = parser.diagram();
  if (parser.errors.length > 0) {
    throw new Error(`flowchart: parse error — ${parser.errors[0].message}`);
  }
  return interpreter.build(cst);
}

/* ------------------------------ helpers ------------------------------- */

/** Strip the surrounding bracket/pipe pair and trim. */
function stripWrap(raw: string): string {
  return raw.slice(1, -1).trim();
}

function normalizeDir(raw: string): Direction {
  const d = raw.toUpperCase();
  if (d === 'TD') return 'TB';
  if (d === 'TB' || d === 'BT' || d === 'LR' || d === 'RL') return d;
  throw new Error(`flowchart: invalid direction "${raw}" (expected TB/TD/BT/LR/RL)`);
}
