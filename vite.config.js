export default {
  base: './',
  server: { port: 5180, fs: { strict: false } },
  optimizeDeps: { exclude: ['madness-engine'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 12000, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
};
