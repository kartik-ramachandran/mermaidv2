import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  server: { port: 5175, strictPort: true },
  // Pre-bundle mermaid up front. It's loaded lazily via import('mermaid') for the
  // official-fallback diagrams; without this, Vite re-optimizes deps mid-session and
  // the in-flight dynamic import 404s ("Failed to fetch dynamically imported module").
  optimizeDeps: { include: ['mermaid'] },
});
