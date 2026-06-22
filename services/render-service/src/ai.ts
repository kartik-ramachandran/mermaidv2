/**
 * Provider-agnostic AI assist.
 *
 * Talks the OpenAI-compatible Chat Completions API (`POST {baseUrl}/chat/completions`),
 * which is spoken by OpenAI, OpenRouter, LM Studio, vLLM, and **Ollama**. Point it
 * anywhere via env — no provider is hard-coded, and nothing here is Anthropic-specific:
 *
 *   Ollama (local, no key):   AI_BASE_URL=http://localhost:11434/v1   AI_MODEL=llama3.1
 *   OpenAI:                   AI_BASE_URL=https://api.openai.com/v1    AI_MODEL=gpt-4o-mini   AI_API_KEY=sk-...
 *   OpenRouter:               AI_BASE_URL=https://openrouter.ai/api/v1 AI_MODEL=...            AI_API_KEY=...
 *   Offline demo:             AI_MOCK=1   (deterministic stub, no network)
 *
 * The model only ever PROPOSES Mermaid text; the engine remains the source of truth
 * (the caller validates/renders the output through @mermaid2/core).
 */
export const aiConfig = {
  baseUrl: process.env.AI_BASE_URL ?? 'http://localhost:11434/v1',
  apiKey: process.env.AI_API_KEY ?? '',
  model: process.env.AI_MODEL ?? 'llama3.1',
  mock: process.env.AI_MOCK === '1',
};

/** Per-request override sent from the Config tab. Any field omitted falls back to env. */
export interface AiOverride {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

/**
 * Effective config for a request: UI override wins per-field, otherwise the
 * backend env value. Crucially the API key falls back to the backend's env key,
 * so a self-hosted deployment can hold the secret and the UI need not send one.
 */
function resolve(override?: AiOverride) {
  const baseUrl = override?.baseUrl?.trim() || aiConfig.baseUrl;
  const model = override?.model?.trim() || aiConfig.model;
  const apiKey = override?.apiKey?.trim() || aiConfig.apiKey;
  // An explicit UI base URL means "go live" even if the backend defaulted to mock.
  const mock = aiConfig.mock && !override?.baseUrl?.trim();
  return { baseUrl, model, apiKey, mock };
}

export function aiStatus() {
  return {
    mode: aiConfig.mock ? 'mock' : 'live',
    baseUrl: aiConfig.mock ? null : aiConfig.baseUrl,
    model: aiConfig.mock ? 'mock' : aiConfig.model,
    keyConfigured: Boolean(aiConfig.apiKey),
  };
}

const SYSTEM_PROMPT = [
  'You are a diagramming assistant for "Mermaid v2".',
  'Convert the user request into ONE Mermaid diagram.',
  'Supported syntax:',
  '  flowchart TD|LR with nodes A[Rectangle], B(Rounded), C{Decision} and edges A --> B, A -->|label| B',
  '  sequenceDiagram with: participant X as Name / A->>B: message / B-->>A: reply',
  'Output ONLY the diagram inside a single ```mermaid fenced code block. No explanation.',
].join('\n');

export async function aiGenerate(prompt: string, currentCode?: string, override?: AiOverride): Promise<string> {
  const cfg = resolve(override);
  if (cfg.mock) return mockDiagram(prompt);

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...(currentCode?.trim()
      ? [{ role: 'user', content: `Current diagram:\n\`\`\`mermaid\n${currentCode}\n\`\`\`` }]
      : []),
    { role: 'user', content: prompt },
  ];

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}),
    },
    body: JSON.stringify({ model: cfg.model, temperature: 0.2, messages }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`AI provider responded ${res.status}. ${detail}`.slice(0, 300));
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? '';
}

/** Pull the diagram out of a ```mermaid fence (or fall back to the raw text). */
export function extractMermaid(text: string): string {
  const fenced = /```(?:mermaid)?\s*([\s\S]*?)```/i.exec(text);
  return (fenced ? fenced[1] : text).trim();
}

/** Deterministic offline stub so the full chat -> validate -> render flow is demoable without a provider. */
function mockDiagram(prompt: string): string {
  const steps = prompt
    .split(/[\s,.]+/)
    .filter((w) => w.length > 2)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const labels = steps.length ? steps : ['Start', 'Work', 'Done'];
  const ids = labels.map((_, i) => `n${i + 1}`);
  const lines = ['flowchart TD'];
  lines.push(`  ${ids[0]}[${labels[0]}] --> ${ids[1]}{${labels[1]}}`);
  if (ids[2]) lines.push(`  ${ids[1]} -->|next| ${ids[2]}(${labels[2]})`);
  return '```mermaid\n' + lines.join('\n') + '\n```';
}
