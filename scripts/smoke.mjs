/**
 * স্মোক টেস্ট — jsdom-এ পুরো অ্যাপ চালিয়ে মূল ফিচার যাচাই করে।
 * চালান: node scripts/smoke.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const dom = new JSDOM(html, {
  url: 'http://localhost:8080/',
  pretendToBeVisual: true,
  runScripts: 'outside-only',
});

const { window } = dom;
const { document } = window;

/* ---------- গ্লোবাল সেটআপ ---------- */
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : String(input);
  let filePath = null;
  if (url.startsWith('file:')) {
    filePath = fileURLToPath(url);
  } else if (url.startsWith('http://localhost:8080/')) {
    // ডোমেনিক পাথ → রেপো ফাইল
    const relative = new URL(url).pathname.replace(/^\//, '');
    filePath = new URL(`../${relative}`, import.meta.url).pathname;
  }
  if (filePath) {
    const text = readFileSync(filePath, 'utf8');
    return {
      ok: true,
      status: 200,
      type: 'basic',
      text: async () => text,
      json: async () => JSON.parse(text),
    };
  }
  return realFetch(input, init);
};

const observers = [];
globalThis.IntersectionObserver = class {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
  }
  observe(target) {
    observers.push({ target, callback: this.callback });
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
};

const globals = [
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLTextAreaElement',
  'HTMLSelectElement',
  'HTMLVideoElement',
  'Node',
  'Element',
  'Image',
  'CustomEvent',
  'Event',
  'EventTarget',
  'MouseEvent',
  'KeyboardEvent',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'DOMParser',
  'AbortController',
  'AbortSignal',
];
for (const key of globals) {
  if (window[key] === undefined) continue;
  try {
    Object.defineProperty(globalThis, key, {
      value: window[key],
      configurable: true,
      writable: true,
    });
  } catch {
    /* যেমন navigator — শুধু পঠনযোগ্য */
  }
}
globalThis.matchMedia = window.matchMedia ||= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
});
globalThis.CSS = window.CSS ||= { escape: (value) => value };
globalThis.structuredClone = globalThis.structuredClone || ((value) => JSON.parse(JSON.stringify(value)));

/* ---------- চালু ---------- */
const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function waitFor(fn, { timeout = 8000, interval = 100 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const value = fn();
      if (value) return value;
    } catch {
      /* পরে আবার চেষ্টা */
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  return null;
}

const { initApp } = await import('../src/ui/app.js');
initApp();

const cards = await waitFor(() => document.querySelectorAll('#channelGrid .channel-card').length, {});
check('চ্যানেল কার্ড রেন্ডার হয়', cards > 0, `${cards}টি পাওয়া গেছে (সেন্টিনেল চালু নেই)`);

const sidebarItems = document.querySelectorAll('#sidebar .nav-item').length;
check('সাইডবার আইটেম আছে', sidebarItems > 5, `${sidebarItems}টি`);

const chips = document.querySelectorAll('#chips .chip').length;
check('মোবাইল চিপ আছে', chips > 1, `${chips}টি`);

const meta = document.getElementById('contentMeta').textContent;
check('কাউন্ট মেটা দেখাচ্ছে', /টি চ্যানেল/.test(meta), meta);

/* কার্ডে ক্লিক */
const firstCard = document.querySelector('#channelGrid .channel-card');
firstCard.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const npName = await waitFor(() => {
  const text = document.getElementById('npName').textContent;
  return text && text !== 'চ্যানেল সিলেক্ট করুন' ? text : null;
}, {});
check('কার্ডে ক্লিকে নাউ-প্লেয়িং বদলায়', npName, npName || 'পাওয়া যায়নি');

/* সার্চ */
const search = document.getElementById('globalSearch');
search.value = 'Amar';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
const filtered = await waitFor(() => {
  const count = document.querySelectorAll('#channelGrid .channel-card').length;
  return count > 0 && count < cards ? count : null;
}, {});
check('সার্চ ফিল্টার কাজ করে', filtered !== null, `${filtered}টি মিল`);
search.value = '';
search.dispatchEvent(new window.Event('input', { bubbles: true }));
await new Promise((resolve) => setTimeout(resolve, 250)); // ডিবাউন্স ষরু হওয়া পর্যন্ত অপেক্ষা

/* ক্যাটাগরি নির্বাচন */
const sportsChip = await waitFor(
  () => document.querySelector('#chips .chip[data-category="sports"]'),
  {},
);
if (sportsChip) {
  sportsChip.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const title = await waitFor(() => document.getElementById('contentTitle').textContent, {});
  check('ক্যাটাগরি নির্বাচনে শিরোনাম বদলায়', title === 'খেলা', title);
  const sportsCards = document.querySelectorAll('#channelGrid .channel-card').length;
  check('ক্যাটাগরি ফিল্টার কার্ড দেখায়', sportsCards > 10, `${sportsCards}টি`);
} else {
  check('স্পোর্টস চিপ পাওয়া গেছে', false);
}

/* পছন্দ */
const favBtn = document.querySelector('#channelGrid .channel-card .channel-card__fav');
if (favBtn) {
  favBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 50));
  const stored = JSON.parse(window.localStorage.getItem('tv-site:favorites:v2') || '[]');
  check('পছন্দ সংরক্ষিত হয়', stored.length === 1, `${stored.length}টি`);
} else {
  check('পছন্দ বাটন পাওয়া গেছে', false);
}

