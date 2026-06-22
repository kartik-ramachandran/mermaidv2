<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import MermaidDiagram from './MermaidDiagram.vue';
import { integrationCatalogSource, loadCommunityIntegrations, type CommunityIntegration } from './integrationCatalog';
import { ElkLayout, LayeredLayout, serialize, toPositioned, type DiagramIR, type LayoutEngine, type NodeShape, type Theme } from '@mermaid2/core';

const SAMPLES = {
  flowchart: `flowchart TD
  A[Welcome back] --> B{Choose a path}
  B -->|Create| C(New diagram)
  B -->|Explore| D(Templates)
  C --> E[Share with your team]
  D --> E`,
  sequence: `sequenceDiagram
  participant U as Designer
  participant M as Mermaid v2
  participant T as Team
  U->>M: Describe a system
  M-->>U: Render instantly
  U->>T: Share diagram
  T-->>U: Looks brilliant`,
  workflow: `flowchart LR
  A(New request) --> B{Approved?}
  B -->|Yes| C[In progress]
  B -->|Needs work| D[Revise brief]
  D --> B
  C --> E(Shipped)`,
  architecture: `architecture-beta
  group api(cloud)[Application]
  service db(database)[Database] in api
  service cache(disk)[Cache] in api
  service server(server)[API server] in api
  db:L -- R:server
  cache:T -- B:server`,
  onboarding: `flowchart LR
  A(Welcome) --> B[Create profile]
  B --> C{Team or solo?}
  C -->|Team| D[Invite teammates]
  C -->|Solo| E[Create first project]
  D --> E
  E --> F(Ready to go)`,
  incident: `sequenceDiagram
  participant M as Monitor
  participant O as On-call
  participant S as Service
  M->>O: Alert triggered
  O->>S: Check health
  S-->>O: Error details
  O->>S: Deploy fix
  S-->>M: Healthy`,
  checkout: `flowchart TD
  A[Shopping cart] --> B{Signed in?}
  B -->|No| C(Login or guest)
  B -->|Yes| D[Delivery details]
  C --> D
  D --> E[Payment]
  E --> F{Payment accepted?}
  F -->|Yes| G(Order confirmed)
  F -->|No| E`,
  deployment: `flowchart LR
  A[Commit] --> B[Build]
  B --> C{Tests pass?}
  C -->|No| D[Fix issues]
  D --> A
  C -->|Yes| E[Deploy staging]
  E --> F{Approve?}
  F -->|Yes| G(Production)`,
  support: `sequenceDiagram
  participant C as Customer
  participant B as Support bot
  participant A as Agent
  C->>B: Ask a question
  B-->>C: Suggested answer
  C->>B: Need more help
  B->>A: Escalate context
  A-->>C: Resolve request`,
  decision: `flowchart TD
  A(New idea) --> B{Customer value?}
  B -->|Low| C(Park it)
  B -->|High| D{Effort level?}
  D -->|Small| E(Build now)
  D -->|Large| F[Plan discovery]
  F --> G{Validated?}
  G -->|Yes| E
  G -->|No| C`,
  mindmap: `mindmap
  root((Product vision))
    Customer
      Faster workflows
      Better collaboration
    Platform
      Visual editor
      Integrations
      AI assist
    Growth
      Community
      Templates`,
  classDiagram: `classDiagram
  class User {
    +String name
    +login()
  }
  class Workspace {
    +String title
    +invite()
  }
  User "1" --> "many" Workspace : owns`,
  stateDiagram: `stateDiagram-v2
  [*] --> Draft
  Draft --> Review : Submit
  Review --> Draft : Request changes
  Review --> Published : Approve
  Published --> [*]`,
  entityRelationship: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE_ITEM : contains
  PRODUCT ||--o{ LINE_ITEM : appears_in
  CUSTOMER { string name string email }
  ORDER { int id date created_at }`,
  userJourney: `journey
  title New customer onboarding
  section Discover
    Visit landing page: 5: Customer
    Compare plans: 3: Customer
  section Activate
    Create workspace: 4: Customer
    Invite the team: 5: Customer`,
  gantt: `gantt
  title Product launch
  dateFormat YYYY-MM-DD
  section Design
  Research :done, a1, 2026-06-01, 5d
  Prototype :active, a2, after a1, 7d
  section Build
  Implementation :a3, after a2, 10d
  Release :milestone, after a3, 0d`,
  pie: `pie showData
  title Traffic sources
  "Organic" : 42
  "Referral" : 28
  "Paid" : 18
  "Direct" : 12`,
  quadrant: `quadrantChart
  title Initiatives by reach and impact
  x-axis Low reach --> High reach
  y-axis Low impact --> High impact
  quadrant-1 Invest
  quadrant-2 Strategic
  quadrant-3 Avoid
  quadrant-4 Opportunistic
  Platform: [0.78, 0.82]
  Mobile: [0.62, 0.70]
  Rebrand: [0.28, 0.35]`,
  requirement: `requirementDiagram
  requirement secure_login {
    id: 1
    text: Users must authenticate securely
    risk: high
    verifymethod: test
  }
  element auth_service {
    type: service
    docRef: auth/design
  }
  auth_service - satisfies -> secure_login`,
  gitgraph: `gitGraph
  commit id: "Initial"
  branch develop
  checkout develop
  commit id: "Feature"
  checkout main
  merge develop
  commit id: "Release"`,
  c4: `C4Context
  title System context
  Person(customer, "Customer", "Uses the product")
  System(app, "Mermaid v2", "Creates diagrams")
  System_Ext(github, "GitHub", "Stores source")
  Rel(customer, app, "Creates diagrams")
  Rel(app, github, "Publishes")`,
  timeline: `timeline
  title Mermaid v2 roadmap
  2026 Q2 : Visual editor
          : Modern renderer
  2026 Q3 : Collaboration
          : Plugin marketplace
  2026 Q4 : Enterprise integrations`,
  zenuml: `zenuml
  title Checkout request
  @Actor Customer
  @Boundary Web
  @Database Store
  Customer->Web: Submit order
  Web->Store: Save order
  Store->Web: Confirm
  Web->Customer: Receipt`,
  sankey: `sankey
  Visitors,Sign ups,840
  Sign ups,Activated,530
  Sign ups,Dropped,310
  Activated,Paid,220
  Activated,Free,310`,
  xyChart: `xychart
  title "Monthly adoption"
  x-axis [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Teams" 0 --> 120
  bar [20, 35, 48, 64, 88, 110]
  line [18, 32, 52, 70, 92, 118]`,
  blockDiagram: `block
  columns 3
  client["Client"]
  api["API"]
  db[("Database")]
  client --> api
  api --> db`,
  packet: `packet
  title API Packet
  0-15: "Source Port"
  16-31: "Destination Port"
  32-63: "Sequence Number"
  64-95: "Payload"`,
  kanban: `kanban
  backlog[Backlog]
    research[Customer research]
    specs[Write specifications]
  doing[In progress]
    build[Build visual editor]
  done[Done]
    design[Design system]`,
  radar: `radar-beta
  title Product capability
  axis ux["UX"], speed["Speed"], plugins["Plugins"]
  axis export["Export"], ai["AI"]
  curve current["Current"]{85, 90, 70, 80, 75}
  curve target["Target"]{95, 95, 95, 90, 90}
  max 100
  min 0`,
  treemap: `treemap-beta
  "Platform"
    "Editor": 35
    "Renderer": 25
    "Integrations": 20
  "Growth"
    "Templates": 12
    "Community": 8`,
  swimlanes: `swimlane LR
  subgraph Customer
    request[Request service]
    receive[Receive update]
  end
  subgraph Support
    triage[Triage request]
    answer[Send answer]
  end
  request --> triage --> answer --> receive`,
  eventModeling: `eventmodeling
  timeframe 01 ui CartUI
  timeframe 02 command AddItem { description: string }
  timeframe 03 event ItemAdded { description: string }
  timeframe 04 readmodel UpdatedCart`,
  venn: `venn
  title "Team capabilities"
  set Design
  set Engineering
  union Design,Engineering["Product"]`,
  ishikawa: `ishikawa
  Slow delivery
  Process
    Manual approvals
    Unclear ownership
  Platform
    Build time
    Test instability
  Team
    Context switching`,
  wardley: `wardley
  title Product Value Chain
  anchor Customer [0.95, 0.65]
  component Editor [0.78, 0.62]
  component Renderer [0.58, 0.72]
  component Compute [0.30, 0.82]
  Customer -> Editor
  Editor -> Renderer
  Renderer -> Compute`,
  cynefin: `cynefin
  title Product decisions
  complex
    "Explore a new market"
  complicated
    "Scale the architecture"
  clear
    "Fix a known bug"
  chaotic
    "Restore an outage"
  confusion
    "Unclassified request"`,
  treeView: `treeView
  ├── packages/
  │   ├── core/
  │   └── vue/
  ├── services/
  │   └── render-service/
  └── README.md`,
};

const code = ref(SAMPLES.flowchart);
const mode = ref<'local' | 'service'>('local');
const zoom = ref(100);
const activeSample = ref<keyof typeof SAMPLES>('flowchart');
const copied = ref(false);
const preview = ref<InstanceType<typeof MermaidDiagram>>();
const lineCount = computed(() => code.value.split('\n').length);
const toolbarOpen = ref(false);
type ComponentKind = 'process' | 'decision' | 'terminal' | 'data' | 'note' | 'document' | 'subroutine' | 'input' | 'junction' | 'group';
type CanvasItem = { id: number; kind: ComponentKind; label: string; x: number; y: number; drilldown?: string };
type PortSide = 'top' | 'right' | 'bottom' | 'left';
type CanvasEdge = { id: number; from: number; fromSide: PortSide; to: number; toSide: PortSide; controlX?: number; controlY?: number };
const componentTypes: { kind: ComponentKind; label: string; glyph: string }[] = [
  { kind: 'process', label: 'Process', glyph: '□' },
  { kind: 'decision', label: 'Decision', glyph: '◇' },
  { kind: 'terminal', label: 'Start / end', glyph: '◉' },
  { kind: 'data', label: 'Data', glyph: '▱' },
  { kind: 'note', label: 'Note', glyph: '▤' },
  { kind: 'document', label: 'Document', glyph: '▧' },
  { kind: 'subroutine', label: 'Subroutine', glyph: '▣' },
  { kind: 'input', label: 'Input', glyph: '▱' },
  { kind: 'junction', label: 'Junction', glyph: '●' },
  { kind: 'group', label: 'Group', glyph: '▢' },
];
const canvasItems = ref<CanvasItem[]>([]);
const canvasEdges = ref<CanvasEdge[]>([]);
const connectionDraft = ref<{ from: number; fromSide: PortSide; x: number; y: number } | null>(null);
let nextItemId = 1;
let nextEdgeId = 1;
let dragState: { id: number; grabX: number; grabY: number; canvas: HTMLElement } | null = null;
let edgeDragId: number | null = null;
let resizeState: { id: number; startX: number; startY: number; startW: number; startH: number } | null = null;
const DEFAULT_W = 124;
const DEFAULT_H = 44;
function sizeOf(item: CanvasItem) {
  return { w: item.w ?? DEFAULT_W, h: item.h ?? DEFAULT_H };
}
const visualCanvas = ref(true);

/* ---- LHS navigation + Config panel state (wires the previously-dead controls) ---- */
const view = ref<'editor' | 'templates' | 'diagrams' | 'integrations'>('editor');
const navItems = [
  { id: 'editor', icon: '◇', label: 'Editor', disabled: false },
  { id: 'templates', icon: '▦', label: 'Templates', disabled: false },
  { id: 'diagrams', icon: '⌁', label: 'My diagrams', disabled: false },
  { id: 'integrations', icon: '⌘', label: 'Integrations', disabled: true },
] as const;

const integrations = ref<CommunityIntegration[]>([]);
const integrationSearch = ref('');
const integrationCategory = ref('All');
const integrationsBusy = ref(false);
const integrationsError = ref('');
const integrationCategories = computed(() => ['All', ...new Set(integrations.value.map((item) => item.category))]);
const visibleIntegrations = computed(() => {
  const query = integrationSearch.value.trim().toLowerCase();
  return integrations.value.filter((item) =>
    (integrationCategory.value === 'All' || item.category === integrationCategory.value) &&
    (!query || `${item.name} ${item.category}`.toLowerCase().includes(query)),
  );
});
async function openView(id: typeof navItems[number]['id']) {
  view.value = id;
  if (id !== 'integrations' || integrations.value.length || integrationsBusy.value) return;
  integrationsBusy.value = true; integrationsError.value = '';
  try { integrations.value = await loadCommunityIntegrations(); }
  catch (error) { integrationsError.value = (error as Error).message; }
  finally { integrationsBusy.value = false; }
}

const editorTab = ref<'code' | 'config' | 'assist'>('code');

/* ---- AI assist (provider-agnostic: talks to render-service /ai/generate) ---- */
const AI_BASE = 'http://localhost:5191';
type ChatMsg = { role: 'user' | 'assistant'; text: string; code?: string; ok?: boolean };
const chat = ref<ChatMsg[]>([]);
const aiPrompt = ref('');
const aiBusy = ref(false);
const aiSuggestions = ['Draw an OAuth login flow', 'A CI/CD pipeline as a flowchart', 'Sequence: user checks out a cart'];

// AI provider config (set in the Config tab, used by the Assist tab). 'backend'
// sends no override so the render-service uses its own env config (the self-hosted
// path); any other preset sends { baseUrl, model, apiKey } with the request.
const AI_PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  backend: { label: 'Backend default (server env)', baseUrl: '', model: '' },
  ollama: { label: 'Ollama — local', baseUrl: 'http://localhost:11434/v1', model: 'llama3.1' },
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  openrouter: { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  lmstudio: { label: 'LM Studio — local', baseUrl: 'http://localhost:1234/v1', model: 'local-model' },
  custom: { label: 'Custom (OpenAI-compatible)', baseUrl: '', model: '' },
};
const ai = reactive({ preset: 'backend', baseUrl: '', model: '', apiKey: '' });
function selectAiPreset(key: string) {
  ai.preset = key;
  if (key === 'backend') { ai.baseUrl = ''; ai.model = ''; }
  else if (key !== 'custom') { ai.baseUrl = AI_PRESETS[key].baseUrl; ai.model = AI_PRESETS[key].model; }
}
function aiProviderOverride() {
  if (ai.preset === 'backend') return undefined; // use the backend's own config
  return { baseUrl: ai.baseUrl || undefined, model: ai.model || undefined, apiKey: ai.apiKey || undefined };
}
onMounted(() => {
  // Restore preset/baseUrl/model (NOT the key — that stays in memory only).
  try {
    const saved = JSON.parse(localStorage.getItem('m2.ai') ?? '{}');
    if (saved.preset && AI_PRESETS[saved.preset]) { ai.preset = saved.preset; ai.baseUrl = saved.baseUrl ?? ''; ai.model = saved.model ?? ''; }
  } catch { /* ignore */ }
});
watch(() => ({ preset: ai.preset, baseUrl: ai.baseUrl, model: ai.model }), (v) => {
  try { localStorage.setItem('m2.ai', JSON.stringify(v)); } catch { /* ignore */ }
});

/* ---- Sidebar footer: "What's new" modal + profile menu ---- */
const whatsNewOpen = ref(false);
const profileMenuOpen = ref(false);
const WHATS_NEW = [
  { icon: '◆', title: 'Six diagram types', body: 'flowchart, sequence, mindmap, class, state & architecture — all rendered by the DOM-free engine.' },
  { icon: '✦', title: 'AI Assist (bring your own model)', body: 'Describe a diagram in English. Works with any OpenAI-compatible provider — OpenAI, OpenRouter, Ollama, LM Studio.' },
  { icon: '⊞', title: 'Visual canvas → code', body: 'Drag shapes, draw connections, rename inline — Mermaid code is generated deterministically as you build.' },
  { icon: '↻', title: 'Swappable layout & themes', body: 'Flip between Auto, ELK and Layered layouts and four themes live, plus a hand-drawn look.' },
  { icon: '↓', title: 'Export & embed everywhere', body: 'SVG, 2× PNG, shareable links, a headless CLI, and a one-tag CDN embed.' },
];
function clearLocalData() {
  try { localStorage.clear(); } catch { /* ignore */ }
  profileMenuOpen.value = false;
  location.reload();
}

/* ---- Drill-down: clickable nodes (mermaid `click`) load a detail diagram ---- */
const DRILLDOWN: Record<string, { title: string; code: string }> = {
  overview: {
    title: 'System overview',
    code: `flowchart TD
  web[Web App] --> gw[API Gateway]
  gw --> auth[Auth Service]
  gw --> orders[Orders Service]
  orders --> db[Database]
  click gw "gateway"
  click auth "authsvc"
  click orders "orderssvc"`,
  },
  gateway: {
    title: 'API Gateway',
    code: `flowchart LR
  req[Incoming request] --> rl[Rate limiter]
  rl --> rt{Route?}
  rt -->|/login| la[Auth proxy]
  rt -->|/orders| oa[Orders proxy]
  click la "authsvc"
  click oa "orderssvc"`,
  },
  authsvc: {
    title: 'Auth Service',
    code: `flowchart TD
  login[Login] --> verify{Valid?}
  verify -->|yes| token[Issue JWT]
  verify -->|no| deny[Reject 401]`,
  },
  orderssvc: {
    title: 'Orders Service',
    code: `flowchart TD
  create[Create order] --> stock{In stock?}
  stock -->|yes| pay[Charge card]
  stock -->|no| back[Backorder]
  pay --> done[Confirmed]`,
  },
};
const drillTrail = ref<{ key: string; title: string }[]>([]);
async function loadDrilldown() {
  drillTrail.value = [{ key: 'overview', title: DRILLDOWN.overview.title }];
  view.value = 'editor';
  editorTab.value = 'code';
  code.value = DRILLDOWN.overview.code;
  await syncCodeToCanvas(); // build the editable toolbar components on the canvas
}
async function onDrilldown(target: string) {
  const next = DRILLDOWN[target];
  if (next) {
    if (drillTrail.value[drillTrail.value.length - 1]?.key !== target) drillTrail.value.push({ key: target, title: next.title });
    code.value = next.code;
    await syncCodeToCanvas();
  } else if (/^https?:\/\//.test(target)) {
    window.open(target, '_blank', 'noopener');
  }
}
async function drillTo(index: number) {
  drillTrail.value = drillTrail.value.slice(0, index + 1);
  code.value = DRILLDOWN[drillTrail.value[index].key].code;
  await syncCodeToCanvas();
}

async function askAi(text?: string) {
  const prompt = (text ?? aiPrompt.value).trim();
  if (!prompt || aiBusy.value) return;
  chat.value.push({ role: 'user', text: prompt });
  aiPrompt.value = '';
  aiBusy.value = true;
  try {
    const res = await fetch(`${AI_BASE}/ai/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, currentCode: code.value, provider: aiProviderOverride() }),
    });
    const data = await res.json();
    if (!res.ok) {
      chat.value.push({ role: 'assistant', text: data.hint ?? data.error ?? `Request failed (${res.status})` });
    } else {
      chat.value.push({
        role: 'assistant',
        text: data.valid ? 'Here’s a diagram — insert it to edit on the canvas.' : `Generated, but it has a syntax issue: ${data.error}`,
        code: data.code,
        ok: data.valid,
      });
    }
  } catch (e) {
    chat.value.push({ role: 'assistant', text: `Couldn’t reach the AI service on ${AI_BASE}. ${(e as Error).message}` });
  } finally {
    aiBusy.value = false;
  }
}

