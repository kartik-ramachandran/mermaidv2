import { createServer } from 'node:http';
import { createEngine } from '@mermaid2/core';
import { aiGenerate, aiStatus, extractMermaid } from './ai.js';

/**
 * Tiny dependency-free HTTP render service (Node's built-in http — no Express,
 * so `pnpm install` pulls almost nothing for the slice). Swap for Fastify when
 * you need real routing/validation/metrics.
 *
 * Contract:
 *   POST /render  { "text": "flowchart TD\n A --> B" }  ->  { "svg": "<svg .../>" }  (default port 5191)
 *   GET  /health                                        ->  { "ok": true }
 *
 * This process is the seam between the TS engine and the .NET tier. It is the
 * ONLY place that runs the engine; .NET never embeds JS.
 */
const engine = createEngine();
const PORT = Number(process.env.PORT ?? 5191);

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');

  if (req.method === 'OPTIONS') return end(res, 204, '');

  if (req.method === 'GET' && req.url === '/health') {
    return json(res, 200, { ok: true, diagrams: engine.registry.list(), ai: aiStatus() });
  }

  if (req.method === 'GET' && req.url === '/capabilities') {
    return json(res, 200, {
      diagrams: engine.registry.list(),
      formats: ['svg', 'png', 'markdown', 'mmd'],
      layouts: ['auto', 'layered', 'elk'],
      ai: aiStatus(),
      endpoints: ['/render', '/validate', '/ai/generate'],
    });
  }

  if (req.method === 'POST' && req.url === '/validate') {
    try {
      const { text } = await readJson(req);
      if (typeof text !== 'string' || !text.trim()) return json(res, 400, { valid: false, error: 'text is required' });
      const positioned = await engine.toPositioned(text);
      return json(res, 200, { valid: true, type: positioned.type, nodes: positioned.nodes.length, edges: positioned.edges.length });
    } catch (err) {
      return json(res, 200, { valid: false, error: (err as Error).message });
    }
  }

  // AI assist: NL -> Mermaid. The model only PROPOSES text; we validate/render it
  // through the deterministic engine so the IR stays the source of truth.
  if (req.method === 'POST' && req.url === '/ai/generate') {
    const { prompt, currentCode, provider } = await readJson(req);
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return json(res, 400, { error: 'Body must be { prompt: string }' });
    }
    let raw: string;
    try {
      // `provider` is the optional per-user override from the Config tab; the
      // backend env (incl. a self-hosted API key) is used for any omitted field.
      raw = await aiGenerate(prompt, currentCode, provider);
    } catch (err) {
      return json(res, 502, {
        error: (err as Error).message,
        hint: 'Set AI_BASE_URL / AI_MODEL / AI_API_KEY, run Ollama locally, or start with AI_MOCK=1.',
      });
    }
    const code = extractMermaid(raw);
    try {
      const svg = await engine.render(code); // validate + render in one step
      return json(res, 200, { code, valid: true, svg });
    } catch (err) {
      return json(res, 200, { code, valid: false, error: (err as Error).message });
    }
  }

  if (req.method === 'POST' && req.url === '/render') {
    try {
      const { text, theme } = await readJson(req);
      if (typeof text !== 'string' || !text.trim()) {
        return json(res, 400, { error: 'Body must be { text: string }' });
      }
      const svg = await engine.render(text, { theme });
      return json(res, 200, { svg });
    } catch (err) {
      return json(res, 422, { error: (err as Error).message });
    }
  }

  return json(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`[render-service] listening on http://localhost:${PORT}`);
});

function readJson(req: import('node:http').IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function json(res: import('node:http').ServerResponse, status: number, payload: unknown): void {
  end(res, status, JSON.stringify(payload), 'application/json');
}

function end(
  res: import('node:http').ServerResponse,
  status: number,
  body: string,
  contentType = 'text/plain',
): void {
  res.writeHead(status, { 'content-type': contentType });
  res.end(body);
}
