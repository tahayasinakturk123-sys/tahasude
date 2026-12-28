import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const singleBundle = process.env.VITE_SINGLE_BUNDLE === '1';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: singleBundle
      ? { output: { inlineDynamicImports: true } }
      : {
          output: {
            manualChunks: {
              'vendor-react': ['react', 'react-dom'],
              'vendor-supabase': ['@supabase/supabase-js'],
              'vendor-icons': ['lucide-react'],
            },
          },
        },
  },
});