async function insertFromChat(c: string) {
  visualCanvas.value = false;
  code.value = c;
  editorTab.value = 'code';
  await syncCodeToCanvas();
}
// Config drives the actual engine: layout swaps the LayoutEngine, theme swaps render tokens.
const layoutChoice = ref<'auto' | 'layered' | 'elk'>('auto');
const lookChoice = ref<'classic' | 'handDrawn'>('classic');
const layoutOptions = [
  { id: 'auto', label: 'Auto', hint: "Plugin's preferred layout" },
  { id: 'elk', label: 'ELK', hint: 'Orthogonal graph routing' },
  { id: 'layered', label: 'Layered', hint: 'Built-in, zero-dependency' },
] as const;

const FONT = 'Manrope, ui-sans-serif, system-ui, sans-serif';
const THEMES: Record<string, Theme> = {
  aurora: { background: '#ffffff', nodeFill: '#f2f7ff', nodeStroke: '#5b6df6', nodeText: '#20304f', edgeStroke: '#71849d', edgeText: '#40526b', fontFamily: FONT, fontSize: 13, strokeWidth: 1.5, cornerRadius: 10 },
  midnight: { background: '#0f172a', nodeFill: '#1e293b', nodeStroke: '#38bdf8', nodeText: '#e2e8f0', edgeStroke: '#64748b', edgeText: '#cbd5e1', fontFamily: FONT, fontSize: 13, strokeWidth: 1.5, cornerRadius: 10 },
  forest: { background: '#f0fdf4', nodeFill: '#dcfce7', nodeStroke: '#16a34a', nodeText: '#14532d', edgeStroke: '#4d7c0f', edgeText: '#3f6212', fontFamily: FONT, fontSize: 13, strokeWidth: 1.5, cornerRadius: 10 },
  sunset: { background: '#fff7ed', nodeFill: '#ffedd5', nodeStroke: '#ea580c', nodeText: '#7c2d12', edgeStroke: '#9a3412', edgeText: '#7c2d12', fontFamily: FONT, fontSize: 13, strokeWidth: 1.5, cornerRadius: 10 },
};
const themeChoice = ref<keyof typeof THEMES>('aurora');
const themeObject = computed(() => THEMES[themeChoice.value]);
const canvasThemeVars = computed(() => ({
  '--canvas-bg': themeObject.value.background,
  '--node-fill': themeObject.value.nodeFill,
  '--node-stroke': themeObject.value.nodeStroke,
  '--node-text': themeObject.value.nodeText,
  '--edge-stroke': themeObject.value.edgeStroke,
}));
function selectedLayout(): LayoutEngine | undefined {
  if (layoutChoice.value === 'elk') return new ElkLayout();
  if (layoutChoice.value === 'layered') return new LayeredLayout();
  return undefined;
}
async function setLayout(id: 'auto' | 'layered' | 'elk') { layoutChoice.value = id; await syncCodeToCanvas(); }

const TEMPLATE_META: Record<keyof typeof SAMPLES, { title: string; type: string }> = {
  flowchart: { title: 'User journey', type: 'Flowchart' },
  sequence: { title: 'Team handoff', type: 'Sequence' },
  workflow: { title: 'Release workflow', type: 'Workflow' },
  architecture: { title: 'System map', type: 'Architecture' },
  onboarding: { title: 'User onboarding', type: 'Product flow' },
  incident: { title: 'Incident response', type: 'Sequence' },
  checkout: { title: 'Checkout journey', type: 'Commerce flow' },
  deployment: { title: 'Deployment pipeline', type: 'Engineering workflow' },
  support: { title: 'Support escalation', type: 'Sequence' },
  decision: { title: 'Idea prioritisation', type: 'Decision tree' },
  mindmap: { title: 'Product vision', type: 'Mind map' },
  classDiagram: { title: 'Domain model', type: 'Class diagram' },
  stateDiagram: { title: 'Publishing lifecycle', type: 'State diagram' },
  entityRelationship: { title: 'Commerce data', type: 'Entity relationship' },
  userJourney: { title: 'Customer onboarding', type: 'User journey' },
  gantt: { title: 'Product launch', type: 'Gantt' },
  pie: { title: 'Traffic sources', type: 'Pie chart' },
  quadrant: { title: 'Initiative portfolio', type: 'Quadrant chart' },
  requirement: { title: 'Secure login', type: 'Requirement diagram' },
  gitgraph: { title: 'Release branches', type: 'Git graph' },
  c4: { title: 'System context', type: 'C4 diagram' },
  timeline: { title: 'Product roadmap', type: 'Timeline' },
  zenuml: { title: 'Checkout request', type: 'ZenUML' },
  sankey: { title: 'Conversion funnel', type: 'Sankey' },
  xyChart: { title: 'Monthly adoption', type: 'XY chart' },
  blockDiagram: { title: 'Service blocks', type: 'Block diagram' },
  packet: { title: 'API packet', type: 'Packet diagram' },
  kanban: { title: 'Delivery board', type: 'Kanban' },
  radar: { title: 'Product capability', type: 'Radar chart' },
  treemap: { title: 'Product investment', type: 'Treemap' },
  swimlanes: { title: 'Support handoff', type: 'Swimlanes' },
  eventModeling: { title: 'Cart events', type: 'Event modeling' },
  venn: { title: 'Team capabilities', type: 'Venn diagram' },
  ishikawa: { title: 'Delivery causes', type: 'Ishikawa' },
  wardley: { title: 'Product value chain', type: 'Wardley map' },
  cynefin: { title: 'Decision domains', type: 'Cynefin' },
  treeView: { title: 'Repository structure', type: 'Tree view' },
};
const templateSearch = ref('');
const visibleTemplates = computed(() => {
  const query = templateSearch.value.trim().toLowerCase();
  const entries = Object.entries(TEMPLATE_META) as [keyof typeof SAMPLES, { title: string; type: string }][];
  return entries.filter(([, meta]) => !query || `${meta.title} ${meta.type}`.toLowerCase().includes(query));
});

