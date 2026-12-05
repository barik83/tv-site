/**
 * অ্যাপ অর্কেস্ট্রেটর — স্টেট, ভিউ, ইভেন্ট ও ডেটার সমন্বয়।
 */

import { createStore } from '../core/store.js';
import { readJSON, writeJSON, pushHistory } from '../core/storage.js';
import { STORAGE_KEYS, LIMITS, CATEGORY_META } from '../core/config.js';
import { icon } from '../core/icons.js';
import { bnNumber, timeAgo, debounce, prefersDark, initial } from '../core/utils.js';
import { loadAllChannels, parseM3U } from '../data/loader.js';
import { DEFAULT_SOURCE_IDS } from '../data/sources.js';
import { Header } from './header.js';
import { Sidebar } from './sidebar.js';
import { PlayerPanel } from './playerPanel.js';
import { ChannelGrid } from './channelGrid.js';
import { toast } from './toast.js';
import { openModal, modalActions } from './modal.js';

const $ = (id) => document.getElementById(id);

const APP_NAME = 'সুপার ফাস্ট IPTV';

const store = createStore({
  view: 'home',
  category: 'all',
  search: '',
  channels: [],
  categories: [],
  filtered: [],
  favorites: [],
  history: [],
  loading: true,
  loadError: null,
  currentChannel: null,
  currentIndex: -1,
  theme: 'dark',
  autoAdvance: true,
  volume: 0.8,
});

let header;
let sidebar;
let panel;
let grid;
let chips;
let gridEl;
let historyEl;
let stateEl;
let titleEl;
let metaEl;

/* ============================================================
   শুরু
   ============================================================ */

export function initApp() {
  hydrateFromStorage();
  applyTheme(store.state.theme);
  buildChrome();
  wireGlobalEvents();
  loadData();
}

function buildChrome() {
  header = new Header($('topbar'), {
    theme: store.state.theme,
    onSearch: (value) => setSearch(value),
    onToggleTheme: toggleTheme,
    onOpenImport: openImportModal,
    onOpenSettings: openSettingsModal,
  });

  sidebar = new Sidebar($('sidebar'), { onSelect: handleNavSelect });

  panel = new PlayerPanel({
    onPrev: () => step(-1),
    onNext: () => step(1),
    onToggleFavorite: toggleFavorite,
    onVolumeChange: (value) => updateSettings({ volume: value }),
    onQualityChange: (level) => panel.player.setLevel(level),
    onAutoAdvance: () => {
      if (store.state.autoAdvance) step(1);
    },
  });
  panel.setVolume(store.state.volume);

  gridEl = $('channelGrid');
  grid = new ChannelGrid(gridEl, {
    onPlay: (index) => playIndex(index),
    onToggleFavorite: toggleFavorite,
  });
  grid.setFavorites(new Set(store.state.favorites));

  chips = $('chips');
  historyEl = $('historyList');
  stateEl = $('stateBox');
  titleEl = $('contentTitle');
  metaEl = $('contentMeta');

  buildChips();
  buildBottomNav();
}

/* ============================================================
   ডেটা লোড
   ============================================================ */

async function loadData() {
  store.set({ loading: true, loadError: null });
  document.getElementById('app').setAttribute('aria-busy', 'true');
  renderState();

  try {
    const { channels, categories, errors } = await loadAllChannels(DEFAULT_SOURCE_IDS);
    if (!channels.length) throw new Error('কোনো চ্যানেল পাওয়া যায়নি');

    store.set({ channels, categories, loading: false });
    document.getElementById('app').setAttribute('aria-busy', 'false');
    sidebar.render(categories);
    buildChips();
    renderList();

    if (errors.length) {
      toast(`কিছু প্লেলিস্ট লোড হয়নি (${bnNumber(errors.length)}টি)`, { type: 'warn' });
    } else {
      toast(`${bnNumber(channels.length)} টি চ্যানেল প্রস্তুত`, { type: 'success' });
    }
  } catch (error) {
    console.error('[app] ডেটা লোড ব্যর্থ', error);
    store.set({ loading: false, loadError: error.message || 'ডেটা লোড ব্যর্থ' });
    document.getElementById('app').setAttribute('aria-busy', 'false');
    renderState();
  }
}

