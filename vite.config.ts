import { defineConfig } from 'vite';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  server: {
    port: 3999,
    proxy: {
      // dev-mode proxy: the API lives on the Hono server (npm run start)
      '/api': 'http://127.0.0.1:3999',
    },
  },
  plugins: [viteReact(), tailwindcss()],
});
