/**
 * চ্যানেল গ্রিড — ধাপে ধাপে (incremental) রেন্ডার + স্ক্রল সেন্টিনেল।
 * হাজারো চ্যানেলে DOM সীমিত থাকে, তাই পারফরম্যান্স ভালো থাকে।
 */

import { LIMITS } from '../core/config.js';
import { createChannelCard } from './channelCard.js';

export class ChannelGrid {
  /**
   * @param {HTMLElement} container
   * @param {{onPlay: (index:number)=>void, onToggleFavorite: (channel:object)=>void}} handlers
   */
  constructor(container, handlers) {
    this.container = container;
    this.handlers = handlers;
    this.channels = [];
    this.rendered = 0;
    this.favorites = new Set();
    this.activeIndex = -1;

    this.sentinel = document.createElement('div');
    this.sentinel.className = 'load-more-sentinel';
    this.sentinel.setAttribute('aria-hidden', 'true');

    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) this.loadMore();
      },
      { rootMargin: '700px 0px' },
    );
  }

  setFavorites(favorites) {
    this.favorites = favorites instanceof Set ? favorites : new Set(favorites);
  }

  /** তালিকা বদলান */
  render(channels) {
    this.channels = channels || [];
    this.rendered = 0;
    this.observer.disconnect();
    this.container.replaceChildren();
    this.container.append(this.sentinel);
    this.observer.observe(this.sentinel);
    this.loadMore();
  }

  loadMore() {
    if (!this.channels.length) return;
    const next = this.channels.slice(this.rendered, this.rendered + LIMITS.pageSize);
    if (!next.length) {
      this.observer.disconnect();
      this.sentinel.remove();
      return;
    }

    const fragment = document.createDocumentFragment();
    next.forEach((channel, offset) => {
      const index = this.rendered + offset;
      fragment.append(
        createChannelCard({
          channel,
          index,
          isActive: index === this.activeIndex,
          isFavorite: this.favorites.has(channel.url),
          onPlay: this.handlers.onPlay,
          onToggleFavorite: this.handlers.onToggleFavorite,
        }),
      );
    });

    this.container.insertBefore(fragment, this.sentinel);
    this.rendered += next.length;

    if (this.rendered >= this.channels.length) {
      this.observer.disconnect();
      this.sentinel.remove();
    }
  }

  /** সক্রিয় চ্যানেল হাইলাইট */
  setActive(index) {
    this.activeIndex = index;
    this.container.querySelectorAll('.channel-card.active').forEach((node) => {
      node.classList.remove('active');
      node.setAttribute('aria-pressed', 'false');
    });
    if (index < 0) return;

    const card = this.container.querySelector(`.channel-card[data-index="${index}"]`);
    if (!card) return;
    card.classList.add('active');
    card.setAttribute('aria-pressed', 'true');

    // শুধু দৃশ্যমান না থাকলে স্ক্রল করুন
    const rect = card.getBoundingClientRect();
    const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;
    if (!inView) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /** পছন্দের স্ট্যার পুনর্গণনা ছাড়াই হালনাগাদ */
  refreshFavorite(channel, isFavorite) {
    const card = this.container.querySelector(
      `.channel-card[data-url="${cssEscape(channel.url)}"]`,
    );
    const btn = card?.querySelector('.channel-card__fav');
    if (!btn) return;
    btn.classList.toggle('is-fav', isFavorite);
    btn.setAttribute('aria-pressed', String(isFavorite));
    btn.setAttribute('aria-label', isFavorite ? 'পছন্দ থেকে সরান' : 'পছন্দে যোগ করুন');
  }

  /** কার্ড আছে কিনা */
  hasCard(index) {
    return Boolean(this.container.querySelector(`.channel-card[data-index="${index}"]`));
  }
}

/** CSS সিলেক্টরে নিরাপদ স্ট্রিং */
function cssEscape(value) {
  return window.CSS?.escape ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&');
}
