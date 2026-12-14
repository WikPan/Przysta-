import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/client', chunkSizeWarningLimit: 1000 },
  server: {
    proxy: {
      '/socket.io': { target: 'http://127.0.0.1:3210', ws: true },
      '/api': 'http://127.0.0.1:3210',
      '/assets/maps': 'http://127.0.0.1:3210',
    },
  },
});