/* ============================================================
   ফিল্টার / রেন্ডার
   ============================================================ */

function favoriteSet() {
  return new Set(store.state.favorites);
}

function computeFiltered() {
  const { channels, category, search, view } = store.state;

  if (view === 'favorites') {
    const favs = favoriteSet();
    return channels.filter((channel) => favs.has(channel.url));
  }

  let list = channels;
  if (category !== 'all') list = list.filter((channel) => channel.category === category);

  const query = search.trim().toLowerCase();
  if (query) {
    list = list.filter(
      (channel) =>
        channel.name.toLowerCase().includes(query) || channel.group.toLowerCase().includes(query),
    );
  }
  return list;
}

function renderList() {
  const filtered = computeFiltered();
  store.set({ filtered });

  const { view, category, search } = store.state;
  const count = filtered.length;

  // শিরোনাম
  let title;
  if (view === 'favorites') title = 'পছন্দ';
  else if (view === 'history') title = 'হিস্টোরি';
  else title = CATEGORY_META[category]?.label ?? 'সব চ্যানেল';

  titleEl.textContent = title;
  metaEl.textContent = view === 'history' ? '' : `${bnNumber(count)} টি চ্যানেল`;

  historyEl.hidden = view !== 'history';
  gridEl.hidden = view === 'history';

  if (view === 'history') {
    renderHistory();
    return;
  }

  if (!store.state.loading && count === 0) {
    gridEl.hidden = true;
    const isSearch = Boolean(search.trim());
    showState({
      icon: isSearch ? 'search' : 'tv',
      title: isSearch ? 'কোনো মিল পাওয়া যায়নি' : 'এই ক্যাটাগরিতে চ্যানেল নেই',
      sub: isSearch ? `"${search.trim()}" — অন্য কিছু লিখে দেখুন।` : 'অন্য ক্যাটাগরি বেছে দেখুন।',
    });
    return;
  }

  hideState();
  gridEl.hidden = false;
  grid.setFavorites(favoriteSet());
  grid.render(filtered);
}

function renderState() {
  const { loading, loadError } = store.state;
  if (!loading && !loadError) {
    hideState();
    return;
  }
  gridEl.hidden = true;
  historyEl.hidden = true;

  if (loadError) {
    showState({
      type: 'error',
      icon: 'alertTriangle',
      title: 'চ্যানেল লোড করা যায়নি',
      sub: loadError,
      action: { label: 'আবার চেষ্টা', iconName: 'rotateCcw', onClick: () => loadData() },
    });
    return;
  }

  showState({
    icon: 'loader',
    title: 'চ্যানেল লোড হচ্ছে…',
    sub: 'প্লেলিস্ট আনা হচ্ছে, একটু অপেক্ষা করুন।',
    spinner: true,
  });
}

function showState({ iconName, title, sub, type = 'info', spinner = false, action = null }) {
  stateEl.hidden = false;
  stateEl.className = `state${type === 'error' ? ' state--error' : ''}`;
  stateEl.replaceChildren();

  const iconWrap = document.createElement('div');
  iconWrap.className = 'state__icon';
  iconWrap.innerHTML = spinner
    ? `<span class="spin" style="display:inline-grid">${icon(iconName, { size: 26 })}</span>`
    : icon(iconName, { size: 26 });

  const titleElLocal = document.createElement('div');
  titleElLocal.className = 'state__title';
  titleElLocal.textContent = title;

  stateEl.append(iconWrap, titleElLocal);

  if (sub) {
    const subEl = document.createElement('div');
    subEl.className = 'state__sub';
    subEl.textContent = sub;
    stateEl.append(subEl);
  }

  if (action) {
    const btn = document.createElement('button');
    btn.className = 'btn btn--primary btn--sm';
    btn.innerHTML = `${icon(action.iconName || 'rotateCcw', { size: 16 })} ${action.label}`;
    btn.addEventListener('click', action.onClick);
    stateEl.append(btn);
  }
}