const savedDiagrams = ref<{ id: number; name: string; type: string; code: string }[]>([]);
const historySnapshots = ref<{ code: string; at: string }[]>([]);
const exportOpen = ref(false);
const exportMenu = ref<HTMLElement>();
const shareStatus = ref('');
const importInput = ref<HTMLInputElement>();
let savedId = 1;
function saveCurrent() {
  const meta = TEMPLATE_META[activeSample.value];
  savedDiagrams.value.unshift({ id: savedId++, name: meta.title, type: meta.type, code: code.value });
}
function downloadText(contents: string, filename: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
function exportSource() { downloadText(code.value, 'diagram.mmd', 'text/plain'); exportOpen.value = false; }
function exportMarkdown() { downloadText(`\`\`\`mermaid\n${code.value}\n\`\`\`\n`, 'diagram.md', 'text/markdown'); exportOpen.value = false; }

// Internal drill-down `click <id> "<key>"` lines aren't valid in stock Mermaid
// (the key is treated as a URL). Comment out the non-URL ones for compatibility.
function commentDrillClicks(src: string): string {
  return src
    .split('\n')
    .map((line) => {
      const m = /^(\s*)click\s+\w+\s+"([^"]+)"/.exec(line);
      return m && !/^https?:\/\//.test(m[2]) ? `${m[1]}%% ${line.trim()}` : line;
    })
    .join('\n');
}
// Convert our app-specific formats (venn, cynefin, ishikawa, wardley, treeView,
// zenuml, swimlane) to standard flowchart/sequence, then strip drill clicks, so the
// .mmd opens cleanly in any modern mermaid.js.
function exportCompatible() {
  const normalized = preview.value?.normalizeCompatibilitySyntax?.(code.value) ?? code.value;
  downloadText(commentDrillClicks(normalized), 'diagram.mmd', 'text/plain');
  exportOpen.value = false;
}
function escapeSvg(value: string) { return value.replace(/[<>&'\"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[char]!); }
function buildCanvasSvg() {
  const width = Math.max(720, ...canvasItems.value.map((item) => item.x + 180));
  const height = Math.max(480, ...canvasItems.value.map((item) => item.y + 100));
  const edges = canvasEdges.value.map((edge) => `<path d="${edgePath(edge)}" fill="none" stroke="#397f7a" stroke-width="2" marker-end="url(#arrow)"/>`).join('');
  const nodes = canvasItems.value.map((item) => {
    const fill = item.kind === 'note' ? '#fffaf0' : item.kind === 'data' ? '#f8f2fb' : '#f2f8f7';
    const stroke = item.kind === 'decision' ? '#e27c63' : item.kind === 'terminal' ? '#657bc3' : '#4a9189';
    const shape = item.kind === 'decision'
      ? `<polygon points="${item.x + 62},${item.y} ${item.x + 124},${item.y + 22} ${item.x + 62},${item.y + 44} ${item.x},${item.y + 22}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`
      : `<rect x="${item.x}" y="${item.y}" width="124" height="44" rx="${item.kind === 'terminal' ? 22 : 9}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" filter="url(#shadow)"/>`;
    return `${shape}<text x="${item.x + 62}" y="${item.y + 22}" text-anchor="middle" dominant-baseline="central" fill="#234d50" font-size="11" font-weight="600">${escapeSvg(item.label)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Manrope,Arial,sans-serif"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#397f7a"/></marker><filter id="shadow"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#245f61" flood-opacity=".13"/></filter><pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#d2dfdd"/></pattern></defs><rect width="100%" height="100%" fill="#fafcfb"/><rect width="100%" height="100%" fill="url(#grid)"/>${edges}${nodes}</svg>`;
}
function exportSvg() {
  if (visualCanvas.value && canvasItems.value.length) downloadText(buildCanvasSvg(), 'mermaid-diagram.svg', 'image/svg+xml');
  else preview.value?.downloadSvg();
  exportOpen.value = false;
}
async function exportPng() {
  if (!visualCanvas.value || !canvasItems.value.length) await preview.value?.downloadPng();
  else {
    const svg = buildCanvasSvg();
    const source = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = reject; image.src = source; });
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth * 2; canvas.height = image.naturalHeight * 2;
    const context = canvas.getContext('2d')!; context.scale(2, 2); context.drawImage(image, 0, 0); URL.revokeObjectURL(source);
    const link = document.createElement('a'); link.download = 'mermaid-diagram.png'; link.href = canvas.toDataURL('image/png'); link.click();
  }
  exportOpen.value = false;
}
async function shareDiagram() {
  const bytes = new TextEncoder().encode(code.value);
  let binary = ''; bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  const url = `${location.origin}${location.pathname}#code=${encodeURIComponent(btoa(binary))}`;
  await navigator.clipboard.writeText(url);
  shareStatus.value = 'Link copied'; window.setTimeout(() => { shareStatus.value = ''; }, 1800);
}
async function importDiagram(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  code.value = await file.text(); editorTab.value = 'code'; view.value = 'editor'; await syncCodeToCanvas();
  (event.target as HTMLInputElement).value = '';
}
function restoreSnapshot(snapshot: { code: string }) { code.value = snapshot.code; syncCodeToCanvas(); }
function openTemplate(name: keyof typeof SAMPLES) {
  loadSample(name);
  view.value = 'editor';
  editorTab.value = 'code';
}
async function openSaved(d: { code: string }) {
  code.value = d.code;
  view.value = 'editor';
  editorTab.value = 'code';
  await syncCodeToCanvas();
}

async function loadSample(name: keyof typeof SAMPLES) {
  activeSample.value = name;
  drillTrail.value = []; // leaving drill-down mode
  code.value = SAMPLES[name];
  zoom.value = 100;
  await syncCodeToCanvas();
}

async function syncCodeToCanvas() {
  try {
    const graph = await toPositioned(code.value, { layout: selectedLayout() });
    const idMap = new Map<string, number>();
    beginProgrammaticCanvas(); // this rebuild must NOT trigger canvas -> code
    canvasItems.value = graph.nodes.map((node) => {
      const id = nextItemId++;
      idMap.set(node.id, id);
      const kind: ComponentKind = node.shape === 'diamond' ? 'decision' : node.shape === 'round' || node.shape === 'stadium' ? 'terminal' : 'process';
      return { id, kind, label: node.label, x: node.x + 70, y: node.y + 64, drilldown: node.data?.drilldown as string | undefined };
    });
    canvasEdges.value = graph.edges.flatMap((edge) => {
      const from = idMap.get(edge.from), to = idMap.get(edge.to);
      if (!from || !to) return [];
      const fromItem = canvasItems.value.find((item) => item.id === from)!;
      const toItem = canvasItems.value.find((item) => item.id === to)!;
      const dx = toItem.x - fromItem.x, dy = toItem.y - fromItem.y;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      return [{ id: nextEdgeId++, from, fromSide: horizontal ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'bottom' : 'top'), to, toSide: horizontal ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'top' : 'bottom') } as CanvasEdge];
    });
    visualCanvas.value = true;
  } catch {
    visualCanvas.value = false;
  }
}

// ---- Canvas -> code (the "draw a diagram, get Mermaid" direction) ----
// Pure + deterministic: the canvas graph maps to DiagramIR, and core.serialize()
// turns that IR back into Mermaid text. No AI involved.
const KIND_TO_SHAPE: Record<ComponentKind, NodeShape> = {
  process: 'rect', decision: 'diamond', terminal: 'stadium', junction: 'circle',
  data: 'rect', note: 'rect', document: 'rect', subroutine: 'rect', input: 'rect', group: 'rect',
};

function canvasToIR(): DiagramIR {
  const idFor = (n: number) => `n${n}`;
  return {
    type: 'flowchart',
    direction: 'TD',
    nodes: canvasItems.value.map((it) => ({ id: idFor(it.id), label: it.label, shape: KIND_TO_SHAPE[it.kind], ...(it.drilldown ? { data: { drilldown: it.drilldown } } : {}) })),
    edges: canvasEdges.value.map((e) => ({ from: idFor(e.from), to: idFor(e.to) })),
  };
}

// When the canvas is the active surface, regenerate the left-hand code on every
// structural change (add / connect / move / delete). The guard below makes sure the
// REVERSE rebuild (code -> canvas, in syncCodeToCanvas) doesn't bounce back and
// overwrite hand-written sample code — only genuine drawing actions regenerate code.
let applyingCodeToCanvas = false;
function beginProgrammaticCanvas() {
  applyingCodeToCanvas = true;
  nextTick(() => { applyingCodeToCanvas = false; });
}
function syncCanvasToCode() {
  if (!visualCanvas.value || !canvasItems.value.length) return;
  code.value = serialize(canvasToIR());
}
watch([canvasItems, canvasEdges], () => {
  if (applyingCodeToCanvas) return;
  syncCanvasToCode();
}, { deep: true });

async function copyCode() {
  await navigator.clipboard.writeText(code.value);
  copied.value = true;
  window.setTimeout(() => (copied.value = false), 1400);
}

function setZoom(value: number) {
  zoom.value = Math.min(160, Math.max(60, value));
}

function addComponent(kind: ComponentKind, x = 90 + canvasItems.value.length * 18, y = 85 + canvasItems.value.length * 16) {
  const item = componentTypes.find((entry) => entry.kind === kind)!;
  canvasItems.value.push({ id: nextItemId++, kind, label: item.label, x, y });
}
function startPaletteDrag(event: DragEvent, kind: ComponentKind) {
  event.dataTransfer?.setData('application/mermaid-component', kind);
}
function dropComponent(event: DragEvent) {
  const kind = event.dataTransfer?.getData('application/mermaid-component') as ComponentKind;
  if (!componentTypes.some((item) => item.kind === kind)) return;
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  addComponent(kind, event.clientX - box.left - 60, event.clientY - box.top - 24);
}
function startMove(event: PointerEvent, item: CanvasItem) {
  const canvas = (event.currentTarget as HTMLElement).parentElement!;
  const box = canvas.getBoundingClientRect();
  dragState = { id: item.id, grabX: event.clientX - box.left - item.x, grabY: event.clientY - box.top - item.y, canvas };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function moveItem(event: PointerEvent) {
  if (connectionDraft.value) {
    const canvas = event.currentTarget as HTMLElement;
    const box = canvas.getBoundingClientRect();
    connectionDraft.value.x = event.clientX - box.left;
    connectionDraft.value.y = event.clientY - box.top;
    return;
  }
  if (edgeDragId !== null) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const edge = canvasEdges.value.find((item) => item.id === edgeDragId);
    if (edge) { edge.controlX = event.clientX - box.left; edge.controlY = event.clientY - box.top; }
    return;
  }
  if (resizeState) {
    const item = canvasItems.value.find((entry) => entry.id === resizeState!.id);
    if (item) {
      item.w = Math.max(80, Math.round(resizeState.startW + (event.clientX - resizeState.startX)));
      item.h = Math.max(40, Math.round(resizeState.startH + (event.clientY - resizeState.startY)));
    }
    return;
  }
  if (!dragState) return;
  const box = dragState.canvas.getBoundingClientRect();
  const item = canvasItems.value.find((entry) => entry.id === dragState!.id);
  if (!item) return;
  item.x = Math.max(8, Math.min(box.width - sizeOf(item).w - 8, event.clientX - box.left - dragState.grabX));
  item.y = Math.max(8, Math.min(box.height - sizeOf(item).h - 11, event.clientY - box.top - dragState.grabY));
}
function startResize(event: PointerEvent, item: CanvasItem) {
  event.stopPropagation();
  const { w, h } = sizeOf(item);
  resizeState = { id: item.id, startX: event.clientX, startY: event.clientY, startW: w, startH: h };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function endMove() { dragState = null; edgeDragId = null; resizeState = null; connectionDraft.value = null; }

function portPoint(item: CanvasItem, side: PortSide) {
  const { w, h } = sizeOf(item);
  if (side === 'top') return { x: item.x + w / 2, y: item.y };
  if (side === 'right') return { x: item.x + w, y: item.y + h / 2 };
  if (side === 'bottom') return { x: item.x + w / 2, y: item.y + h };
  return { x: item.x, y: item.y + h / 2 };
}
function startConnection(event: PointerEvent, item: CanvasItem, side: PortSide) {
  event.stopPropagation();
  const point = portPoint(item, side);
  connectionDraft.value = { from: item.id, fromSide: side, ...point };
}
function finishConnection(event: PointerEvent, target: CanvasItem, targetSide: PortSide) {
  event.stopPropagation();
  const draft = connectionDraft.value;
  if (draft && draft.from !== target.id) {
    const duplicate = canvasEdges.value.some((edge) => edge.from === draft.from && edge.fromSide === draft.fromSide && edge.to === target.id && edge.toSide === targetSide);
    if (!duplicate) canvasEdges.value.push({ id: nextEdgeId++, from: draft.from, fromSide: draft.fromSide, to: target.id, toSide: targetSide });
  }
  connectionDraft.value = null;
}
function connectorPath(from: { x: number; y: number }, to: { x: number; y: number }, fromSide: PortSide = 'right', toSide: PortSide = 'left') {
  const distance = Math.max(42, Math.hypot(to.x - from.x, to.y - from.y) * .42);
  const vector = (side: PortSide) => side === 'top' ? [0, -distance] : side === 'right' ? [distance, 0] : side === 'bottom' ? [0, distance] : [-distance, 0];
  const a = vector(fromSide), b = vector(toSide);
  return `M ${from.x} ${from.y} C ${from.x + a[0]} ${from.y + a[1]}, ${to.x + b[0]} ${to.y + b[1]}, ${to.x} ${to.y}`;
}
function edgePath(edge: CanvasEdge) {
  const from = canvasItems.value.find((item) => item.id === edge.from);
  const to = canvasItems.value.find((item) => item.id === edge.to);
  if (!from || !to) return '';
  const a = portPoint(from, edge.fromSide), b = portPoint(to, edge.toSide);
  return edge.controlX !== undefined && edge.controlY !== undefined
    ? `M ${a.x} ${a.y} Q ${edge.controlX} ${edge.controlY} ${b.x} ${b.y}`
    : connectorPath(a, b, edge.fromSide, edge.toSide);
}
function draftPath() {
  const draft = connectionDraft.value;
  const from = draft && canvasItems.value.find((item) => item.id === draft.from);
  return draft && from ? connectorPath(portPoint(from, draft.fromSide), { x: draft.x, y: draft.y }, draft.fromSide, 'left') : '';
}
function edgeMidpoint(edge: CanvasEdge) {
  const from = canvasItems.value.find((item) => item.id === edge.from)!;
  const to = canvasItems.value.find((item) => item.id === edge.to)!;
  const a = portPoint(from, edge.fromSide), b = portPoint(to, edge.toSide);
  return { x: edge.controlX ?? (a.x + b.x) / 2, y: edge.controlY ?? (a.y + b.y) / 2 };
}
function startEdgeMove(event: PointerEvent, edge: CanvasEdge) {
  event.stopPropagation();
  edgeDragId = edge.id;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function removeItem(id: number) {
  canvasItems.value = canvasItems.value.filter((item) => item.id !== id);
  canvasEdges.value = canvasEdges.value.filter((edge) => edge.from !== id && edge.to !== id);
}
function cloneItem(item: CanvasItem) {
  canvasItems.value.push({ ...item, id: nextItemId++, label: `${item.label} copy`, x: item.x + 28, y: item.y + 28 });
}
function clearCanvas() { canvasItems.value = []; canvasEdges.value = []; connectionDraft.value = null; }
let historyTimer: number | undefined;
watch(code, () => {
  window.clearTimeout(historyTimer);
  historyTimer = window.setTimeout(() => {
    if (historySnapshots.value[0]?.code === code.value) return;
    historySnapshots.value.unshift({ code: code.value, at: new Date().toISOString() });
    historySnapshots.value = historySnapshots.value.slice(0, 30);
    localStorage.setItem('mermaid-v2-history', JSON.stringify(historySnapshots.value));
  }, 900);
});
watch(savedDiagrams, (value) => localStorage.setItem('mermaid-v2-diagrams', JSON.stringify(value)), { deep: true });
function closeExportOnOutside(event: PointerEvent) {
  if (!exportMenu.value?.contains(event.target as Node)) exportOpen.value = false;
}
function closeExportOnEscape(event: KeyboardEvent) { if (event.key === 'Escape') exportOpen.value = false; }
onMounted(async () => {
  document.addEventListener('pointerdown', closeExportOnOutside);
  document.addEventListener('keydown', closeExportOnEscape);
  try {
    savedDiagrams.value = JSON.parse(localStorage.getItem('mermaid-v2-diagrams') ?? '[]');
    historySnapshots.value = JSON.parse(localStorage.getItem('mermaid-v2-history') ?? '[]');
    savedId = Math.max(0, ...savedDiagrams.value.map((item) => item.id)) + 1;
    const encoded = new URLSearchParams(location.hash.slice(1)).get('code');
    if (encoded) {
      const binary = atob(encoded); const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      code.value = new TextDecoder().decode(bytes);
    }
  } catch { /* Invalid local/share data falls back to the starter diagram. */ }
  await syncCodeToCanvas();
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeExportOnOutside);
  document.removeEventListener('keydown', closeExportOnEscape);
});
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="Mermaid home">
        <span class="brand-mark">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <defs><linearGradient id="brandbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#23867f"/><stop offset="1" stop-color="#143f47"/></linearGradient></defs>
            <rect width="64" height="64" rx="16" fill="url(#brandbg)"/>
            <g fill="none" stroke-width="4.6" stroke-linecap="round">
              <path d="M14 23 q6 -7 12 0 t12 0" stroke="#ffffff"/>
              <path d="M14 34 q6 -7 12 0 t12 0" stroke="#ffffff" stroke-opacity=".85"/>
              <path d="M14 45 q6 -7 12 0 t12 0" stroke="#ff7a5c"/>
            </g>
          </svg>
        </span>
        <span>mermaid <em>v2</em><span class="brand-dot">.</span></span>
      </a>

      <nav class="primary-nav" aria-label="Main navigation">
        <button v-for="item in navItems" :key="item.id" :class="['nav-item', { active: view === item.id, disabled: item.disabled }]" :disabled="item.disabled" :title="item.disabled ? 'Coming soon' : undefined" @click="openView(item.id)">
          <span class="icon">{{ item.icon }}</span><span>{{ item.label }}</span>
          <span v-if="item.disabled" class="nav-soon">Soon</span>
        </button>
      </nav>

      <div class="library">
        <p class="eyebrow">Quick start</p>
        <button :class="['file-item', { active: activeSample === 'flowchart' }]" @click="loadSample('flowchart')">
          <span class="file-icon flow">↗</span><span><strong>User journey</strong><small>Flowchart</small></span>
        </button>
        <button :class="['file-item', { active: activeSample === 'sequence' }]" @click="loadSample('sequence')">
          <span class="file-icon sequence">≋</span><span><strong>Team handoff</strong><small>Sequence</small></span>
        </button>
        <button :class="['file-item', { active: activeSample === 'workflow' }]" @click="loadSample('workflow')">
          <span class="file-icon workflow">⇢</span><span><strong>Release workflow</strong><small>Workflow</small></span>
        </button>
        <button :class="['file-item', { active: activeSample === 'architecture' }]" @click="loadSample('architecture')">
          <span class="file-icon architecture">⌘</span><span><strong>System map</strong><small>Architecture</small></span>
        </button>
        <button :class="['file-item', { active: drillTrail.length > 0 }]" @click="loadDrilldown">
          <span class="file-icon drilldown">⊕</span><span><strong>Drill-down</strong><small>Click a node to expand</small></span>
        </button>
      </div>

      <div class="sidebar-footer">
        <div class="upgrade-card">
          <span class="sparkle">✦</span>
          <strong>Mermaid v2</strong>
          <p>A faster, more expressive way to map your thinking.</p>
          <button @click="whatsNewOpen = true">See what’s new <span>→</span></button>
        </div>
        <div class="profile-wrap">
          <button class="profile" :aria-expanded="profileMenuOpen" @click="profileMenuOpen = !profileMenuOpen"><span class="avatar" aria-hidden="true"></span><span><strong>Workspace</strong><small>Personal project</small></span><span class="more">•••</span></button>
          <Transition name="sheet">
            <div v-if="profileMenuOpen" class="profile-menu" role="menu">
              <div class="profile-head"><span class="avatar" aria-hidden="true"></span><div><strong>Workspace</strong><small>Runs locally in this browser</small></div></div>
              <button role="menuitem" @click="whatsNewOpen = true; profileMenuOpen = false"><span>✦</span> What’s new</button>
              <button role="menuitem" @click="lookChoice = lookChoice === 'handDrawn' ? 'classic' : 'handDrawn'; profileMenuOpen = false"><span>✎</span> {{ lookChoice === 'handDrawn' ? 'Classic look' : 'Hand-drawn look' }}</button>
              <button role="menuitem" class="danger" @click="clearLocalData"><span>⌫</span> Clear saved data</button>
              <div class="profile-foot">Mermaid v2 · 6 diagram types</div>
            </div>
          </Transition>
        </div>
        <div v-if="profileMenuOpen" class="menu-backdrop" @click="profileMenuOpen = false"></div>
      </div>
    </aside>

    <main class="workspace">
      <header class="topbar">
        <div class="document-title">
          <span class="doc-icon">↗</span>
          <div><p>User journey</p><span><i></i> Saved just now</span></div>
        </div>
        <div class="top-actions">
          <label class="mode-select">
            <span class="live-dot"></span>
            <select v-model="mode" aria-label="Render mode">
              <option value="local">Local engine</option>
              <option value="service">Render service</option>
            </select>
          </label>
          <input ref="importInput" class="file-input" type="file" accept=".mmd,.mermaid,.md,.txt" @change="importDiagram" />
          <button class="top-text-button" title="Import Mermaid source" @click="importInput?.click()">↑ Import</button>
          <button class="icon-button" title="Copy source" @click="copyCode">{{ copied ? '✓' : '⌘' }}</button>
          <button class="top-text-button" @click="shareDiagram">{{ shareStatus || '↗ Share' }}</button>
          <div ref="exportMenu" class="export-menu">
            <button class="share-button" :aria-expanded="exportOpen" aria-haspopup="menu" @click.stop="exportOpen = !exportOpen"><span>↓</span> Export <b :class="{ open: exportOpen }"><svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 3.6L9 1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></b></button>
            <div v-if="exportOpen" class="export-popover" role="menu" @click.stop>
              <button role="menuitem" @click="exportSvg"><span>◇</span><strong>SVG</strong><small>Current visual canvas</small></button>
              <button @click="exportPng"><span>▧</span><strong>PNG</strong><small>2× image</small></button>
              <button @click="exportMarkdown"><span>≋</span><strong>Markdown</strong><small>Mermaid code block</small></button>
              <button @click="exportSource"><span>⌘</span><strong>Source</strong><small>.mmd — exactly as authored</small></button>
              <button @click="exportCompatible"><span>⇄</span><strong>For Mermaid</strong><small>.mmd — converted to standard syntax</small></button>
            </div>
          </div>
        </div>
      </header>

      <section class="studio">
        <div class="pane editor-pane">
          <div class="pane-header">
            <div class="pane-tabs">
              <button :class="{ active: editorTab === 'code' }" @click="editorTab = 'code'">Code</button>
              <button :class="{ active: editorTab === 'config' }" @click="editorTab = 'config'">Config</button>
              <button :class="{ active: editorTab === 'assist' }" @click="editorTab = 'assist'">Assist <span class="ai-pill">AI</span></button>
            </div>
            <span class="language"><i></i> Mermaid</span>
          </div>
          <div v-if="editorTab === 'config'" class="config-panel">
            <div class="config-group">
              <p class="config-label">Layout engine</p>
              <p class="config-help">Swappable <code>LayoutEngine</code> — same diagram, different geometry.</p>
              <div class="seg">
                <button v-for="opt in layoutOptions" :key="opt.id" :class="{ active: layoutChoice === opt.id }" @click="setLayout(opt.id)" :title="opt.hint">{{ opt.label }}</button>
              </div>
            </div>
            <div class="config-group">
              <p class="config-label">Diagram look</p>
              <p class="config-help">Switch between precise and hand-drawn rendering.</p>
              <div class="seg">
                <button :class="{ active: lookChoice === 'classic' }" @click="lookChoice = 'classic'">Classic</button>
                <button :class="{ active: lookChoice === 'handDrawn' }" @click="lookChoice = 'handDrawn'">Hand-drawn</button>
              </div>
            </div>
            <div class="config-group">
              <p class="config-label">Theme</p>
              <p class="config-help">Typed design tokens passed to the renderer.</p>
              <div class="swatches">
                <button v-for="(t, name) in THEMES" :key="name" :class="['swatch', { active: themeChoice === name }]" @click="themeChoice = name" :title="String(name)" :style="{ background: t.nodeFill, borderColor: t.nodeStroke, color: t.nodeText }">
                  <span :style="{ background: t.nodeStroke }"></span>{{ name }}
                </button>
              </div>
            </div>
            <div class="config-group">
              <p class="config-label">Render mode</p>
              <p class="config-help">Local engine, or via the .NET → Node render service.</p>
              <div class="seg">
                <button :class="{ active: mode === 'local' }" @click="mode = 'local'">Local</button>
                <button :class="{ active: mode === 'service' }" @click="mode = 'service'">Service</button>
              </div>
            </div>
            <div class="config-group">
              <p class="config-label">AI provider <span class="ai-pill">AI</span></p>
              <p class="config-help">Used by the <b>Assist</b> tab. Any OpenAI-compatible endpoint. Leave the API key blank to use the self-hosted backend's key (set via <code>AI_API_KEY</code>).</p>
              <select class="ai-select" v-model="ai.preset" @change="selectAiPreset(ai.preset)" aria-label="AI provider">
                <option v-for="(p, key) in AI_PRESETS" :key="key" :value="key">{{ p.label }}</option>
              </select>
              <div v-if="ai.preset !== 'backend'" class="ai-fields">
                <input v-model="ai.baseUrl" spellcheck="false" placeholder="Base URL — e.g. http://localhost:11434/v1" />
                <input v-model="ai.model" spellcheck="false" placeholder="Model — e.g. gpt-4o-mini" />
                <input v-model="ai.apiKey" type="password" spellcheck="false" placeholder="API key (optional — blank uses backend key)" />
              </div>
              <p v-else class="ai-note">Using the render-service's own configuration. To self-host, set <code>AI_BASE_URL</code> / <code>AI_MODEL</code> / <code>AI_API_KEY</code> on the backend (see docker-compose).</p>
            </div>
          </div>
          <div v-else-if="editorTab === 'assist'" class="assist-panel">
            <div class="chat-scroll">
              <div v-if="!chat.length" class="chat-empty">
                <p class="chat-empty-title">Describe a diagram in plain English</p>
                <p class="chat-empty-sub">Output is validated by the engine before it lands. Provider: <button class="link" @click="editorTab = 'config'"><b>{{ AI_PRESETS[ai.preset].label }}</b>{{ ai.model ? ` · ${ai.model}` : '' }}</button> — change it in Config.</p>
                <div class="chat-suggest">
                  <button v-for="s in aiSuggestions" :key="s" @click="askAi(s)">{{ s }}</button>
                </div>
              </div>
              <div v-for="(m, i) in chat" :key="i" :class="['chat-msg', m.role]">
                <div class="bubble">
                  <p>{{ m.text }}</p>
                  <div v-if="m.code" class="chat-code">
                    <pre>{{ m.code }}</pre>
                    <button class="insert-btn" @click="insertFromChat(m.code)">{{ m.ok === false ? 'Insert anyway' : 'Insert into editor' }} →</button>
                  </div>
                </div>
              </div>
              <div v-if="aiBusy" class="chat-msg assistant"><div class="bubble thinking"><span></span><span></span><span></span></div></div>
            </div>
            <form class="chat-input" @submit.prevent="askAi()">
              <input v-model="aiPrompt" :disabled="aiBusy" placeholder="e.g. sketch a password reset flow" />
              <button type="submit" :disabled="aiBusy || !aiPrompt.trim()">Send</button>
            </form>
          </div>
          <div v-else class="code-editor">
            <div class="line-numbers" aria-hidden="true"><span v-for="line in lineCount" :key="line">{{ line }}</span></div>
            <textarea v-model="code" spellcheck="false" aria-label="Mermaid code editor" />
          </div>
          <footer class="editor-footer">
            <span><i class="status-dot"></i> Syntax valid</span>
            <span>{{ lineCount }} lines</span>
          </footer>
        </div>

        <div class="pane preview-pane">
          <div class="pane-header preview-header">
            <div class="preview-title"><strong>Preview</strong><span>Live</span><button :class="['toolbar-trigger', { active: toolbarOpen }]" @click="toolbarOpen = !toolbarOpen"><b>⊞</b> Toolbar <small>{{ toolbarOpen ? 'Hide' : 'Show' }}</small></button></div>
            <div class="view-actions">
              <button title="Zoom out" @click="setZoom(zoom - 10)">−</button>
              <button class="zoom-value" @click="setZoom(100)">{{ zoom }}%</button>
              <button title="Zoom in" @click="setZoom(zoom + 10)">＋</button>
              <i></i>
              <button title="Download SVG" @click="preview?.downloadSvg()">↓</button>
            </div>
          </div>
          <Transition name="toolbar">
            <div v-if="toolbarOpen" class="component-toolbar">
              <div class="toolbar-label"><span>Toolbar</span><small>Place shapes, then drag between ports</small></div>
              <button v-for="component in componentTypes" :key="component.kind" draggable="true" @dragstart="startPaletteDrag($event, component.kind)" @click="addComponent(component.kind)">
                <span :class="['component-glyph', component.kind]">{{ component.glyph }}</span>{{ component.label }}
              </button>
              <button class="sync-board" title="Rebuild the editable canvas from the Mermaid code" @click="syncCodeToCanvas">↻ Sync code</button>
              <button class="clear-board" :disabled="!canvasItems.length" @click="clearCanvas">Clear</button>
            </div>
          </Transition>
          <div v-if="drillTrail.length" class="drill-bar">
            <span class="drill-label">Drill-down</span>
            <nav class="drill-crumbs">
              <template v-for="(crumb, i) in drillTrail" :key="crumb.key">
                <button :class="{ active: i === drillTrail.length - 1 }" @click="drillTo(i)">{{ crumb.title }}</button>
                <span v-if="i < drillTrail.length - 1" class="drill-sep">›</span>
              </template>
            </nav>
            <span class="drill-hint">Click a node with a ⊕ badge to drill in</span>
          </div>
          <div :class="['canvas-wrap', { 'hand-drawn': lookChoice === 'handDrawn' }]" :style="canvasThemeVars" @dragover.prevent @drop="dropComponent" @pointermove="moveItem" @pointerup="endMove" @pointercancel="endMove">
            <div class="canvas-grid"></div>
            <MermaidDiagram v-show="!visualCanvas" ref="preview" :code="code" :mode="mode" :zoom="zoom" :layout="layoutChoice" :theme="themeObject" :look="lookChoice" @drilldown="onDrilldown" />
            <div v-if="visualCanvas && !canvasItems.length" class="empty-canvas"><span>⊞</span><strong>Your canvas is ready</strong><small>Choose a shape from the Toolbar or sync from code.</small></div>
            <svg v-show="visualCanvas" class="connection-layer" aria-hidden="true">
              <defs><marker id="canvas-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" /></marker></defs>
              <g v-for="edge in canvasEdges" :key="edge.id" class="connection">
                <path class="connection-hit" :d="edgePath(edge)" />
                <path class="connection-line" :d="edgePath(edge)" marker-end="url(#canvas-arrow)" />
              </g>
              <path v-if="connectionDraft" class="connection-line draft" :d="draftPath()" />
            </svg>
            <div v-show="visualCanvas" v-for="edge in canvasEdges" :key="`control-${edge.id}`" class="edge-controls" :style="{ left: `${edgeMidpoint(edge).x}px`, top: `${edgeMidpoint(edge).y}px` }">
              <button class="edge-move" title="Drag to reshape connector" @pointerdown="startEdgeMove($event, edge)">●</button>
              <button class="edge-remove" title="Remove connector" @pointerdown.stop @click="canvasEdges = canvasEdges.filter((item) => item.id !== edge.id)">×</button>
            </div>
            <div v-show="visualCanvas" v-for="item in canvasItems" :key="item.id" :class="['canvas-component', item.kind, { 'has-drill': item.drilldown }]" :style="{ left: `${item.x}px`, top: `${item.y}px`, width: `${sizeOf(item).w}px`, height: `${sizeOf(item).h}px` }" @pointerdown="startMove($event, item)">
              <button v-for="side in (['top', 'right', 'bottom', 'left'] as PortSide[])" :key="side" :class="['connector-port', side]" :title="`Draw connector from ${side}`" @pointerdown="startConnection($event, item, side)" @pointerup="finishConnection($event, item, side)"><i></i></button>
              <button v-if="item.drilldown" class="node-drill" title="Drill into this component" @pointerdown.stop @mousedown.stop @click.stop="onDrilldown(item.drilldown!)"><svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 3.6L9 1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
              <span class="drag-handle">⠿</span><input class="node-label" v-model="item.label" spellcheck="false" title="Click to rename" @pointerdown.stop @mousedown.stop @dblclick.stop @keydown.stop @keydown.enter="($event.target as HTMLInputElement).blur()" /><button class="node-clone" title="Clone component" @pointerdown.stop @click="cloneItem(item)">⧉</button><button class="node-remove" title="Remove" @pointerdown.stop @click="removeItem(item.id)">×</button>
              <span class="node-resize" title="Drag to resize" @pointerdown.stop="startResize($event, item)" @pointerup="endMove"></span>
            </div>
            <div class="canvas-badge"><span>✦</span> Powered by Mermaid v2</div>
          </div>
        </div>
      </section>
    </main>

    <Transition name="sheet">
      <div v-if="whatsNewOpen" class="overlay" @click.self="whatsNewOpen = false">
        <div class="sheet whats-new">
          <header class="sheet-head">
            <div><h2>What’s new in Mermaid v2</h2><p>Everything shipped in this build.</p></div>
            <button class="close" @click="whatsNewOpen = false">×</button>
          </header>
          <div class="whatsnew-list">
            <div v-for="f in WHATS_NEW" :key="f.title" class="whatsnew-item">
              <span class="whatsnew-icon">{{ f.icon }}</span>
              <div><strong>{{ f.title }}</strong><p>{{ f.body }}</p></div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="sheet">
      <div v-if="view !== 'editor'" class="overlay" @click.self="view = 'editor'">
        <div class="sheet">
          <header class="sheet-head">
            <div>
              <h2>{{ view === 'templates' ? 'Templates' : view === 'integrations' ? 'Integration Hub' : 'My diagrams' }}</h2>
              <p>{{ view === 'templates' ? 'Starter diagrams — click to open in the editor.' : view === 'integrations' ? 'The complete live catalogue maintained by the Mermaid community.' : 'Diagrams saved in this workspace.' }}</p>
            </div>
            <div class="sheet-actions">
              <button v-if="view === 'diagrams'" class="ghost" @click="saveCurrent">＋ Save current</button>
              <button class="close" @click="view = 'editor'">×</button>
            </div>
          </header>

          <div v-if="view === 'templates'" class="template-grid">
            <div class="template-tools"><input v-model="templateSearch" placeholder="Search all diagram types…" /><span>{{ visibleTemplates.length }} templates</span></div>
            <button v-for="[name, meta] in visibleTemplates" :key="name" class="template-card" @click="openTemplate(name)">
              <div class="template-thumb"><MermaidDiagram :code="SAMPLES[name]" :theme="themeObject" /></div>
              <div class="template-meta"><strong>{{ meta.title }}</strong><span>{{ meta.type }}</span></div>
            </button>
          </div>

          <div v-else-if="view === 'integrations'" class="integration-hub">
            <div class="integration-tools">
              <input v-model="integrationSearch" placeholder="Search GitHub, Notion, VS Code, Confluence…" />
              <select v-model="integrationCategory"><option v-for="category in integrationCategories" :key="category">{{ category }}</option></select>
              <a :href="integrationCatalogSource" target="_blank" rel="noreferrer">Source ↗</a>
            </div>
            <div class="integration-summary"><strong>{{ visibleIntegrations.length }}</strong> integrations <span v-if="integrations.length">from {{ integrationCategories.length - 1 }} categories</span></div>
            <p v-if="integrationsBusy" class="integration-state">Loading the latest official catalogue…</p>
            <p v-else-if="integrationsError" class="integration-state error">{{ integrationsError }} <button @click="integrations = []; openView('integrations')">Retry</button></p>
            <div v-else class="integration-grid">
              <a v-for="item in visibleIntegrations" :key="item.url" :href="item.url" target="_blank" rel="noreferrer" class="integration-card">
                <span class="integration-logo">{{ item.name.slice(0, 1).toUpperCase() }}</span>
                <span><strong>{{ item.name }}</strong><small>{{ item.category }}</small></span>
                <em v-if="item.native">Native</em><b>↗</b>
              </a>
            </div>
          </div>
          <div v-else class="saved-list">
            <p v-if="!savedDiagrams.length" class="saved-empty">No saved diagrams yet. Open one and click <strong>Save current</strong>.</p>
            <button v-for="d in savedDiagrams" :key="d.id" class="saved-row" @click="openSaved(d)">
              <span class="saved-icon">⌁</span>
              <span class="saved-info"><strong>{{ d.name }}</strong><small>{{ d.type }} · {{ d.code.split('\n').length }} lines</small></span>
              <span class="saved-open">Open →</span>
            </button>
            <div class="history-block">
              <div class="history-title"><strong>Version history</strong><span>Last {{ historySnapshots.length }} edits</span></div>
              <button v-for="snapshot in historySnapshots.slice(0, 10)" :key="snapshot.at" class="history-row" @click="restoreSnapshot(snapshot); view = 'editor'">
                <span>{{ new Date(snapshot.at).toLocaleString() }}</span><small>{{ snapshot.code.split('\n')[0] }}</small><b>Restore</b>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&display=swap');
:root { color: #18343b; background: #f2f6f5; font-family: 'Manrope', sans-serif; font-synthesis: none; }
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; min-height: 100vh; }
button, select, textarea { font: inherit; }
button { color: inherit; }
.app-shell { min-height: 100vh; display: flex; background: #f6f8f7; }
.sidebar { width: 252px; flex: 0 0 252px; padding: 27px 18px 18px; border-right: 1px solid #dfe7e5; background: #fbfcfb; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 11px; padding: 0 9px 28px; color: #132e35; text-decoration: none; font-size: 21px; font-weight: 700; letter-spacing: -.7px; }
.brand-dot { color: #ff735d; }.brand em{font-style:normal;font-size:9px;color:#fff;background:#176566;padding:2px 5px;border-radius:5px;vertical-align:3px}.brand-mark { width: 30px; height: 30px; flex: 0 0 auto; display: inline-flex; border-radius: 9px; box-shadow: 0 4px 10px rgba(20,63,71,.22); }
.brand-mark svg { width: 100%; height: 100%; display: block; border-radius: 9px; }
.primary-nav { display: grid; gap: 5px; padding-bottom: 23px; border-bottom: 1px solid #e5ebea; }
.nav-item { width: 100%; height: 42px; border: 0; background: transparent; border-radius: 9px; display: flex; align-items: center; gap: 12px; padding: 0 13px; font-size: 13px; font-weight: 600; cursor: pointer; color: #668087; text-align: left; }
.nav-item:hover { background: #f0f5f3; }.nav-item.active { background: #e6f2ef; color: #176566; }.icon { font-size: 19px; width: 20px; text-align: center; }
.nav-item.disabled, .nav-item:disabled { opacity: .5; cursor: not-allowed; }.nav-item:disabled:hover { background: transparent; }
.nav-soon { margin-left: auto; font-size: 8px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; color: #90a0a1; background: #eef2f0; padding: 2px 6px; border-radius: 5px; }
.library { padding: 23px 0; }.eyebrow { margin: 0 12px 12px; color: #95a5a7; font-size: 10px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; }
.file-item { display: flex; width: 100%; gap: 11px; align-items: center; border: 1px solid transparent; background: transparent; border-radius: 10px; padding: 9px; text-align: left; cursor: pointer; }
.file-item:hover, .file-item.active { background: #fff; border-color: #e0e8e6; box-shadow: 0 4px 16px rgba(35,75,72,.05); }.file-icon { width: 34px; height: 34px; border-radius: 8px; display:grid;place-items:center;background:#e8f1ff;color:#4a75bd;font-size:17px}.file-icon.sequence{background:#fff0e9;color:#df704f}
.file-item > span:nth-child(2) { display:grid;gap:2px}.file-item strong{font-size:12px;font-weight:600}.file-item small,.profile small{font-size:10px;color:#91a0a2}.sidebar-footer{margin-top:auto}.upgrade-card{position:relative;overflow:hidden;background:#173f45;color:white;border-radius:14px;padding:17px;margin-bottom:13px}.upgrade-card:after{content:'';position:absolute;width:100px;height:100px;border:1px solid #47777a;border-radius:50%;right:-38px;top:-37px}.upgrade-card .sparkle{display:block;color:#ff806b;margin-bottom:12px}.upgrade-card strong{font-size:12px}.upgrade-card p{font-size:10px;color:#b7cbcd;line-height:1.5;margin:5px 0 13px}.upgrade-card button{background:none;border:0;padding:0;color:#d9eeee;font-size:10px;font-weight:700;cursor:pointer}.upgrade-card button span{color:#ff806b;margin-left:4px}.profile{width:100%;display:flex;align-items:center;gap:10px;border:0;background:transparent;text-align:left;padding:7px;border-radius:10px;cursor:pointer}.profile:hover{background:#f0f5f3}.profile-wrap{position:relative}.menu-backdrop{position:fixed;inset:0;z-index:40}.profile-menu{position:absolute;left:0;right:0;bottom:calc(100% + 8px);z-index:41;background:#fff;border:1px solid #e0e8e6;border-radius:12px;box-shadow:0 16px 40px rgba(24,52,49,.16);padding:6px}.profile-head{display:flex;align-items:center;gap:9px;padding:8px 9px 9px;border-bottom:1px solid #eef2f0;margin-bottom:5px}.profile-head>div{display:grid;gap:1px}.profile-head strong{font-size:11px;color:#21474b}.profile-head small{font-size:9px;color:#93a2a3}.profile-menu>button{display:flex;align-items:center;gap:9px;width:100%;border:0;background:transparent;border-radius:8px;padding:8px 9px;font-size:11px;color:#33545a;cursor:pointer;text-align:left}.profile-menu>button span{width:15px;text-align:center;color:#7d9693;font-size:12px}.profile-menu>button:hover{background:#f0f5f3}.profile-menu>button.danger{color:#c0573f}.profile-menu>button.danger span{color:#c0573f}.profile-foot{padding:7px 9px 3px;margin-top:4px;border-top:1px solid #eef2f0;font-size:8.5px;color:#9aabac}.whats-new .whatsnew-list{display:grid;gap:10px}.whatsnew-item{display:flex;gap:12px;align-items:flex-start;border:1px solid #e8eeec;border-radius:11px;padding:12px 13px;background:#fbfdfc}.whatsnew-icon{display:grid;place-items:center;flex:0 0 30px;width:30px;height:30px;border-radius:8px;background:#e6f2ef;color:#176566;font-size:14px}.whatsnew-item strong{display:block;font-size:12px;color:#21474b;margin-bottom:2px}.whatsnew-item p{margin:0;font-size:10.5px;line-height:1.5;color:#7c8e8f}.profile>span:nth-child(2){display:grid;gap:2px}.profile strong{font-size:11px}.avatar{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#e7edeb;border:1px solid #d8e2df;flex:0 0 auto}.more{margin-left:auto;color:#8b9b9e;font-size:10px}
.workspace { flex: 1; min-width: 0; display:flex;flex-direction:column;height:100vh; }.topbar{height:72px;flex:0 0 72px;background:#fff;border-bottom:1px solid #dfe7e5;display:flex;align-items:center;justify-content:space-between;padding:0 25px}.document-title{display:flex;align-items:center;gap:11px}.doc-icon{display:grid;place-items:center;width:34px;height:34px;border:1px solid #dce5e3;border-radius:9px;color:#377f7e}.document-title p{font-size:13px;font-weight:700;margin:0 0 3px}.document-title>div>span{font-size:9px;color:#95a3a5}.document-title i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#43a97c;margin-right:4px}.top-actions{display:flex;align-items:center;gap:9px}.mode-select{height:34px;display:flex;align-items:center;border:1px solid #dae4e2;border-radius:8px;padding:0 8px}.mode-select select{border:0;outline:0;background:transparent;font-size:10px;color:#647b80}.live-dot{width:6px;height:6px;background:#37a779;border-radius:50%;margin-right:5px;box-shadow:0 0 0 3px #e1f4ec}.icon-button,.share-button{height:34px;border-radius:8px;cursor:pointer}.icon-button{width:36px;border:1px solid #dae4e2;background:#fff}.share-button{border:0;background:#e6644e;color:white;padding:0 14px;font-size:10px;font-weight:700;box-shadow:0 5px 13px rgba(219,90,68,.2)}.share-button span{margin-right:5px}.studio{padding:16px;display:grid;grid-template-columns:minmax(330px,.82fr) minmax(450px,1.18fr);gap:12px;min-height:0;flex:1}.pane{min-height:0;border:1px solid #dce5e3;border-radius:12px;background:#fff;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 6px 25px rgba(27,63,61,.035)}.pane-header{height:48px;flex:0 0 48px;border-bottom:1px solid #e3eae8;display:flex;align-items:center;justify-content:space-between;padding:0 15px}.pane-tabs{height:100%;display:flex;gap:22px}.pane-tabs button{position:relative;border:0;background:none;font-size:11px;color:#849598;cursor:pointer}.pane-tabs button.active{color:#1c555a;font-weight:700}.pane-tabs button.active:after{content:'';position:absolute;height:2px;background:#e66853;bottom:0;left:0;right:0;border-radius:2px}.language{font-size:9px;color:#91a0a2}.language i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#4daca4;margin-right:4px}.code-editor{position:relative;display:flex;flex:1;min-height:0;background:#fbfcfc}.line-numbers{width:46px;padding:19px 13px;display:flex;flex-direction:column;text-align:right;color:#b1bdbc;font:11px/24px 'DM Mono',monospace;user-select:none;border-right:1px solid #edf1f0}.code-editor textarea{flex:1;resize:none;border:0;outline:0;background:transparent;padding:19px 17px;color:#33545a;font:11px/24px 'DM Mono',monospace;white-space:pre;overflow:auto}.code-editor textarea::selection{background:#d8eeea}.editor-footer{height:34px;border-top:1px solid #e4ebe9;display:flex;align-items:center;justify-content:space-between;padding:0 13px;color:#9aa8aa;font-size:9px}.status-dot{display:inline-block;width:6px;height:6px;background:#43a67b;border-radius:50%;margin-right:5px}.preview-header>div:first-child{display:flex;align-items:center;gap:8px}.preview-header strong{font-size:11px}.preview-header>div:first-child span{background:#e5f3ed;color:#388566;border-radius:9px;padding:2px 7px;font-size:8px;font-weight:700}.view-actions{display:flex;align-items:center}.view-actions button{border:0;background:transparent;min-width:26px;height:28px;color:#71878b;font-size:13px;cursor:pointer;border-radius:6px}.view-actions button:hover{background:#f0f4f3}.view-actions .zoom-value{font-size:9px;width:42px}.view-actions i{height:17px;width:1px;background:#e0e7e5;margin:0 5px}.canvas-wrap{position:relative;flex:1;min-height:0;overflow:hidden;background:#fafcfb;display:flex}.canvas-grid{position:absolute;inset:0;background-image:radial-gradient(#cfdcda 1px,transparent 1px);background-size:18px 18px;opacity:.65;mask-image:linear-gradient(to bottom,#000 60%,transparent)}.canvas-badge{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);padding:6px 10px;border:1px solid #dce5e3;border-radius:20px;background:rgba(255,255,255,.9);box-shadow:0 4px 15px rgba(34,72,69,.07);font-size:8px;color:#8b9b9d;white-space:nowrap}.canvas-badge span{color:#e86c57;margin-right:3px}
.file-icon.workflow{background:#e9f6ef;color:#388c68}.file-icon.architecture{background:#f1edff;color:#725bb4}.file-icon.drilldown{background:#e6f7f1;color:#1d8a73}.canvas-component.has-drill{box-shadow:0 8px 20px rgba(31,83,77,.14),0 0 0 1.5px var(--node-stroke,#4a9189)}.canvas-component .node-drill{position:absolute;z-index:8;top:-9px;right:-9px;width:20px;height:20px;border:2px solid #fff;border-radius:50%;background:var(--node-stroke,#5b6df6);color:#fff;font-size:11px;font-weight:700;line-height:1;display:grid;place-items:center;padding:0;cursor:pointer;box-shadow:0 3px 8px rgba(40,60,140,.32)}.canvas-component .node-drill:hover{transform:scale(1.12)}.drill-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid #e3eae8;background:#f8fbfa}.drill-label{font-size:9px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#1d8a73;background:#e6f7f1;padding:2px 7px;border-radius:6px}.drill-crumbs{display:flex;align-items:center;gap:4px;flex-wrap:wrap}.drill-crumbs button{border:0;background:none;font-size:11px;color:#6b8186;cursor:pointer;padding:3px 7px;border-radius:6px;font-weight:600}.drill-crumbs button:hover{background:#eef4f2;color:#274b50}.drill-crumbs button.active{color:#176566;background:#e6f2ef}.drill-sep{color:#aebcbb;font-size:11px}.drill-hint{margin-left:auto;font-size:9px;color:#9aabac}.toolbar-trigger{width:auto!important;padding:0 9px!important;font-size:9px!important;display:flex;align-items:center;gap:5px}.toolbar-trigger span{font-size:14px}.toolbar-trigger.active{background:#e6f2ef!important;color:#176566!important}.component-toolbar{height:66px;flex:0 0 66px;border-bottom:1px solid #dfe7e5;background:#f8fbfa;display:flex;align-items:center;gap:7px;padding:8px 13px;z-index:3}.toolbar-label{display:grid;gap:2px;margin-right:5px;min-width:90px}.toolbar-label span{font-size:10px;font-weight:700}.toolbar-label small{font-size:7px;color:#91a1a2}.component-toolbar>button{height:42px;min-width:65px;border:1px solid #dce6e3;background:#fff;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:5px;padding:0 8px;font-size:8px;cursor:grab;box-shadow:0 2px 6px rgba(30,71,67,.04)}.component-toolbar>button:hover{border-color:#78aaa2;transform:translateY(-1px)}.component-glyph{font-size:16px;color:#2d7b77}.component-glyph.decision{color:#e27459}.component-glyph.terminal{color:#5a72bc}.component-glyph.data{color:#9a6bad}.component-glyph.note{color:#b2873e}.component-toolbar .clear-board{margin-left:auto;min-width:auto;box-shadow:none;background:transparent;border:0;color:#98a6a7}.component-toolbar .clear-board:disabled{opacity:.35}.toolbar-enter-active,.toolbar-leave-active{transition:all .18s ease}.toolbar-enter-from,.toolbar-leave-to{height:0;opacity:0}.canvas-component{position:absolute;z-index:4;width:124px;height:44px;border:1.5px solid #4a9189;border-radius:9px;background:linear-gradient(145deg,#fff,#f0f8f6);box-shadow:0 8px 20px rgba(31,83,77,.14);display:flex;align-items:center;gap:7px;padding:0 8px;color:#234d50;font-size:10px;font-weight:600;cursor:grab;touch-action:none;user-select:none}.canvas-component:active{cursor:grabbing;box-shadow:0 12px 26px rgba(31,83,77,.2)}.canvas-component.decision{border-color:#e27c63}.canvas-component.terminal{border-radius:22px;border-color:#657bc3}.canvas-component.data{border-color:#9875ad;background:linear-gradient(145deg,#fff,#f8f2fb)}.canvas-component.note{border-color:#c59a4c;background:#fffaf0}.drag-handle{color:#9aacab;font-size:13px}.canvas-component>span:nth-child(2){flex:1}.canvas-component button{border:0;background:none;color:#a1afaf;padding:2px;cursor:pointer;font-size:14px}.canvas-component button:hover{color:#dd654f}
.config-panel{flex:1;min-height:0;overflow:auto;padding:18px 17px;display:grid;gap:20px;align-content:start;background:#fbfcfc}.config-group{display:grid;gap:7px}.config-label{margin:0;font-size:11px;font-weight:700;color:#274b50}.config-help{margin:0;font-size:9.5px;color:#90a0a1;line-height:1.5}.config-help code{font-family:'DM Mono',monospace;font-size:9px;color:#3f7c78;background:#eef4f2;padding:1px 4px;border-radius:4px}.seg{display:inline-flex;border:1px solid #dce6e3;border-radius:9px;overflow:hidden;background:#fff;width:fit-content}.seg button{border:0;background:transparent;padding:8px 13px;font-size:10px;font-weight:600;color:#6b8186;cursor:pointer;border-right:1px solid #eef2f0}.seg button:last-child{border-right:0}.seg button.active{background:#176566;color:#fff}.swatches{display:flex;flex-wrap:wrap;gap:7px}.swatch{display:flex;align-items:center;gap:6px;border:1.5px solid;border-radius:9px;padding:6px 10px 6px 7px;background:#fff;font-size:10px;font-weight:600;color:#3a565a;text-transform:capitalize;cursor:pointer;opacity:.62;transition:opacity .15s}.swatch.active{opacity:1;box-shadow:0 4px 12px rgba(40,80,76,.12)}.swatch span{width:13px;height:13px;border-radius:5px}.ai-select{width:100%;max-width:280px;border:1px solid #dce6e3;border-radius:9px;background:#fff;padding:9px 11px;font-size:11px;color:#2c4a4e;outline:none;cursor:pointer}.ai-select:focus{border-color:#7fb1aa}.ai-fields{display:grid;gap:7px;margin-top:3px;max-width:340px}.ai-fields input{border:1px solid #dae4e2;border-radius:8px;padding:8px 10px;font-size:10.5px;color:#2c4a4e;outline:none}.ai-fields input:focus{border-color:#7fb1aa}.ai-note{margin:2px 0 0;font-size:9px;color:#9aa8aa;line-height:1.5}.ai-note code,.config-help code{font-family:'DM Mono',monospace;font-size:9px;color:#3f7c78;background:#eef4f2;padding:1px 4px;border-radius:4px}.chat-empty-sub .link{border:0;background:none;padding:0;color:#1c6562;font:inherit;cursor:pointer;text-decoration:underline}
.overlay{position:fixed;inset:0;z-index:20;background:rgba(20,46,44,.32);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:34px}.sheet{width:min(760px,100%);max-height:84vh;overflow:auto;background:#fff;border-radius:18px;box-shadow:0 30px 80px rgba(18,46,44,.3);padding:22px}.sheet-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}.sheet-head h2{margin:0 0 4px;font-size:16px;color:#173f45}.sheet-head p{margin:0;font-size:11px;color:#8b9b9d}.sheet-actions{display:flex;align-items:center;gap:8px}.ghost{border:1px solid #d7e2df;background:#fff;border-radius:8px;padding:8px 11px;font-size:10px;font-weight:700;color:#2c6f6b;cursor:pointer}.close{border:0;background:#f0f4f3;width:32px;height:32px;border-radius:8px;font-size:18px;color:#5d7377;cursor:pointer}.template-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px}.template-card{border:1px solid #e0e8e6;border-radius:13px;background:#fbfdfc;padding:0;overflow:hidden;cursor:pointer;text-align:left;transition:border-color .15s,transform .15s}.template-card:hover{border-color:#7fb1aa;transform:translateY(-2px)}.template-thumb{height:150px;overflow:hidden;display:flex;align-items:center;justify-content:center;pointer-events:none;border-bottom:1px solid #e9efed;background:#fafcfb}.template-thumb .m2-diagram{padding:14px}.template-meta{padding:11px 14px;display:grid;gap:2px}.template-meta strong{font-size:12px;color:#21474b}.template-meta span{font-size:10px;color:#93a2a3}.saved-list{display:grid;gap:8px}.saved-empty{margin:0;padding:26px;text-align:center;color:#8b9b9d;font-size:11px;background:#f8fbfa;border:1px dashed #d8e3e0;border-radius:11px}.saved-row{display:flex;align-items:center;gap:11px;border:1px solid #e4ebe9;border-radius:11px;background:#fff;padding:11px 13px;cursor:pointer;text-align:left}.saved-row:hover{border-color:#7fb1aa;background:#fbfdfc}.saved-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:8px;background:#e8f1ff;color:#4a75bd;font-size:15px}.saved-info{flex:1;display:grid;gap:2px}.saved-info strong{font-size:12px;color:#21474b}.saved-info small{font-size:10px;color:#93a2a3}.saved-open{font-size:10px;font-weight:700;color:#2c6f6b}.sheet-enter-active,.sheet-leave-active{transition:opacity .2s ease}.sheet-enter-active .sheet,.sheet-leave-active .sheet{transition:transform .2s ease}.sheet-enter-from,.sheet-leave-to{opacity:0}.sheet-enter-from .sheet,.sheet-leave-to .sheet{transform:translateY(14px) scale(.98)}
.preview-title{display:flex;align-items:center;gap:8px}.preview-title .toolbar-trigger{width:auto!important;height:30px!important;margin-left:8px;padding:0 11px!important;border:1px solid #b8d4cf!important;background:#edf7f4!important;color:#176566!important;border-radius:8px;font-size:10px!important;font-weight:700;display:flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(26,93,88,.08)}.preview-title .toolbar-trigger b{font-size:15px}.preview-title .toolbar-trigger small{font-size:8px;font-weight:500;color:#6f918d}.preview-title .toolbar-trigger:hover{background:#dff1ec!important;border-color:#82b5ac!important}.preview-title .toolbar-trigger.active{background:#176566!important;color:#fff!important;border-color:#176566!important}.preview-title .toolbar-trigger.active small{color:#bce0da}.template-grid{grid-template-columns:repeat(3,1fr)}
.connection-layer{position:absolute;inset:0;width:100%;height:100%;z-index:3;overflow:visible;pointer-events:none}.connection-line{fill:none;stroke:#397f7a;stroke-width:2;stroke-linecap:round;filter:drop-shadow(0 2px 2px rgba(38,91,85,.13));pointer-events:none}.connection-line.draft{stroke:#e16b55;stroke-dasharray:5 5;marker-end:none}.connection-hit{fill:none;stroke:transparent;stroke-width:12}.connection-layer marker path{fill:#397f7a}.connector-port{position:absolute!important;z-index:7!important;width:14px!important;height:14px!important;min-width:14px!important;border:2px solid #fff!important;border-radius:50%!important;background:#397f7a!important;padding:0!important;box-shadow:0 0 0 1px #397f7a,0 2px 5px rgba(28,72,68,.2)!important;opacity:0;transition:opacity .12s,transform .12s;cursor:crosshair!important}.canvas-component:hover .connector-port,.connector-port:active{opacity:1}.connector-port:hover{transform:scale(1.25)}.connector-port.top{left:calc(50% - 7px)!important;top:-7px!important}.connector-port.right{right:-7px!important;top:calc(50% - 7px)!important}.connector-port.bottom{left:calc(50% - 7px)!important;bottom:-7px!important}.connector-port.left{left:-7px!important;top:calc(50% - 7px)!important}.canvas-component .node-resize{position:absolute;right:-3px;bottom:-3px;width:14px;height:14px;z-index:8;cursor:nwse-resize;opacity:0;transition:opacity .12s}.canvas-component:hover .node-resize{opacity:1}.canvas-component .node-resize::after{content:'';position:absolute;right:3px;bottom:3px;width:7px;height:7px;border-right:2px solid var(--node-stroke,#4a9189);border-bottom:2px solid var(--node-stroke,#4a9189);border-bottom-right-radius:2px}.connector-port i{display:none}.canvas-component .node-remove{position:static;border:0;background:none;color:#a1afaf;padding:2px;cursor:pointer;font-size:14px}.edge-remove{position:absolute;z-index:5;width:17px;height:17px;border:1px solid #cadbd8;border-radius:50%;background:#fff;color:#75908d;font-size:12px;line-height:12px;padding:0;transform:translate(-50%,-50%);opacity:0;cursor:pointer;box-shadow:0 2px 5px rgba(28,72,68,.12)}.canvas-wrap:hover .edge-remove{opacity:.72}.edge-remove:hover{opacity:1!important;color:#d45f4b;border-color:#e7a99d}.canvas-wrap:has(.connection-line.draft){cursor:crosshair}.canvas-component:has(.connector-port:active){cursor:crosshair}.canvas-component:has(.connector-port:active) .connector-port{opacity:1}
.component-toolbar .sync-board{min-width:78px;color:#266f69;background:#eef7f5;border-color:#bcd8d3}.canvas-component .node-clone{position:static;border:0;background:none;color:#7d9693;padding:2px;cursor:pointer;font-size:12px}.canvas-component .node-clone:hover{color:#277a72}.canvas-component .node-label{flex:1;min-width:0;width:100%;border:0;background:transparent;font:inherit;color:inherit;padding:2px 5px;margin:0;border-radius:5px;outline:none;cursor:text;text-overflow:ellipsis}.canvas-component .node-label:hover{background:rgba(40,90,85,.07)}.canvas-component .node-label:focus{background:#fff;box-shadow:inset 0 0 0 1.5px var(--node-stroke,#4a9189)}.empty-canvas{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#879b99;gap:5px;pointer-events:none}.empty-canvas span{font-size:25px;color:#4f928b}.empty-canvas strong{font-size:12px;color:#466d69}.empty-canvas small{font-size:9px}.edge-controls{position:absolute;z-index:6;display:flex;align-items:center;gap:3px;transform:translate(-50%,-50%);opacity:0;transition:opacity .12s}.canvas-wrap:hover .edge-controls{opacity:.82}.edge-controls:hover{opacity:1!important}.edge-controls .edge-move,.edge-controls .edge-remove{position:static;transform:none;opacity:1;width:17px;height:17px;border:1px solid #cadbd8;border-radius:50%;background:#fff;padding:0;box-shadow:0 2px 5px rgba(28,72,68,.12);font-size:8px;line-height:12px}.edge-controls .edge-move{color:#398078;cursor:move}.edge-controls .edge-remove{color:#8a9c9a;font-size:12px;cursor:pointer}.edge-controls .edge-remove:hover{color:#d45f4b;border-color:#e7a99d}
.canvas-component.document{border-color:#4b87b8;border-radius:8px 8px 18px 8px}.canvas-component.subroutine{border-color:#7768b5;box-shadow:inset 5px 0 #eeeafd,inset -5px 0 #eeeafd,0 8px 20px rgba(31,83,77,.12)}.canvas-component.input{border-color:#a97848;transform:skew(-5deg)}.canvas-component.input>*{transform:skew(5deg)}.canvas-component.junction{width:44px;border-radius:50%;background:#245f61;color:#fff;border-color:#173f45}.canvas-component.junction>span:nth-child(2),.canvas-component.junction .drag-handle,.canvas-component.junction .node-clone{display:none}.canvas-component.group{border-style:dashed;background:rgba(255,255,255,.68);border-color:#78908d}.component-glyph.document{color:#4b87b8}.component-glyph.subroutine{color:#7768b5}.component-glyph.input{color:#a97848}.component-glyph.junction{color:#245f61}.component-glyph.group{color:#78908d}
.source-diagram-hidden{visibility:hidden}.canvas-component.junction{width:124px;border-radius:22px}
.ai-pill{font-size:7px;font-weight:800;letter-spacing:.4px;background:linear-gradient(120deg,#6a5cf6,#e6644e);color:#fff;border-radius:5px;padding:1px 4px;vertical-align:1px;margin-left:3px}.assist-panel{flex:1;min-height:0;display:flex;flex-direction:column;background:#fbfcfc}.chat-scroll{flex:1;min-height:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:12px}.chat-empty{margin:auto;text-align:center;max-width:320px;display:grid;gap:7px}.chat-empty-title{margin:0;font-size:13px;font-weight:700;color:#274b50}.chat-empty-sub{margin:0;font-size:10px;line-height:1.55;color:#90a0a1}.chat-suggest{display:grid;gap:6px;margin-top:8px}.chat-suggest button{border:1px solid #dce6e3;background:#fff;border-radius:9px;padding:8px 11px;font-size:10.5px;color:#3a565a;cursor:pointer;text-align:left}.chat-suggest button:hover{border-color:#7fb1aa;background:#f6faf9}.chat-msg{display:flex;max-width:90%}.chat-msg.user{align-self:flex-end}.chat-msg.assistant{align-self:flex-start}.bubble{padding:9px 12px;border-radius:13px;font-size:11px;line-height:1.5}.chat-msg.user .bubble{background:#176566;color:#fff;border-bottom-right-radius:4px}.chat-msg.assistant .bubble{background:#fff;border:1px solid #e3eae8;color:#2c4a4e;border-bottom-left-radius:4px}.bubble p{margin:0}.chat-code{margin-top:8px;border:1px solid #e6ece9;border-radius:9px;overflow:hidden;background:#fbfcfc}.chat-code pre{margin:0;padding:10px;font:10px/1.55 'DM Mono',monospace;color:#33545a;white-space:pre-wrap;max-height:180px;overflow:auto}.insert-btn{width:100%;border:0;border-top:1px solid #e6ece9;background:#eef6f3;color:#1c6562;font-size:10px;font-weight:700;padding:8px;cursor:pointer}.insert-btn:hover{background:#e3f0ec}.thinking{display:flex;gap:4px}.thinking span{width:6px;height:6px;border-radius:50%;background:#9fb3b1;animation:blink 1.1s infinite both}.thinking span:nth-child(2){animation-delay:.2s}.thinking span:nth-child(3){animation-delay:.4s}@keyframes blink{0%,80%,100%{opacity:.25}40%{opacity:1}}.chat-input{flex:0 0 auto;display:flex;gap:8px;padding:11px;border-top:1px solid #e4ebe9;background:#fff}.chat-input input{flex:1;border:1px solid #dae4e2;border-radius:9px;padding:9px 11px;font-size:11px;outline:0;color:#2c4a4e}.chat-input input:focus{border-color:#7fb1aa}.chat-input button{border:0;background:#176566;color:#fff;border-radius:9px;padding:0 15px;font-size:11px;font-weight:700;cursor:pointer}.chat-input button:disabled{opacity:.4;cursor:default}
@media(max-width:900px){.sidebar{width:74px;flex-basis:74px;padding:27px 11px}.brand>span:last-child,.nav-item span:last-child,.library,.upgrade-card,.profile>span:not(.avatar){display:none}.brand{padding-left:12px}.nav-item{justify-content:center;padding:0}.studio{grid-template-columns:1fr;overflow:auto}.pane{min-height:430px}.workspace{height:auto;min-height:100vh}.component-toolbar{overflow-x:auto}.toolbar-label{display:none}.template-grid{grid-template-columns:1fr 1fr}}
@media(max-width:620px){.sidebar{display:none}.studio{padding:9px}.topbar{padding:0 12px}.mode-select,.icon-button{display:none}.studio{display:flex;flex-direction:column}.share-button{padding:0 10px}.document-title p{max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.integration-hub{display:grid;gap:12px}.integration-tools{display:flex;gap:8px;align-items:center;position:sticky;top:-22px;background:#fff;padding:4px 0 10px;z-index:2}.integration-tools input{flex:1;min-width:180px;height:36px;border:1px solid #d8e3e0;border-radius:9px;padding:0 11px;font-size:10px;outline:none}.integration-tools input:focus{border-color:#73aaa2;box-shadow:0 0 0 3px #e7f3f0}.integration-tools select{height:36px;max-width:180px;border:1px solid #d8e3e0;border-radius:9px;background:#fff;padding:0 8px;font-size:10px}.integration-tools a{font-size:9px;font-weight:700;color:#2b756f;text-decoration:none}.integration-summary{font-size:10px;color:#8a9b9c}.integration-summary strong{font-size:15px;color:#204c50;margin-right:3px}.integration-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.integration-card{min-width:0;display:flex;align-items:center;gap:9px;border:1px solid #e0e9e7;border-radius:10px;background:#fbfdfc;padding:9px;text-decoration:none;color:#244d50;transition:transform .15s,border-color .15s}.integration-card:hover{transform:translateY(-1px);border-color:#7fb1aa}.integration-logo{flex:0 0 30px;height:30px;border-radius:8px;background:#e6f2ef;color:#21706b;display:grid;place-items:center;font-size:11px;font-weight:800}.integration-card>span:nth-child(2){min-width:0;display:grid;gap:2px}.integration-card strong{font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.integration-card small{font-size:7px;color:#92a2a3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.integration-card em{margin-left:auto;background:#e1f3e9;color:#287d58;border-radius:8px;padding:2px 5px;font-size:7px;font-style:normal;font-weight:700}.integration-card b{font-size:9px;color:#9ba9aa}.integration-state{padding:30px;text-align:center;border:1px dashed #d8e3e0;border-radius:11px;color:#819493;font-size:10px}.integration-state.error{color:#a45245}.integration-state button{border:0;background:none;color:#26776f;text-decoration:underline;cursor:pointer}.sheet:has(.integration-hub){width:min(980px,100%)}
@media(max-width:760px){.integration-grid{grid-template-columns:1fr 1fr}.integration-tools{flex-wrap:wrap}.integration-tools input{flex-basis:100%}}
.file-input{display:none}.top-text-button{height:34px;border:1px solid #dae4e2;border-radius:8px;background:#fff;padding:0 10px;font-size:9px;font-weight:700;color:#527075;cursor:pointer}.top-text-button:hover{background:#f4f8f7}.export-menu{position:relative}.export-menu .share-button b{margin-left:3px}.export-popover{position:absolute;z-index:30;right:0;top:41px;width:210px;background:#fff;border:1px solid #dce6e3;border-radius:12px;padding:6px;box-shadow:0 18px 45px rgba(22,57,54,.2);display:grid}.export-popover button{border:0;background:transparent;border-radius:8px;padding:8px;display:grid;grid-template-columns:28px 1fr;grid-template-rows:1fr 1fr;text-align:left;cursor:pointer}.export-popover button:hover{background:#f0f7f5}.export-popover button>span{grid-row:1/3;display:grid;place-items:center;width:24px;height:24px;border-radius:6px;background:#e8f3f0;color:#28766f}.export-popover strong{font-size:9px}.export-popover small{font-size:7px;color:#92a1a2}.history-block{display:grid;gap:5px;margin-top:10px;border-top:1px solid #e6ecea;padding-top:13px}.history-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:3px}.history-title strong{font-size:10px}.history-title span{font-size:8px;color:#95a4a5}.history-row{display:grid;grid-template-columns:130px 1fr auto;gap:8px;align-items:center;border:0;border-radius:8px;background:#f7faf9;padding:8px;text-align:left;cursor:pointer}.history-row:hover{background:#edf5f3}.history-row span{font-size:8px;color:#5d777a}.history-row small{font:8px 'DM Mono',monospace;color:#8b9b9d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.history-row b{font-size:8px;color:#28766f}
.topbar{position:relative;z-index:40;overflow:visible}.studio{position:relative;z-index:1}.export-menu{z-index:45}.export-menu .share-button{min-width:104px;display:flex;align-items:center;justify-content:center;gap:5px}.export-menu .share-button b{display:inline-flex;align-items:center;transition:transform .15s ease}.export-menu .share-button b svg{display:block}.export-menu .share-button b.open{transform:rotate(180deg)}.export-popover{z-index:100;transform-origin:top right;animation:export-in .14s ease-out}@keyframes export-in{from{opacity:0;transform:translateY(-5px) scale(.97)}to{opacity:1;transform:none}}
.canvas-wrap{background:var(--canvas-bg,#fafcfb)}.canvas-component{background:linear-gradient(145deg,var(--canvas-bg,#fff),var(--node-fill,#f0f8f6));border-color:var(--node-stroke,#4a9189);color:var(--node-text,#234d50)}.connection-line{stroke:var(--edge-stroke,#397f7a)}.connection-layer marker path{fill:var(--edge-stroke,#397f7a)}.connector-port{background:var(--node-stroke,#397f7a)!important;box-shadow:0 0 0 1px var(--node-stroke,#397f7a),0 2px 5px rgba(28,72,68,.2)!important}
.template-tools{grid-column:1/-1;display:flex;align-items:center;gap:10px;position:sticky;top:-22px;z-index:4;background:#fff;padding:3px 0 10px}.template-tools input{flex:1;height:36px;border:1px solid #d8e3e0;border-radius:9px;padding:0 11px;font-size:10px;outline:none}.template-tools input:focus{border-color:#73aaa2;box-shadow:0 0 0 3px #e7f3f0}.template-tools span{font-size:9px;color:#819493;font-weight:700;white-space:nowrap}
.canvas-wrap.hand-drawn .canvas-component{border-style:dashed;border-width:2px;transform:rotate(-.35deg);border-radius:12px 8px 13px 9px}.canvas-wrap.hand-drawn .canvas-component:nth-of-type(even){transform:rotate(.45deg)}.canvas-wrap.hand-drawn .connection-line{stroke-dasharray:2 1;filter:url(#none)}
</style>
