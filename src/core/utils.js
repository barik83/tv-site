/**
 * জেনেরিক ইউটিলিটি — DOM, ডিবাউন্স, এস্কেপ, ফরম্যাট।
 */

/** HTML এস্কেপ — প্লেলিস্ট ডেটা DOMে বসানোর আগে বাধ্যতামূলক*/
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** DOM এলিমেন্ট তৈরি */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, value);
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** ডিবাউন্স */
export function debounce(fn, wait = 150) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/** থ্রোটল */
export function throttle(fn, wait = 200) {
  let last = 0;
  let timer = null;
  return (...args) => {
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      last = now;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...args);
      }, remaining);
    }
  };
}

/** বাংলা সংখ্যা ফরম্যাট */
export function bnNumber(value) {
  try {
    return Number(value).toLocaleString('bn-BD');
  } catch {
    return String(value);
  }
}

/** সময় ফরম্যাট — "২ মিনিট আগে" */
export function timeAgo(timestamp) {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'এইমাত্র';
  if (minutes < 60) return `${bnNumber(minutes)} মিনিট আগে`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${bnNumber(hours)} ঘণ্টা আগে`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${bnNumber(days)} দিন আগে`;
  return new Date(timestamp).toLocaleDateString('bn-BD');
}

/** নাম থেকে প্রাথমিক অক্ষর */
export function initial(name) {
  const ch = String(name ?? '')
    .trim()
    .charAt(0);
  return ch ? ch.toUpperCase() : '?';
}

/** http → https (মিক্সড কনটেন্ট এড়াতে) */
export function secureUrl(url) {
  if (typeof url !== 'string') return '';
  return url.replace(/^http:\/\//i, 'https://');
}

/** নাম থেকে প্রতিষ্ঠানিক প্রিফিক্স সরানো */
export function cleanName(name) {
  return String(name ?? '')
    .replace(
      /^(BD|IN|EN|OTHER|TR|ENT|AR|MU|MO|MOV|HK|PK|FR|DE|ES|IT|PT|RU|CN|JP|KR|TH|VN|ID|MY|SG|AE|SA|QA|KW|BD|UK|US|CA|AU)\s*\|\s*/i,
      '',
    )
    .replace(/^[-–—\s]+/, '')
    .trim();
}

/** ডেটাসেটের জন্য ইউনিক কী */
export function channelKey(channel) {
  return channel.url;
}

/** ক্লিপবোর্ডে কপি */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** মিডিয়া স্ট্রিম সাপোর্ট যাচাই */
export function supportsHls() {
  if (window.Hls?.isSupported?.()) return true;
  const video = document.createElement('video');
  return Boolean(video.canPlayType('application/vnd.apple.mpegurl'));
}

/** ডিভাইস/মোডানুযায়ী হেল্পার */
export const isMobile = () => window.matchMedia('(max-width: 880px)').matches;
export const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

/** একটি মান সীমার মধ্যে আটকান */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** ডিপ ক্লোন (JSON মাধ্যমে) */
export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}