function hideState() {
  stateEl.hidden = true;
  stateEl.replaceChildren();
}

/* ============================================================
   নেভিগেশন
   ============================================================ */

function handleNavSelect({ type, id }) {
  if (type === 'view') {
    store.set({ view: id });
    if (id === 'home') store.set({ category: 'all' });
  } else {
    store.set({ view: 'home', category: id });
  }
  sidebar.setActive(id);
  syncChips();
  renderList();
}

function buildChips() {
  chips.replaceChildren();
  const all = [
    { id: 'all', label: 'সব', icon: 'sparkles' },
    ...store.state.categories.map((category) => ({
      id: category.id,
      label: category.label,
      icon: category.icon,
    })),
  ];
  all.forEach((category) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.category = category.id;
    btn.innerHTML = `${icon(category.icon, { size: 14 })} ${category.label}`;
    btn.addEventListener('click', () => {
      store.set({ view: 'home', category: category.id });
      sidebar.setActive(category.id);
      syncChips();
      renderList();
    });
    chips.append(btn);
  });
  syncChips();
}

function syncChips() {
  const active = store.state.view === 'home' ? store.state.category : '';
  chips.querySelectorAll('.chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.category === active);
  });
}

function buildBottomNav() {
  const nav = $('bottomnav');
  const items = [
    { id: 'home', label: 'হোম', icon: 'home' },
    { id: 'favorites', label: 'পছন্দ', icon: 'star' },
    { id: 'history', label: 'হিস্টোরি', icon: 'clock' },
    { id: 'settings', label: 'সেটিংস', icon: 'settings' },
  ];
  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bottomnav__item';
    btn.dataset.view = item.id;
    btn.innerHTML = `${icon(item.icon, { size: 21 })}<span>${item.label}</span>`;
    btn.addEventListener('click', () => {
      if (item.id === 'settings') {
        openSettingsModal();
        return;
      }
      store.set({ view: item.id });
      if (item.id === 'home') store.set({ category: 'all' });
      syncBottomNav();
      syncChips();
      renderList();
    });
    nav.append(btn);
  });
  syncBottomNav();
}

function syncBottomNav() {
  $('bottomnav')
    .querySelectorAll('.bottomnav__item')
    .forEach((item) => item.classList.toggle('active', item.dataset.view === store.state.view));
}

/* ============================================================
   প্লেব্যাক
   ============================================================ */

function playIndex(index) {
  const channel = store.state.filtered[index];
  if (!channel) return;
  playChannel(channel, index);
}

function playChannel(channel, index = -1) {
  store.set({ currentChannel: channel, currentIndex: index });
  panel.play(channel);
  panel.syncFavorites(favoriteSet());
  grid.setActive(index);
  addHistory(channel);
}

function step(delta) {
  const { filtered, currentIndex, currentChannel } = store.state;
  if (!filtered.length) return;

  let index = currentIndex;
  if (index < 0 || filtered[index]?.url !== currentChannel?.url) {
    index = filtered.findIndex((channel) => channel.url === currentChannel?.url);
  }
  if (index < 0) index = 0;
  playIndex((index + delta + filtered.length) % filtered.length);
}

function addHistory(channel) {
  const entry = {
    url: channel.url,
    name: channel.name,
    logo: channel.logo,
    group: channel.group,
    at: Date.now(),
  };
  const history = pushHistory(store.state.history, entry, LIMITS.maxHistory);
  store.set({ history });
  writeJSON(STORAGE_KEYS.history, history);
  if (store.state.view === 'history') renderList();
}

