# Mermaid v2 — architecture skeleton

A greenfield-skeleton proof of the **staged, pluggable** Mermaid v2 architecture, with the
Vue + .NET tiers you asked about. One diagram type (flowchart) flows end-to-end through every
tier so the *seams* are proven before any real feature work.

## The pipeline (the whole idea)

```
text ──▶ [Plugin.parse] ──▶ DiagramIR ──▶ [LayoutEngine] ──▶ PositionedIR ──▶ [renderSvg] ──▶ SVG string
         (per diagram type)   (the         (swappable:                         (DOM-free →
                              contract)     layered today, ELK later)           headless)
```

Each stage is decoupled by the **IR** ([packages/core/src/ir/types.ts](packages/core/src/ir/types.ts)).
That single boundary is what delivers all four of your goals:

| Goal | Where it lives |
| --- | --- |
| Extensibility / plugins | `DiagramPlugin` + `PluginRegistry` — add a diagram type without touching layout/render |
| Layout & visual quality | `LayoutEngine` interface — swap the layered stub for ELK.js, nothing downstream changes |
| Performance / bundle | pnpm monorepo, per-diagram packages, tree-shakeable core |
| Headless / server render | `renderSvg` builds a **string**, never touches `document` — runs in Node and the .NET sidecar |

## Tiers (and where Vue / .NET fit)

```
Vue 3 playground ──▶ .NET API (auth/persistence/billing) ──▶ Node render-service ──▶ @mermaid2/core
packages/vue          dotnet/Mermaid2.Api                      services/render-service   packages/core
                                                               └─ the ONLY place the engine runs
```

- **TS core stays the engine** — that's the point of forking Mermaid (you keep grammars + diagram coverage).
- **Vue** is a thin `v-html` shell because the core emits an SVG string. No engine logic in Vue.
- **.NET** owns product concerns and calls the Node sidecar for SVG. It never embeds JS.

## Run it

Prereqs: Node 18+, pnpm, (optional) .NET 8 SDK.

```bash
pnpm install

# 1. Prove the engine in isolation (no servers needed):
pnpm --filter @mermaid2/core test

# 2. Playground, in-browser core (Vue only):
pnpm playground            # http://localhost:5173  (mode = "local")

# 3. Full path Vue -> .NET -> Node -> SVG:
pnpm render-service        # terminal A : http://localhost:5191
dotnet run --project dotnet/Mermaid2.Api   # terminal B : http://localhost:5080
#   then in the playground switch render mode to "service"
```

## Diagram types (plugins)

