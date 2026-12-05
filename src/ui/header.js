/**
 * টপবার — ব্র্যান্ড, সার্চ, থিম/ইম্পোর্ট/সেটিংস অ্যাকশন।
 */

import { icon } from '../core/icons.js';

export class Header {
  /**
   * @param {HTMLElement} container
   * @param {{onSearch: (value:string)=>void, onToggleTheme: ()=>void, onOpenImport: ()=>void, onOpenSettings: ()=>void, theme: string}} handlers
   */
  constructor(container, handlers) {
    this.handlers = handlers;
    this.container = container;
    this._build();
  }

  _build() {
    const brand = document.createElement('div');
    brand.className = 'brand';
    brand.innerHTML = `
      <span class="brand__mark">${icon('satellite', { size: 20 })}</span>
      <span class="brand__text">
        <span class="brand__name">সুপার ফাস্ট IPTV</span>
        <span class="brand__tag">বাংলা · খেলা · বিশ্ব — সব এক জায়গায়</span>
      </span>`;

    const search = document.createElement('div');
    search.className = 'search';
    search.innerHTML = `
      <span class="search__icon">${icon('search', { size: 17 })}</span>
      <input class="search__input" id="globalSearch" type="search" placeholder="চ্যানেল খুঁজুন…" autocomplete="off" aria-label="চ্যানেল খুঁজুন">
      <button class="search__clear" type="button" aria-label="মুছুন">${icon('x', { size: 15 })}</button>`;

    const input = search.querySelector('input');
    const clear = search.querySelector('.search__clear');
    input.addEventListener('input', () => {
      clear.classList.toggle('show', Boolean(input.value));
      this.handlers.onSearch(input.value);
    });
    clear.addEventListener('click', () => {
      input.value = '';
      clear.classList.remove('show');
      this.handlers.onSearch('');
      input.focus();
    });
    this.input = input;

    const actions = document.createElement('div');
    actions.className = 'topbar__actions';

    const themeBtn = document.createElement('button');
    themeBtn.className = 'icon-btn';
    themeBtn.type = 'button';
    themeBtn.id = 'themeToggle';
    themeBtn.setAttribute('aria-label', 'থিম বদলান');
    themeBtn.innerHTML = icon(this.handlers.theme === 'dark' ? 'sun' : 'moon', { size: 19 });

    const importBtn = document.createElement('button');
    importBtn.className = 'icon-btn';
    importBtn.type = 'button';
    importBtn.id = 'importBtn';
    importBtn.setAttribute('aria-label', 'M3U ইম্পোর্ট করুন');
    importBtn.innerHTML = icon('download', { size: 19 });

    const settingsBtn = document.createElement('button');
    settingsBtn.className = 'icon-btn';
    settingsBtn.type = 'button';
    settingsBtn.id = 'settingsBtn';
    settingsBtn.setAttribute('aria-label', 'সেটিংস');
    settingsBtn.innerHTML = icon('settings', { size: 19 });

    themeBtn.addEventListener('click', () => this.handlers.onToggleTheme());
    importBtn.addEventListener('click', () => this.handlers.onOpenImport());
    settingsBtn.addEventListener('click', () => this.handlers.onOpenSettings());

    actions.append(themeBtn, importBtn, settingsBtn);

    this.container.append(brand, search, actions);
    this.themeBtn = themeBtn;
  }

  /** থিম আইকন হালনাগাদ */
  setTheme(theme) {
    this.themeBtn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon', { size: 19 });
  }

  /** সার্চ মান বসান (প্রোগ্রামাটিক) */
  setSearch(value) {
    if (this.input.value !== value) this.input.value = value;
    this.input.nextElementSibling.classList.toggle('show', Boolean(value));
  }
}