function renderHistory() {
  historyEl.replaceChildren();
  const { history, channels } = store.state;
  if (!history.length) {
    showState({
      icon: 'clock',
      title: 'এখনও কিছু দেখা হয়নি',
      sub: 'চ্যানেল প্লে করলে সেটি এখানে দেখা যাবে।',
    });
    gridEl.hidden = true;
    return;
  }
  hideState();

  history.forEach((entry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';

    let logo;
    if (entry.logo) {
      logo = document.createElement('img');
      logo.className = 'history-item__logo';
      logo.src = entry.logo;
      logo.alt = '';
      logo.loading = 'lazy';
      logo.referrerPolicy = 'no-referrer';
      logo.addEventListener(
        'error',
        () => {
          const fallback = document.createElement('span');
          fallback.className = 'history-item__logo history-item__logo--fallback';
          fallback.textContent = initial(entry.name);
          btn.replaceChild(fallback, logo);
        },
        { once: true },
      );
    } else {
      logo = document.createElement('span');
      logo.className = 'history-item__logo history-item__logo--fallback';
      logo.textContent = initial(entry.name);
      logo.setAttribute('aria-hidden', 'true');
    }

    const meta = document.createElement('div');
    meta.className = 'history-item__meta';
    const name = document.createElement('div');
    name.className = 'history-item__name';
    name.textContent = entry.name;
    const time = document.createElement('div');
    time.className = 'history-item__time';
    time.textContent = timeAgo(entry.at);
    meta.append(name, time);

    btn.append(logo, meta);
    btn.addEventListener('click', () => {
      const channel = channels.find((item) => item.url === entry.url);
      if (!channel) {
        toast('এই চ্যানেলটি এখন লিস্টে নেই', { type: 'warn' });
        return;
      }
      const index = store.state.filtered.findIndex((item) => item.url === channel.url);
      playChannel(channel, index);
    });
    historyEl.append(btn);
  });
}

/* ============================================================
   পছন্দ
   ============================================================ */

function toggleFavorite(channel) {
  const favorites = [...store.state.favorites];
  const index = favorites.indexOf(channel.url);
  const added = index === -1;
  if (added) {
    favorites.unshift(channel.url);
    if (favorites.length > LIMITS.maxFavorites) favorites.pop();
  } else {
    favorites.splice(index, 1);
  }

  store.set({ favorites });
  writeJSON(STORAGE_KEYS.favorites, favorites);
  grid.refreshFavorite(channel, added);
  panel.syncFavorites(favoriteSet());
  if (store.state.view === 'favorites') renderList();

  toast(added ? 'পছন্দে যুক্ত হয়েছে' : 'পছন্দ থেকে সরানো হয়েছে', {
    type: added ? 'success' : 'info',
    iconName: added ? 'check' : 'star',
  });
}

/* ============================================================
   সার্চ
   ============================================================ */

const setSearch = debounce((value) => {
  store.set({ search: value });
  renderList();
}, LIMITS.searchDebounce);

/* ============================================================
   থিম / সেটিংস
   ============================================================ */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  header?.setTheme(theme);
}

function toggleTheme() {
  const next = store.state.theme === 'dark' ? 'light' : 'dark';
  store.set({ theme: next });
  applyTheme(next);
  updateSettings({ theme: next });
}

function updateSettings(patch) {
  const settings = readJSON(STORAGE_KEYS.settings, {});
  const next = { ...settings, ...patch };
  writeJSON(STORAGE_KEYS.settings, next);
}

/* ============================================================
   মোডাল — ইম্পোর্ট ও সেটিংস
   ============================================================ */