| Type | Header | Layout used | Parser |
| --- | --- | --- | --- |
| `flowchart` | `flowchart TD` / `graph LR` | `LayeredLayout` (or pass `ElkLayout`) | **Chevrotain** grammar |
| `sequence` | `sequenceDiagram` | `SequenceLayout` (plugin's `preferredLayout`) | line parser |

Layout is resolved per render as **caller opt → plugin `preferredLayout` → engine default**, so
sequence diagrams get a time-ordered layout automatically while a flowchart can be flipped to ELK
with a one-line `{ layout: new ElkLayout() }`.

## What's a deliberate stub (and the upgrade path)

| Component | Today | Real v2 |
| --- | --- | --- |
| Flowchart parser | **Chevrotain** lexer+parser+visitor in `diagrams/flowchart/parser.ts` | Langium grammar *if* an in-editor LSP is wanted — same IR, same one-file swap |
| Layout | `LayeredLayout` (zero-dep) **and** `ElkLayout` (ELK.js) | tune ELK options; add Canvas/WebGL renderer for huge graphs |
| Renderer | `renderSvg` string builder (+ generic `decorations`) | same approach + Canvas/WebGL target |
| Render service | Node built-in `http` | Fastify + validation + metrics |
| .NET API | proxy only | auth, persistence, versioning, sharing, billing |

### Why Chevrotain instead of Langium (for now)

Langium's value is **codegen + a language server** (in-editor diagnostics, completion). Until there's
an editor to host that, it's weight without payoff. Chevrotain is a codegen-free runtime parser that
proves the architectural point identically: the parser swap (regex → grammar) touched **only**
`diagrams/flowchart/`, because the IR is the contract. Langium remains a drop-in later — same boundary.

## Architecture proven by the current slice

- **Extensibility** — `sequence` added as a plugin without touching flowchart, layout, or the renderer.
- **Swappable layout** — `ElkLayout` and `SequenceLayout` both implement `LayoutEngine`; nothing downstream changed.
- **Parser independence** — flowchart's parser became a real grammar with zero changes outside its folder.
- **Generic renderer** — sequence lifelines ride on generic `decorations`, so the renderer stays diagram-agnostic.

## Product integrations

The Vue workspace now includes an **Integration Hub** backed by Mermaid's official community
catalogue. It fetches the upstream list at runtime, so newly listed integrations appear without an
app release. The hub is searchable, filterable by category, marks native Mermaid support, and links
directly to each provider or plugin.

Built-in interoperability:

- Import `.mmd`, `.mermaid`, `.md`, and `.txt` diagram source.
- Export SVG, 2× PNG, Markdown, or raw `.mmd` source.
- Copy a shareable URL containing the diagram source (no server account required).
- Native Mermaid Markdown works with GitHub, GitLab, Azure DevOps, Notion, Obsidian, and other
  catalogue platforms.
- AI assistance works with OpenAI-compatible APIs, OpenRouter, Ollama, LM Studio, and vLLM.
- Projects and the latest 30 versions persist locally in the browser.

Integration/API discovery:

| Endpoint | Purpose |
| --- | --- |
| `GET /capabilities` | Render-service diagram, layout, export, and AI capabilities |
| `POST /validate` | Validate source and return diagram/node/edge metadata |
| `POST /render` | Render source to SVG |
| `POST /ai/generate` | Generate validated Mermaid source with an OpenAI-compatible model |
| `GET /api/integrations` | Product integration metadata from the .NET API |
| `POST /api/diagrams/validate` | Validation proxy through the .NET product tier |
| `POST /api/ai/generate` | AI generation proxy through the .NET product tier |

## Diagram types

Five plugins ship by default, registered in `packages/core/src/index.ts`:

| Type | Header | Notes |
| --- | --- | --- |
| `flowchart` | `flowchart TD` / `graph LR` | Chevrotain grammar; Layered or ELK layout |
| `sequence` | `sequenceDiagram` | time-ordered `SequenceLayout`, lifeline decorations |
| `mindmap` | `mindmap` | indentation tree; all 7 shapes, `::icon()`, `:::class`, markdown |
| `class` | `classDiagram` | classes + members + typed relationships |
| `state` | `stateDiagram-v2` | states + transitions, `[*]` pseudo-states |
| `architecture` | `architecture-beta` | groups + iconed services + port-routed (L/R/T/B) edges |

## Deployment & tooling

Four ways to run the engine, all over the same DOM-free core:

| Surface | How | Where |
| --- | --- | --- |
| **CLI** | `mermaid2 render diagram.mmd -o out.svg` (or `.png`, `--layout elk`, `-` for stdin) | `packages/cli` (esbuild-bundled bin) |
| **CDN embed** | one `<script src="mermaid2.min.js">` auto-renders every `.mermaid` block | `packages/embed` (IIFE; see `demo.html`) |
| **Render service** | `POST /render`, `/validate`, `/ai/generate`, `GET /capabilities` | `services/render-service` |
| **Docker** | `docker compose up --build` → API on :5080, render-service on :5191 | `docker-compose.yml` + per-service `Dockerfile`s |
| **npm / Vue** | `import { render } from '@mermaid2/core'` or `<MermaidDiagram>` | `packages/core`, `packages/vue` |

### AI assist (provider-agnostic)

`POST /ai/generate` talks the OpenAI-compatible Chat Completions API — works with OpenAI,
OpenRouter, LM Studio, vLLM, and local **Ollama** — configured by `AI_BASE_URL` / `AI_MODEL` /
`AI_API_KEY`, or `AI_MOCK=1` for an offline stub. The model only *proposes* Mermaid text; the engine
validates and renders it, so the IR stays the source of truth.

### Draw → code

The visual canvas serializes to Mermaid via `serialize(ir)` in `packages/core` — the deterministic
inverse of the parser. No AI is involved in drawing-to-code; that round-trips through the same IR.
