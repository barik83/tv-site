/**
 * সাইডবার — মেনু (হোম/পছন্দ/হিস্টোরি) ও ক্যাটাগরি তালিকা।
 */

import { icon } from '../core/icons.js';
import { bnNumber } from '../core/utils.js';

const VIEWS = [
  { id: 'home', label: 'হোম', icon: 'home' },
  { id: 'favorites', label: 'পছন্দ', icon: 'star' },
  { id: 'history', label: 'হিস্টোরি', icon: 'clock' },
];

export class Sidebar {
  /**
   * @param {HTMLElement} container
   * @param {{onSelect: (target: {type: 'view'|'category', id: string}) => void}} handlers
   */
  constructor(container, { onSelect }) {
    this.container = container;
    this.onSelect = onSelect;
    this.categories = [];
    this.activeId = 'all';
  }

  /** ক্যাটাগরি তালিকা সেট (ডেটা লোডের পর) */
  render(categories) {
    this.categories = categories || [];
    const scrollTop = this.container.scrollTop;
    this.container.replaceChildren();
    this.container.append(this._buildViews(), this._buildCategories(), this._buildFooter());
    this.container.scrollTop = scrollTop;
    this.setActive(this.activeId);
  }

  _buildViews() {
    const section = document.createElement('div');
    section.className = 'nav-section';
    const title = document.createElement('div');
    title.className = 'nav-section__title';
    title.textContent = 'মেনু';
    section.append(title);

    VIEWS.forEach((view) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.dataset.view = view.id;
      btn.innerHTML = `<span class="nav-item__icon">${icon(view.icon, { size: 18 })}</span>
        <span class="nav-item__label">${view.label}</span>`;
      btn.addEventListener('click', () => this.onSelect({ type: 'view', id: view.id }));
      section.append(btn);
    });
    return section;
  }

  _buildCategories() {
    const section = document.createElement('div');
    section.className = 'nav-section';
    const title = document.createElement('div');
    title.className = 'nav-section__title';
    title.textContent = 'ক্যাটাগরি';
    section.append(title);

    const all = [
      {
        id: 'all',
        label: 'সব চ্যানেল',
        icon: 'sparkles',
        count: this.categories.reduce((sum, c) => sum + c.count, 0),
      },
      ...this.categories,
    ];

    all.forEach((category) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.dataset.category = category.id;
      btn.innerHTML = `<span class="nav-item__icon">${icon(category.icon, { size: 18 })}</span>
        <span class="nav-item__label">${category.label}</span>
        <span class="nav-item__count">${bnNumber(category.count)}</span>`;
      btn.addEventListener('click', () => this.onSelect({ type: 'category', id: category.id }));
      section.append(btn);
    });
    return section;
  }

  _buildFooter() {
    const footer = document.createElement('div');
    footer.className = 'sidebar__footer';
    footer.textContent = 'সুপার ফাস্ট IPTV · v2.0.0 — সব চ্যানেল ক্রেডিট তাদের মালিকদের।';
    return footer;
  }

  /** সক্রিয় আইটেম হাইলাইট */
  setActive(id) {
    this.activeId = id;
    this.container.querySelectorAll('.nav-item.active').forEach((node) => {
      node.classList.remove('active');
      node.removeAttribute('aria-current');
    });
    const active =
      this.container.querySelector(`[data-view="${id}"]`) ||
      this.container.querySelector(`[data-category="${id}"]`);
    if (active) {
      active.classList.add('active');
      active.setAttribute('aria-current', 'page');
    }
  }
}
