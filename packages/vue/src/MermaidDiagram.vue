<script setup lang="ts">
import { ref, watch } from 'vue';
import { render as renderLocal, LayeredLayout, ElkLayout, type LayoutEngine, type Theme } from '@mermaid2/core';

const modernTheme: Theme = {
  background: '#ffffff', nodeFill: '#f2f7ff', nodeStroke: '#5b6df6', nodeText: '#20304f',
  edgeStroke: '#71849d', edgeText: '#40526b', fontFamily: 'Manrope, ui-sans-serif, system-ui, sans-serif',
  fontSize: 13, strokeWidth: 1.5, cornerRadius: 10,
};

const props = withDefaults(
  defineProps<{
    code: string;
    mode?: 'local' | 'service';
    apiBase?: string;
    zoom?: number;
    layout?: 'auto' | 'layered' | 'elk';
    look?: 'classic' | 'handDrawn';
    theme?: Theme;
  }>(),
  { mode: 'local', apiBase: 'http://localhost:5080', zoom: 100, layout: 'auto', look: 'classic' },
);
const svg = ref('');
const error = ref('');
let renderId = 0;

function layoutEngine(): LayoutEngine | undefined {
  if (props.layout === 'layered') return new LayeredLayout();
  if (props.layout === 'elk') return new ElkLayout();
  return undefined; // 'auto' -> plugin's preferredLayout, else engine default
}

async function update() {
  error.value = '';
  try {
    if (props.mode === 'service') {
      try { svg.value = await viaService(props.code); }
      catch { svg.value = await renderOfficial(props.code, props.theme ?? modernTheme); }
    } else {
      try {
        svg.value = await renderLocal(props.code, { layout: layoutEngine(), theme: props.theme ?? modernTheme });
      } catch {
        svg.value = await renderOfficial(props.code, props.theme ?? modernTheme);
      }
    }
  } catch (e) {
    error.value = (e as Error).message;
    svg.value = '';
  }
}
async function renderOfficial(code: string, theme: Theme) {
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    look: props.look,
    themeVariables: {
      background: theme.background, primaryColor: theme.nodeFill, primaryBorderColor: theme.nodeStroke,
      primaryTextColor: theme.nodeText, lineColor: theme.edgeStroke, secondaryColor: theme.nodeFill,
      tertiaryColor: theme.background, fontFamily: theme.fontFamily, fontSize: `${theme.fontSize}px`,
    },
  });
  const result = await mermaid.render(`mermaid-v2-${++renderId}`, normalizeCompatibilitySyntax(code));
  return result.svg;
}
function normalizeCompatibilitySyntax(code: string) {
  if (/^\s*swimlane\b/.test(code)) return code.replace(/^\s*swimlane\s+/, 'flowchart ');
  if (/^\s*cynefin(?:-beta)?\b/.test(code)) {
    const domains = new Set(['complex', 'complicated', 'clear', 'chaotic', 'confusion']);
    const output = ['flowchart TB']; let domain = ''; let index = 0;
    for (const raw of code.split('\n').slice(1)) {
      const value = raw.trim();
      if (!value || value.startsWith('title ')) continue;
      if (domains.has(value)) { if (domain) output.push('end'); domain = value; output.push(`subgraph ${domain}[${domain[0].toUpperCase() + domain.slice(1)}]`); continue; }
      if (domain) output.push(`cy${index++}[${JSON.stringify(value.replace(/^"|"$/g, ''))}]`);
    }
    if (domain) output.push('end');
    return output.join('\n');
  }
  if (/^\s*treeView(?:-beta)?\b/.test(code)) {
    const output = ['flowchart TB']; const stack: string[] = []; let index = 0;
    for (const raw of code.split('\n').slice(1)) {
      if (!raw.trim()) continue;
      const marker = Math.max(raw.lastIndexOf('├'), raw.lastIndexOf('└'));
      const depth = marker < 0 ? 0 : Math.floor(marker / 4);
      const label = raw.slice(marker < 0 ? 0 : marker + 3).trim();
      const id = `tree${index++}`; output.push(`${id}[${JSON.stringify(label)}]`);
      if (depth > 0 && stack[depth - 1]) output.push(`${stack[depth - 1]} --> ${id}`);
      stack[depth] = id; stack.length = depth + 1;
    }
    return output.join('\n');
  }
  if (/^\s*venn(?:-beta)?\b/.test(code)) {
    const out = ['flowchart LR']; let u = 0;
    for (const raw of code.split('\n').slice(1)) {
      const line = raw.trim();
      if (!line || line.startsWith('title')) continue;
      const set = /^set\s+(\w+)/.exec(line);
      if (set) { out.push(`${set[1]}((${set[1]}))`); continue; }
      const union = /^union\s+([\w,]+)\s*\[?"?([^\]"]*)"?\]?/.exec(line);
      if (union) { const id = `u${u++}`; out.push(`${id}([${JSON.stringify(union[2] || 'Union')}])`); for (const m of union[1].split(',')) out.push(`${m.trim()} --> ${id}`); }
    }
    return out.join('\n');
  }
  if (/^\s*ishikawa(?:-beta)?\b/.test(code)) {
    const out = ['flowchart LR']; let effectId = ''; let cat = ''; let ci = 0; let li = 0;
    for (const raw of code.split('\n').slice(1)) {
      if (!raw.trim()) continue;
      const depth = Math.floor((raw.length - raw.trimStart().length) / 2);
      const label = raw.trim();
      if (depth === 0 || !effectId) { effectId = 'effect'; out.push(`effect[${JSON.stringify(label)}]`); }
      else if (depth === 1) { cat = `c${ci++}`; out.push(`${cat}[${JSON.stringify(label)}]`, `${cat} --> ${effectId}`); }
      else { const leaf = `l${li++}`; out.push(`${leaf}[${JSON.stringify(label)}]`); if (cat) out.push(`${leaf} --> ${cat}`); }
    }
    return out.join('\n');
  }
  if (/^\s*wardley(?:-beta)?\b/.test(code)) {
    const out = ['flowchart TB']; const id = (s: string) => s.trim().replace(/\s+/g, '_');
    for (const raw of code.split('\n').slice(1)) {
      const line = raw.trim();
      if (!line || line.startsWith('title')) continue;
      const node = /^(?:anchor|component)\s+([\w ]+?)\s*\[/.exec(line);
      if (node) { out.push(`${id(node[1])}[${JSON.stringify(node[1].trim())}]`); continue; }
      const edge = /^([\w ]+?)\s*->\s*([\w ]+)$/.exec(line);
      if (edge) out.push(`${id(edge[1])} --> ${id(edge[2])}`);
    }
    return out.join('\n');
  }
  if (!/^\s*zenuml\b/.test(code)) return code;
  const lines = code.split('\n').slice(1);
  const participants: string[] = [];
  const messages: string[] = [];
  let title = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('title ')) { title = line.slice(6); continue; }
    const actor = /^@\w+\s+(\w+)/.exec(line);
    if (actor) { participants.push(`participant ${actor[1]}`); continue; }
    const message = /^(\w+)->(\w+):\s*(.+)$/.exec(line);
    if (message) messages.push(`${message[1]}->>${message[2]}: ${message[3]}`);
  }
  return ['sequenceDiagram', ...(title ? [`title ${title}`] : []), ...participants, ...messages].join('\n');
}
async function viaService(code: string) {
  const res = await fetch(`${props.apiBase}/api/diagrams/render`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: code }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `Render failed (${res.status})`);
  return data.svg as string;
}
function downloadSvg() {
  if (!svg.value) return;
  const url = URL.createObjectURL(new Blob([svg.value], { type: 'image/svg+xml' }));
  const link = document.createElement('a'); link.href = url; link.download = 'mermaid-diagram.svg'; link.click(); URL.revokeObjectURL(url);
}
function getSvg() { return svg.value; }
async function downloadPng() {
  if (!svg.value) return;
  const source = URL.createObjectURL(new Blob([svg.value], { type: 'image/svg+xml' }));
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = reject; image.src = source; });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, image.naturalWidth * 2); canvas.height = Math.max(1, image.naturalHeight * 2);
  const context = canvas.getContext('2d')!; context.scale(2, 2); context.drawImage(image, 0, 0);
  URL.revokeObjectURL(source);
  const link = document.createElement('a'); link.download = 'mermaid-diagram.png'; link.href = canvas.toDataURL('image/png'); link.click();
}
const emit = defineEmits<{ drilldown: [target: string] }>();
function onSvgClick(event: MouseEvent) {
  const el = (event.target as HTMLElement | null)?.closest?.('[data-drill]');
  const target = el?.getAttribute('data-drill');
  if (target) emit('drilldown', target);
}