function openImportModal() {
  const body = document.createElement('div');

  const urlField = document.createElement('div');
  urlField.className = 'field';
  urlField.innerHTML = `<label class="field__label" for="m3uUrl">M3U লিংক</label>`;
  const urlInput = document.createElement('input');
  urlInput.className = 'field__input';
  urlInput.id = 'm3uUrl';
  urlInput.type = 'url';
  urlInput.placeholder = 'https://example.com/playlist.m3u';
  urlField.append(urlInput);

  const textField = document.createElement('div');
  textField.className = 'field';
  textField.innerHTML = `<label class="field__label" for="m3uText">অথবা M3U টেক্সট পেস্ট করুন</label>`;
  const textarea = document.createElement('textarea');
  textarea.className = 'field__textarea';
  textarea.id = 'm3uText';
  textarea.placeholder = '#EXTM3U\n#EXTINF:-1,চ্যানেলের নাম\nhttps://…/index.m3u8';
  textField.append(textarea);

  const hint = document.createElement('div');
  hint.className = 'field__hint';
  hint.textContent = 'ইম্পোর্ট করা চ্যানেল "ইম্পোর্ট" ক্যাটাগরিতে যুক্ত হবে।';

  body.append(urlField, textField, hint);

  let closeModal = () => {};
  const { close } = openModal({
    title: 'M3U প্লেলিস্ট ইম্পোর্ট',
    body,
    footer: modalActions({
      cancelText: 'বাতিল',
      confirmText: 'ইম্পোর্ট',
      onCancel: () => closeModal(),
      onConfirm: async () => {
        const url = urlInput.value.trim();
        const text = textarea.value.trim();
        if (!url && !text) {
          toast('লিংক বা টেক্সট দিন', { type: 'warn' });
          return;
        }
        try {
          let m3uText = text;
          if (url && !m3uText) {
            toast('প্লেলিস্ট আনা হচ্ছে…', { type: 'info', iconName: 'loader' });
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            m3uText = await response.text();
          }
          const imported = parseM3U(m3uText, 'import');
          if (!imported.length) {
            toast('কোনো চ্যানেল পাওয়া যায়নি', { type: 'warn' });
            return;
          }
          mergeImported(imported);
          closeModal();
          toast(`${bnNumber(imported.length)} টি চ্যানেল ইম্পোর্ট হয়েছে`, { type: 'success' });
        } catch (error) {
          console.error('[import]', error);
          toast('ইম্পোর্ট ব্যর্থ — লিংক বা CORS যাচাই করুন', { type: 'error' });
        }
      },
    }).wrap,
  });
  closeModal = close;
}

function mergeImported(imported) {
  const existing = new Map(store.state.channels.map((channel) => [channel.url, channel]));
  for (const channel of imported) {
    if (!existing.has(channel.url)) existing.set(channel.url, channel);
  }
  const channels = [...existing.values()];
  const categories = rebuildCategories(channels);
  store.set({ channels, categories });
  sidebar.render(categories);
  buildChips();
  renderList();
}

function rebuildCategories(channels) {
  const counts = new Map();
  for (const channel of channels) {
    counts.set(channel.category, (counts.get(channel.category) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, count]) => ({
      id,
      count,
      label: CATEGORY_META[id]?.label ?? id,
      icon: CATEGORY_META[id]?.icon ?? 'tv',
    }))
    .sort((a, b) => {
      const order = Object.keys(CATEGORY_META);
      return order.indexOf(a.id) - order.indexOf(b.id);
    });
}

function openSettingsModal() {
  const body = document.createElement('div');

  const themeRow = switchRow({
    label: 'লাইট থিম',
    hint: 'ডার্ক থিমের বদলে হালকা থিম',
    checked: store.state.theme === 'light',
    onChange: (checked) => {
      const next = checked ? 'light' : 'dark';
      store.set({ theme: next });
      applyTheme(next);
      updateSettings({ theme: next });
    },
  });

  const advanceRow = switchRow({
    label: 'এরর হলে পরের চ্যানেল',
    hint: 'স্ট্রিম চালু না হলে স্বয়ংক্রিয়ভাবে পরেরটি চেষ্টা করে',
    checked: store.state.autoAdvance,
    onChange: (checked) => {
      store.set({ autoAdvance: checked });
      updateSettings({ autoAdvance: checked });
    },
  });

  const clearHistory = buttonRow({
    label: 'দেখার হিস্টোরি মুছুন',
    hint: `${bnNumber(store.state.history.length)} টি এন্ট্রি`,
    iconName: 'trash',
    onClick: () => {
      store.set({ history: [] });
      writeJSON(STORAGE_KEYS.history, []);
      toast('হিস্টোরি মুছে গেছে', { type: 'success' });
      renderList();
    },
  });

  const clearFavorites = buttonRow({
    label: 'পছন্দ মুছুন',
    hint: `${bnNumber(store.state.favorites.length)} টি চ্যানেল`,
    iconName: 'trash',
    onClick: () => {
      store.set({ favorites: [] });
      writeJSON(STORAGE_KEYS.favorites, []);
      panel.syncFavorites(new Set());
      renderList();
      toast('পছন্দ মুছে গেছে', { type: 'success' });
    },
  });

  body.append(themeRow, advanceRow, clearHistory, clearFavorites);

  const about = document.createElement('div');
  about.className = 'field__hint';
  about.style.textAlign = 'center';
  about.textContent = `${APP_NAME} · সংস্করণ ২.০.০`;
  body.append(about);

  let closeModal = () => {};
  const { close } = openModal({
    title: 'সেটিংস',
    body,
    footer: modalActions({
      cancelText: 'বন্ধ',
      confirmText: 'ঠিক আছে',
      onCancel: () => closeModal(),
      onConfirm: () => closeModal(),
    }).wrap,
  });
  closeModal = close;
}

