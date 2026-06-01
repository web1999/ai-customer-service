import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, 'src/main.ts'),
      name: 'AiCustomerWidget',
      formats: ['iife'],
      fileName: () => 'ai-customer-widget.iife.js'
    }
  }
});