defineExpose({ downloadSvg, downloadPng, getSvg, normalizeCompatibilitySyntax });
watch(() => [props.code, props.mode, props.layout, props.theme, props.look], update, { immediate: true });
</script>

<template>
  <div class="m2-diagram">
    <div v-if="error" class="m2-error"><strong>Couldn’t render this diagram</strong><span>{{ error }}</span></div>
    <div v-else class="m2-svg" :style="{ transform: `scale(${zoom / 100})` }" v-html="svg" @click="onSvgClick" />
  </div>
</template>

<style scoped>
.m2-diagram{position:relative;z-index:1;flex:1;display:flex;align-items:center;justify-content:center;overflow:auto;padding:46px;min-width:0}.m2-svg{transform-origin:center;transition:transform .2s ease;filter:drop-shadow(0 18px 28px rgba(28,72,68,.1))}.m2-svg :deep(svg){display:block;border-radius:14px;max-width:none}.m2-svg :deep(svg>rect){rx:14px}.m2-svg :deep(g rect){filter:drop-shadow(0 3px 5px rgba(53,72,110,.1))}.m2-svg :deep(text){font-weight:500;letter-spacing:-.1px}.m2-svg :deep(path){stroke-linecap:round;stroke-linejoin:round}.m2-error{max-width:420px;color:#a8493c;background:#fff6f3;border:1px solid #f1c8c0;border-radius:10px;padding:16px;font:11px/1.5 'DM Mono',monospace;display:grid;gap:5px}.m2-error strong{font-family:'Manrope',sans-serif;font-size:12px}.m2-error span{white-space:pre-wrap;opacity:.8}
</style>
