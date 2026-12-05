import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// In `npm run dev` there is no server rendering: fill the placeholders the server fills in production.
const devHtml: Plugin = {
  name: 'kezin-dev-html',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace('<!--app-lang-->', 'ru').replace('<!--app-head-->', '<title>Kezin</title>'),
};

// In development, requests to /v1/... are forwarded to the backend (kezin-back, FastAPI).
// Change VITE_API_PROXY_TARGET in .env.local if the backend runs on another address.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_PROXY_TARGET || 'http://localhost:8000';

  return {
    plugins: [react(), devHtml],
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    server: {
      port: 5173,
      open: true,
      proxy: {
        '/v1': { target, changeOrigin: true },
      },
    },
  };
});
