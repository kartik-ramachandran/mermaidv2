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
    theme?: Theme;
  }>(),
  { mode: 'local', apiBase: 'http://localhost:5080', zoom: 100, layout: 'auto' },
);
const svg = ref('');
const error = ref('');

function layoutEngine(): LayoutEngine | undefined {
  if (props.layout === 'layered') return new LayeredLayout();
  if (props.layout === 'elk') return new ElkLayout();
  return undefined; // 'auto' -> plugin's preferredLayout, else engine default
}

async function update() {
  error.value = '';
  try {
    svg.value =
      props.mode === 'service'
        ? await viaService(props.code)
        : await renderLocal(props.code, { layout: layoutEngine(), theme: props.theme ?? modernTheme });
  } catch (e) {
    error.value = (e as Error).message;
    svg.value = '';
  }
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
defineExpose({ downloadSvg, downloadPng, getSvg });
watch(() => [props.code, props.mode, props.layout, props.theme], update, { immediate: true });
</script>

<template>
  <div class="m2-diagram">
    <div v-if="error" class="m2-error"><strong>Couldn’t render this diagram</strong><span>{{ error }}</span></div>
    <div v-else class="m2-svg" :style="{ transform: `scale(${zoom / 100})` }" v-html="svg" />
  </div>
</template>

<style scoped>
.m2-diagram{position:relative;z-index:1;flex:1;display:flex;align-items:center;justify-content:center;overflow:auto;padding:46px;min-width:0}.m2-svg{transform-origin:center;transition:transform .2s ease;filter:drop-shadow(0 18px 28px rgba(28,72,68,.1))}.m2-svg :deep(svg){display:block;border-radius:14px;max-width:none}.m2-svg :deep(svg>rect){rx:14px}.m2-svg :deep(g rect){filter:drop-shadow(0 3px 5px rgba(53,72,110,.1))}.m2-svg :deep(text){font-weight:500;letter-spacing:-.1px}.m2-svg :deep(path){stroke-linecap:round;stroke-linejoin:round}.m2-error{max-width:420px;color:#a8493c;background:#fff6f3;border:1px solid #f1c8c0;border-radius:10px;padding:16px;font:11px/1.5 'DM Mono',monospace;display:grid;gap:5px}.m2-error strong{font-family:'Manrope',sans-serif;font-size:12px}.m2-error span{white-space:pre-wrap;opacity:.8}
</style>
