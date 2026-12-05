/**
 * অ্যাপ বুটস্ট্র্যাপ — DOM প্রস্তুত হলে অ্যাপ চালু ও PWA রেজিস্টার।
 */

import { initApp } from './ui/app.js';
import { APP } from './core/config.js';

function bootstrap() {
  document.title = `${APP.name} — বাংলা ও আন্তর্জাতিক লাইভ টিভি`;
  initApp();
  registerServiceWorker();
}

/** সার্ভিস ওয়ার্কার (অফলাইন শেল) */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!window.location.protocol.startsWith('http')) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((error) => {
      console.warn('[sw] রেজিস্ট্রেশন ব্যর্থ', error);
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
