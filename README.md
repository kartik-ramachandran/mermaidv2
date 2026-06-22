# Mermaid v2

A staged, **pluggable** diagram engine — a from-scratch take on Mermaid with a clean
intermediate representation (IR) at its core, a Vue 3 visual workspace, AI assist, and
multiple deployment surfaces (library, CLI, CDN embed, HTTP service, Docker).

![Mermaid v2 — visual diagram workspace](docs/screenshot.png)

## The pipeline (the whole idea)

```
text ──▶ [Plugin.parse] ──▶ DiagramIR ──▶ [LayoutEngine] ──▶ PositionedIR ──▶ [renderSvg] ──▶ SVG string
         (per diagram type)   (the          (swappable:                        (DOM-free →
                              contract)      Layered / ELK / per-diagram)        headless)
```

Every stage is decoupled by the **IR** ([packages/core/src/ir/types.ts](packages/core/src/ir/types.ts)).
That single boundary is what makes the system extensible and headless:

| Goal | Where it lives |
| --- | --- |
| Extensibility / plugins | `DiagramPlugin` + `PluginRegistry` — add a diagram type without touching layout/render |
| Swappable layout | `LayoutEngine` interface — `LayeredLayout`, `ElkLayout`, `SequenceLayout`, `MindmapLayout`, `ArchitectureLayout` |
| Performance / bundle | pnpm monorepo, tree-shakeable core |
| Headless / server render | `renderSvg` builds a **string**, never touches `document` — runs in Node, the CLI, and the render service |

Layout is resolved per render as **caller option → plugin `preferredLayout` → engine default**, so a
sequence diagram gets a time-ordered layout automatically while a flowchart can be flipped to ELK with
`render(text, { layout: new ElkLayout() })`.

## Diagram types

Six plugins ship by default, registered in [packages/core/src/index.ts](packages/core/src/index.ts):

| Type | Header | Notes |
| --- | --- | --- |
| `flowchart` | `flowchart TD` / `graph LR` | Chevrotain grammar; Layered or ELK layout; strict `-->` / `---` arrows |
| `sequence` | `sequenceDiagram` | time-ordered `SequenceLayout`, dashed reply lines, lifeline decorations |
| `mindmap` | `mindmap` | indentation tree; all 7 shapes, `::icon()`, `:::class`, markdown |
| `class` | `classDiagram` | classes + members + typed relationships |
| `state` | `stateDiagram-v2` | states + transitions, `[*]` pseudo-states |
| `architecture` | `architecture-beta` | groups + iconed services + port-routed (L/R/T/B) edges |

Arrowheads follow mermaid strictly: `--` none, `-->` end, `<--` start, `<-->` both; dotted operators
(`..>`, sequence replies) render dashed.

## Tiers (and where Vue / .NET fit)

```
Vue 3 workspace ──▶ .NET API (product tier) ──▶ Node render-service ──▶ @mermaid2/core
packages/vue        dotnet/Mermaid2.Api          services/render-service   packages/core
                                                  └─ the ONLY place the engine runs
```

- **TS core is the engine** — DOM-free, emits an SVG string.
- **Vue** is a thin shell: the playground, the `<MermaidDiagram>` component, and the visual canvas.
- **.NET** owns product concerns (auth/persistence/billing as you build them) and proxies to the
  render service; it never embeds JS.

## Run it

Prereqs: Node 18+, pnpm, (optional) .NET 8 SDK, (optional) Docker.

```bash
pnpm install

# 1. Prove the engine in isolation (no servers needed):
pnpm --filter @mermaid2/core test

# 2. Visual workspace, in-browser core:
pnpm playground            # http://localhost:5175  (render mode = "local")

# 3. Full path Vue -> .NET -> Node -> SVG:
pnpm render-service        # terminal A : http://localhost:5191
dotnet run --project dotnet/Mermaid2.Api   # terminal B : http://localhost:5080
#   then switch render mode to "service" in the Config tab
```

## The Vue workspace

[packages/vue](packages/vue) is a full editor, not just a preview:

- **Code editor ⟷ visual canvas.** Drag shapes, draw port-to-port connections, rename nodes inline, and
  **resize boxes** — the Mermaid code is generated deterministically via `serialize(ir)` (the inverse of
  the parser, no AI).
- **Drill-down.** Add `click <id> "<key>"` and clicking a node's badge expands into a detail diagram (as
  editable components), with breadcrumb navigation back up.
- **Config tab** — swap layout (Auto / ELK / Layered), theme, hand-drawn look, render mode, and the
  **AI provider** (see below).
- **Assist tab** — describe a diagram in English; output is validated by the engine before it lands.
- **Templates / My diagrams / Integration Hub** — starter gallery, local saves, and the live community
  integrations catalogue.
