import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendPort = process.env.VITE_BACKEND_PORT || 3001;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/api': `http://localhost:${backendPort}`,
      '/sync': {
        target: `ws://localhost:${backendPort}`,
        ws: true,
      },
    },
  },
});
