/**
 * ডেটা লোডার — JSON প্লেলিস্ট আনতে, স্বাভাবিক (normalize) ও ডিডুপ্লিকেট করতে।
 */

import { dataUrl, CATEGORY_META, CATEGORY_ORDER } from '../core/config.js';
import { cleanName, secureUrl } from '../core/utils.js';
import { SOURCES } from './sources.js';

const FETCH_TIMEOUT = 25_000;

/** টাইমআউটসহ JSON ফেচ */
export async function fetchJSON(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** একটি রো প্লেলিস্ট থেকে চ্যানেল অবজেক্ট */
export function normalizeChannel(raw, categoryId) {
  const url = secureUrl(raw?.url || '').trim();
  const name = cleanName(raw?.name) || 'অজানা চ্যানেল';
  const meta = CATEGORY_META[categoryId] ?? { label: categoryId, icon: 'tv' };
  return {
    id: url,
    name,
    logo: typeof raw?.logo === 'string' ? raw.logo.trim() : '',
    url,
    category: categoryId,
    group: raw?.group || meta.label,
  };
}

/** M3U টেক্সট পার্স — ইম্পোর্টের জন্য */
export function parseM3U(text, categoryId = 'import') {
  const channels = [];
  const lines = String(text).split(/\r?\n/);
  let pending = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#EXTINF:')) {
      const nameMatch = trimmed.match(/,([^,]+)\s*$/);
      const logoMatch = trimmed.match(/tvg-logo="([^"]*)"/i);
      pending = {
        name: nameMatch ? nameMatch[1].trim() : 'অজানা চ্যানেল',
        logo: logoMatch ? logoMatch[1] : '',
        url: '',
      };
    } else if (trimmed && !trimmed.startsWith('#') && pending) {
      pending.url = trimmed;
      channels.push(normalizeChannel(pending, categoryId));
      pending = null;
    }
  }
  return channels.filter((channel) => channel.url);
}

/** সোর্সগুলো থেকে ডেটা আনা */
export async function loadSources(sourceIds) {
  const selected = SOURCES.filter((source) => sourceIds.includes(source.id)).sort(
    (a, b) => b.priority - a.priority,
  );

  const results = await Promise.allSettled(
    selected.map(async (source) => {
      const data = await fetchJSON(dataUrl(source.file));
      if (!Array.isArray(data)) throw new Error('প্লেলিস্ট অবৈধ');
      return { source, channels: data };
    }),
  );

  const errors = [];
  const bySource = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      bySource.push(result.value);
    } else {
      errors.push({ source: selected[index], reason: result.reason?.message || 'অজানা ত্রুটি' });
    }
  });

  return { bySource, errors };
}

/** সোর্সগুলো মার্জ করে ডিডুপ্লিকেট তালিকা */
export function mergeChannels(bySource) {
  const map = new Map();

  for (const { source, channels } of bySource) {
    for (const raw of channels) {
      const channel = normalizeChannel(raw, source.category);
      if (!channel.url) continue;
      const existing = map.get(channel.id);
      if (!existing) {
        map.set(channel.id, channel);
      } else if (!existing.logo && channel.logo) {
        existing.logo = channel.logo;
      }
    }
  }

  return Array.from(map.values()).sort(compareChannels);
}

/** ক্যাটাগরি ক্রম → নাম অনুযায়ী সাজানো */
function compareChannels(a, b) {
  const orderA = CATEGORY_ORDER.indexOf(a.category);
  const orderB = CATEGORY_ORDER.indexOf(b.category);
  const rankA = orderA === -1 ? CATEGORY_ORDER.length : orderA;
  const rankB = orderB === -1 ? CATEGORY_ORDER.length : orderB;
  if (rankA !== rankB) return rankA - rankB;
  return a.name.localeCompare(b.name, 'bn');
}

/** ক্যাটাগরি তালিকা + গণনা */
export function buildCategories(channels) {
  const counts = new Map();
  for (const channel of channels) {
    counts.set(channel.category, (counts.get(channel.category) || 0) + 1);
  }
  return CATEGORY_ORDER.filter((id) => counts.has(id)).map((id) => ({
    id,
    label: CATEGORY_META[id]?.label ?? id,
    icon: CATEGORY_META[id]?.icon ?? 'tv',
    count: counts.get(id) || 0,
  }));
}

/** সব ডেটা একবারে লোড */
export async function loadAllChannels(sourceIds) {
  const { bySource, errors } = await loadSources(sourceIds);
  const channels = mergeChannels(bySource);
  const categories = buildCategories(channels);
  return { channels, categories, errors };
}
