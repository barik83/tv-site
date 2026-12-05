/**
 * চ্যানেল ডেটার উৎস — কোন ফাইল কোন ক্যাটাগরিতে যাবে।
 *
 * `priority` বেশি হলে আগে মার্জ হয়; একই URL একাধিক ফাইলে থাকলে
 * বেশি অগ্রাধিকারওয়ালা ক্যাটাগরি জিতে যায়।
 */

export const SOURCES = [
  { id: 'bangla', file: 'bangla.json', category: 'bangla', priority: 10 },
  { id: 'news', file: 'bangla-news.json', category: 'news', priority: 10 },
  { id: 'sports', file: 'sports.json', category: 'sports', priority: 10 },
  { id: 'hindi', file: 'playlist_converted.json', category: 'hindi', priority: 10 },
  { id: 'kids', file: 'kids.json', category: 'kids', priority: 10 },
  { id: 'music', file: 'music.json', category: 'music', priority: 10 },
  { id: 'movies', file: 'movies.json', category: 'movies', priority: 10 },
  { id: 'intl', file: 'international.json', category: 'intl', priority: 10 },
  { id: 'intlnews', file: 'international-news.json', category: 'intlnews', priority: 10 },
  { id: 'edu', file: 'educational.json', category: 'edu', priority: 10 },
  { id: 'religious', file: 'religious.json', category: 'religious', priority: 10 },
  { id: 'travel', file: 'travel.json', category: 'travel', priority: 10 },
  { id: 'india', file: 'india.json', category: 'india', priority: 10 },
  { id: 'pakistan', file: 'pakistan.json', category: 'pakistan', priority: 10 },
  // মাস্টার ডেটাসেট — নির্দিষ্ট ক্যাটাগরিতে না পড়লে "বিশ্ব" হিসেবে যুক্ত হবে
  { id: 'world', file: 'bunoall.json', category: 'world', priority: 1 },
];

/** ডিফল্ট লোড করার ফাইলগুলো */
export const DEFAULT_SOURCE_IDS = SOURCES.map((source) => source.id);

/** বড় ফাইল — ব্যাকগ্রাউন্ডে লোড করা যায় */
export const HEAVY_SOURCE_IDS = ['world'];
