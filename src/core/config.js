/**
 * গ্লোবাল কনফিগারেশন — ধ্রুবক ও সাইট রুট।
 */

export const APP = {
  name: 'সুপার ফাস্ট IPTV',
  shortName: 'TV Site',
  version: '2.0.0',
  description: 'বাংলা ও আন্তর্জাতিক লাইভ টিভি — দ্রুত, হালকা ও মোবাইল-ফ্রেন্ডলি ওয়েব প্লেয়ার।',
};

/**
 * সাইটের রুট (index.html যেখানেই হোস্ট হোক)।
 * `document.baseURI` ব্যবহার করার কারণে GitHub Pages-এর সাব-পাথ,
 * Vite ডেভ/বিল্ড — তিনটিতেই সঠিক পথ মেলে।
 */
export const SITE_ROOT = new URL('./', document.baseURI);

/** চ্যানেল ডেটা ফাইলের পথ */
export function dataUrl(file) {
  return new URL(`channels/${file}`, SITE_ROOT);
}

/** স্ট্যাটিক পাবলিক এসেটের পথ */
export function assetUrl(path) {
  return new URL(`public/${path}`, SITE_ROOT);
}

export const STORAGE_KEYS = {
  favorites: 'tv-site:favorites:v2',
  history: 'tv-site:history:v2',
  settings: 'tv-site:settings:v2',
};

export const LIMITS = {
  pageSize: 120,
  maxHistory: 60,
  maxFavorites: 500,
  searchDebounce: 140,
  toastDuration: 3200,
};

export const HLS_OPTIONS = {
  enableWorker: true,
  lowLatencyMode: false,
  maxBufferLength: 30,
  maxMaxBufferLength: 60,
  liveSyncDuration: 4,
  liveMaxLatencyDuration: 12,
  manifestLoadingMaxRetry: 2,
  manifestLoadingRetryDelay: 800,
  levelLoadingMaxRetry: 3,
  fragLoadingMaxRetry: 4,
  capLevelToPlayerSize: true,
  startLevel: -1,
  autoplay: true,
};

export const DEFAULT_CATEGORY = 'all';

/** ক্যাটাগরি মেটা — আইকন ও লেবেল */
export const CATEGORY_META = {
  all: { label: 'সব চ্যানেল', icon: 'sparkles' },
  bangla: { label: 'বাংলা', icon: 'flag' },
  news: { label: 'বাংলা নিউজ', icon: 'news' },
  sports: { label: 'খেলা', icon: 'trophy' },
  kids: { label: 'শিশু', icon: 'smile' },
  music: { label: 'মিউজিক', icon: 'music' },
  movies: { label: 'সিনেমা', icon: 'film' },
  intl: { label: 'আন্তর্জাতিক', icon: 'globe' },
  intlnews: { label: 'আন্তর্জাতিক নিউজ', icon: 'news' },
  edu: { label: 'শিক্ষা', icon: 'book' },
  religious: { label: 'ধর্ম', icon: 'moonStar' },
  travel: { label: 'ভ্রমণ', icon: 'plane' },
  india: { label: 'ভারত', icon: 'flag' },
  pakistan: { label: 'পাকিস্তান', icon: 'flag' },
  hindi: { label: 'হিন্দি মনোরঞ্জন', icon: 'film' },
  world: { label: 'বিশ্ব', icon: 'globe' },
  import: { label: 'ইম্পোর্ট', icon: 'download' },
};

/** ক্যাটাগরি ট্যাবের ক্রম */
export const CATEGORY_ORDER = [
  'all',
  'bangla',
  'news',
  'sports',
  'hindi',
  'india',
  'pakistan',
  'movies',
  'music',
  'kids',
  'intl',
  'intlnews',
  'edu',
  'religious',
  'travel',
  'world',
  'import',
];
