import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({define:{'process.env.NODE_ENV':'"production"'},plugins:[react()],build:{outDir:'dist/offline',lib:{entry:'src/client/offline-main.tsx',name:'PrzystanLocal',cssFileName:'offline',formats:['iife'],fileName:()=> 'offline.js'},cssCodeSplit:false,rollupOptions:{output:{assetFileNames:'offline.[ext]'}},chunkSizeWarningLimit:1000}});