- **Export / import** — SVG, 2× PNG, `.mmd` (as authored *or* converted to standard Mermaid), Markdown,
  a shareable URL; import `.mmd` / `.mermaid` / `.md` / `.txt`.

### Draw → code

The canvas graph maps to `DiagramIR`, and `serialize(ir)` turns it back into Mermaid text. It's a pure,
deterministic round-trip through the same IR — **no AI is used for drawing-to-code**.

## AI assist (provider-agnostic — bring your own model)

`POST /ai/generate` talks the OpenAI-compatible Chat Completions API, so it works with **OpenAI,
OpenRouter, LM Studio, vLLM, and local Ollama** — nothing is hard-coded to one vendor. The model only
*proposes* Mermaid text; the engine validates and renders it, so the IR stays the source of truth.

Two ways to configure it:

- **Per user (Config tab → AI provider).** Pick a preset or a custom OpenAI-compatible endpoint; sent
  with each request. The API key is kept in memory only (never persisted).
- **Self-hosted (backend env).** Leave the key blank / pick "Backend default" and the render-service
  uses its own `AI_BASE_URL` / `AI_MODEL` / `AI_API_KEY` — so the browser never holds the secret.
  Per-request fields override the env per field; omitted fields fall back to the backend.

`AI_MOCK=1` runs a deterministic offline stub so the full chat → validate → render flow is demoable
with no provider.

## Deployment & tooling

Five ways to run the engine, all over the same DOM-free core:

| Surface | How | Where |
| --- | --- | --- |
| **npm / Vue** | `import { render } from '@mermaid2/core'` or `<MermaidDiagram>` | `packages/core`, `packages/vue` |
| **CLI** | `mermaid2 render diagram.mmd -o out.svg` ( `.png`, `--layout elk`, `-` for stdin ) | `packages/cli` (esbuild-bundled bin) |
| **CDN embed** | one `<script src="mermaid2.min.js">` auto-renders every `.mermaid` block | `packages/embed` (IIFE; see `demo.html`) |
| **Render service** | `POST /render`, `/validate`, `/ai/generate`; `GET /health`, `/capabilities` | `services/render-service` |
| **Docker** | `docker compose up --build` → API :5080, render-service :5191 | `docker-compose.yml` + per-service `Dockerfile`s |

### Docker & self-hosted AI

```bash
docker compose up --build                              # stack with AI in mock mode
AI_MOCK=0 AI_API_KEY=sk-... docker compose up --build  # cloud provider, key held by the backend
docker compose --profile ai up --build                 # also run a local Ollama (no key, no cloud)
#   first run: docker compose exec ollama ollama pull llama3.1
```

Copy `.env.example` → `.env` to set `AI_*` for the render-service.

### HTTP API

| Endpoint | Purpose |
| --- | --- |
| `GET /health`, `GET /capabilities` | diagram types, layouts, export formats, AI status |
| `POST /render` | source → SVG |
| `POST /validate` | validate source, return diagram/node/edge metadata |
| `POST /ai/generate` | NL → validated Mermaid via an OpenAI-compatible model (optional `provider` override) |
| `GET /api/integrations`, `POST /api/diagrams/*`, `POST /api/ai/generate` | proxies through the .NET product tier |

## Notes on the architecture

- **Chevrotain, not Langium (for now).** Langium's value is codegen + a language server; until there's
  an in-editor LSP that's weight without payoff. Chevrotain is a codegen-free runtime parser, and the
  parser swap (regex → grammar) touched **only** `diagrams/flowchart/` because the IR is the contract.
- **Generic renderer.** Sequence lifelines and architecture group containers ride on generic
  `decorations` / node shapes, so the renderer stays diagram-agnostic.
- **Heavy deps are isolated.** ELK is only pulled when `ElkLayout` is used; the CLI/embed bundles include
  it — make it lazy if you want a lean default embed.
- **App-specific formats.** `venn`, `cynefin`, `ishikawa`, `wardley`, `treeView`, `zenuml`, `swimlane`
  are this app's own experiments (not Mermaid). The playground renders them by converting to standard
  flowchart/sequence; the **Export → For Mermaid** option writes that converted, stock-Mermaid-valid
  `.mmd`. (`architecture-beta`, `radar-beta`, `treemap-beta` keep the suffix — those are genuinely
  Mermaid's own beta diagrams and pass straight through to mermaid.js.)
- **Known approximation.** Class diagrams parse members into `node.data` but render name + relationships
  (no compartments yet).

## Tests

`pnpm --filter @mermaid2/core test` — the engine has unit + round-trip tests covering every diagram
type, the serializer, strict arrows, and ELK layout swapping.