function switchRow({ label, hint, checked, onChange }) {
  const row = document.createElement('div');
  row.className = 'switch-row';
  const text = document.createElement('div');
  text.className = 'switch-row__text';
  const labelEl = document.createElement('div');
  labelEl.className = 'switch-row__label';
  labelEl.textContent = label;
  const hintEl = document.createElement('div');
  hintEl.className = 'switch-row__hint';
  hintEl.textContent = hint;
  text.append(labelEl, hintEl);

  const switchEl = document.createElement('button');
  switchEl.type = 'button';
  switchEl.className = 'switch';
  switchEl.setAttribute('role', 'switch');
  switchEl.setAttribute('aria-checked', String(checked));
  switchEl.setAttribute('aria-label', label);
  switchEl.addEventListener('click', () => {
    const next = switchEl.getAttribute('aria-checked') !== 'true';
    switchEl.setAttribute('aria-checked', String(next));
    onChange(next);
  });

  row.append(text, switchEl);
  return row;
}

function buttonRow({ label, hint, iconName, onClick }) {
  const row = document.createElement('div');
  row.className = 'switch-row';
  const text = document.createElement('div');
  text.className = 'switch-row__text';
  const labelEl = document.createElement('div');
  labelEl.className = 'switch-row__label';
  labelEl.textContent = label;
  const hintEl = document.createElement('div');
  hintEl.className = 'switch-row__hint';
  hintEl.textContent = hint;
  text.append(labelEl, hintEl);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'icon-btn icon-btn--sm';
  btn.setAttribute('aria-label', label);
  btn.innerHTML = icon(iconName, { size: 17 });
  btn.addEventListener('click', onClick);
  row.append(text, btn);
  return row;
}

/* ============================================================
   গ্লোবাল ইভেন্ট
   ============================================================ */

function wireGlobalEvents() {
  $('reloadBtn').addEventListener('click', () => {
    toast('রিফ্রেশ হচ্ছে…', { type: 'info', iconName: 'loader' });
    loadData();
  });

  // কিবোর্ড শর্টকাট
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;

    if (event.key === '/' && !isTyping) {
      event.preventDefault();
      header.input.focus();
      header.input.select();
      return;
    }
    if (isTyping) return;

    switch (event.key) {
      case ' ':
        event.preventDefault();
        panel.player.toggle();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        step(-1);
        break;
      case 'ArrowRight':
        event.preventDefault();
        step(1);
        break;
      case 'f':
      case 'F':
        panel.toggleFullscreen();
        break;
      case 'm':
      case 'M':
        panel.player.toggleMute();
        break;
      case 'p':
      case 'P':
        panel.togglePip();
        break;
      default:
        break;
    }
  });
}

/* ============================================================
   বুটস্ট্র্যাপ ডেটা লোড (সেটিংসহ)
   ============================================================ */

export function hydrateFromStorage() {
  const settings = readJSON(STORAGE_KEYS.settings, {});
  const favorites = readJSON(STORAGE_KEYS.favorites, []);
  const history = readJSON(STORAGE_KEYS.history, []);

  const theme = settings.theme ?? (prefersDark() ? 'dark' : 'light');
  store.set({
    theme,
    autoAdvance: settings.autoAdvance ?? false,
    volume: settings.volume ?? 0.8,
    favorites: Array.isArray(favorites) ? favorites : [],
    history: Array.isArray(history) ? history : [],
  });
}
