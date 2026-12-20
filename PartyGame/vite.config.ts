import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The page's source lives in game/; .env stays at the top level.
  root: 'game',
  envDir: '..',
  base: './',
  server: { port: 5175, strictPort: true },
  build: {
    outDir: '../../party',
    emptyOutDir: true,
    rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom/client'], network: ['socket.io-client'] } } },
  },
});
