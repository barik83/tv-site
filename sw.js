/* ============================================================
   সার্ভিস ওয়ার্কার — নেটওয়ার্ক-ফার্স্ট ক্যাশ (অফলাইন শেল)।
   শুধুমাত্র নিজস্ব (same-origin) ডকুমেন্ট/স্টাইল/স্ক্রিপ্ট/ইমেজ
   হ্যান্ডল করা হয় — মিডিয়া স্ট্রিম ও XHR অক্ষত থাকে।
   ============================================================ */

const CACHE_NAME = 'tv-site-v2';
const CORE_ASSETS = ['./', './index.html', './public/manifest.webmanifest', './public/favicon.svg'];

const CACHEABLE = new Set(['document', 'style', 'script', 'image', 'font']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!CACHEABLE.has(request.destination)) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.destination === 'document') return caches.match('./index.html');
        return Response.error();
      }),
  );
});
