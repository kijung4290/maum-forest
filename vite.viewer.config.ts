import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * Builds the standalone offline HTML viewer bundle (exact same React + Three.js 3D paper-clay
 * village, GenogramCanvas, EcomapCanvas, simulation, and dialogues as the desktop app!)
 * in IIFE format so it works 100% offline on file:// URLs in any browser.
 */
export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist-viewer',
    emptyOutDir: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1500,
    lib: {
      entry: path.resolve(__dirname, 'src/viewerMain.tsx'),
      name: 'MaumForestViewer',
      formats: ['iife'],
      fileName: () => 'viewer.iife.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'viewer.[ext]',
      },
    },
  },
});