/* হিস্টোরি */
const historyStored = JSON.parse(window.localStorage.getItem('tv-site:history:v2') || '[]');
check('হিস্টোরি সংরক্ষিত হয়', historyStored.length >= 1, `${historyStored.length}টি`);

/* সেটিংস মোডাল */
document.getElementById('settingsBtn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const dialog = await waitFor(() => document.querySelector('.modal'), {});
check('সেটিংস মোডাল খোলে', Boolean(dialog));
if (dialog) {
  const switches = dialog.querySelectorAll('.switch');
  check('সেটিংসে স্যুইচ আছে', switches.length >= 2, `${switches.length}টি`);
  dialog.querySelector('.icon-btn')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

/* লোড ত্রুটি নেই কিনা */
const errBox = document.getElementById('stateBox');
check('লোড এরর স্টেট নেই', errBox.hidden || !/যাচ্ছে না|ব্যর্থ/.test(errBox.textContent));

/* থিম বদল */
const themeBefore = document.documentElement.dataset.theme;
document
  .getElementById('themeToggle')
  .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
check(
  'থিম বদলায়',
  document.documentElement.dataset.theme !== themeBefore,
  `${themeBefore} → ${document.documentElement.dataset.theme}`,
);

/* M3U ইম্পোর্ট */
document.getElementById('importBtn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const importDialog = await waitFor(() => document.querySelector('.modal'), {});
check('ইম্পোর্ট মোডাল খোলে', Boolean(importDialog));
if (importDialog) {
  const textarea = importDialog.querySelector('textarea');
  textarea.value = '#EXTM3U\n#EXTINF:-1,টেস্ট চ্যানেল\nhttps://example.com/test.m3u8';
  const confirm = [...importDialog.querySelectorAll('button')].find((btn) =>
    btn.textContent.includes('ইম্পোর্ট'),
  );
  confirm.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const importChip = await waitFor(() => document.querySelector('#chips .chip[data-category="import"]'), {});
  check('ইম্পোর্ট ক্যাটাগরি যুক্ত হয়', Boolean(importChip));
  const modalGone = await waitFor(() => (document.querySelector('.modal') ? null : true), {});
  check('ইম্পোর্টের পর মোডাল বন্ধ হয়', Boolean(modalGone));
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} পাস`);
process.exit(failed.length ? 1 : 0);
