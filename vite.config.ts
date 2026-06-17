import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@tauri-apps/plugin-sql': path.resolve(__dirname, './src/db/tauriShim.ts'),
        '@tauri-apps/api/core': path.resolve(__dirname, './src/db/tauriShim.ts'),
      },
    },
    build: {
      rollupOptions: {
        external: [
          '@tauri-apps/plugin-sql',
          '@tauri-apps/api/core'
        ],
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
