// Builds the offline showcase (game/showcase) into build/showcase. The real screens run against
// mock-net.ts instead of src/net.ts and replay recordings from public/data.
import { defineConfig, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
const realNet = normalizePath(resolve(here, '../src/net.ts'));
const mockNet = normalizePath(resolve(here, 'mock-net.ts'));

export default defineConfig({
  root: here,
  base: './',
  plugins: [
    react(),
    {
      name: 'showcase-mock-net',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (!importer || !/(^|\/)net$/.test(source)) return null;
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        return r && normalizePath(r.id) === realNet ? mockNet : null;
      },
    },
  ],
  build: { outDir: resolve(here, '../../build/showcase'), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
