import { defineConfig } from 'vite';
import { cpSync, mkdirSync } from 'node:fs';

/** বিল্ডের পর vendor/ (hls.js) কে dist-এ কপি করে */
function copyVendor() {
  return {
    name: 'copy-vendor',
    closeBundle() {
      mkdirSync('dist/vendor', { recursive: true });
      cpSync('vendor', 'dist/vendor', { recursive: true });
    },
  };
}

/**
 * ডেভেলপমেন্ট ও অপশনাল প্রোডাকশন বিল্ডের জন্য Vite কনফিগ।
 *
 * লাইভ সাইটটি GitHub Pages-এ সরাসরি `index.html` + `src/` থেকে চলে
 * (কোনো বিল্ড ছাড়াই), তাই base রিলেটিভ রাখা হয়েছে।
 */
export default defineConfig({
  base: './',
  plugins: [copyVendor()],
  server: {
    host: '0.0.0.0',
    port: 8080,
    // প্রিভিউ প্রোক্সি হোস্ট ও লোকাল ডোমেইন — দুটোই অনুমতি দিন
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 8080,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
