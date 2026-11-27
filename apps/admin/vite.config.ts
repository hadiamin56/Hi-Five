import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/admin/', plugins: [react(), tailwind()],
  build: { sourcemap: true, target: 'es2022', rollupOptions: { output: { manualChunks: { firebase: ['firebase/app', 'firebase/auth'], query: ['@tanstack/react-query'], react: ['react', 'react-dom', 'react-router-dom'] } } } },
  server: { port: 5173, proxy: { '/media': 'http://localhost:4321' } },
});
