import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development every /v1/... request is proxied to the backend, so the browser
// never makes a cross-origin call and CORS settings on the backend do not matter.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_DEV_PROXY_TARGET || 'https://dev-api.bakberdi.dev';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/v1': { target, changeOrigin: true, secure: true },
      },
    },
  };
});
