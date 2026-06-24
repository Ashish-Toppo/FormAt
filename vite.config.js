import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'FormAt',
      // The proper extensions will be added
      fileName: (format) => {
        if (format === 'es') return 'format.esm.js';
        if (format === 'umd') return 'format.min.js';
        return `format.${format}.js`;
      },
      formats: ['es', 'umd', 'cjs']
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') return 'format.css';
          return assetInfo.name;
        }
      }
    }
  },
  test: {
    environment: 'jsdom'
  }
});
