/**
 * টোস্ট নোটিফিকেশন — ছোট, স্বয়ংক্রিয়ভাবে মুছে যাওয়া।
 */

import { icon } from '../core/icons.js';
import { LIMITS } from '../core/config.js';

let region = null;

function ensureRegion() {
  if (region && document.body.contains(region)) return region;
  region = document.createElement('div');
  region.className = 'toast-region';
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', 'নোটিফিকেশন');
  region.setAttribute('aria-live', 'polite');
  document.body.append(region);
  return region;
}

const TYPE_ICON = {
  success: 'check',
  error: 'alertTriangle',
  warn: 'alertTriangle',
  info: 'info',
};

/**
 * টোস্ট দেখান
 * @param {string} message
 * @param {{type?: 'success'|'error'|'warn'|'info', duration?: number, iconName?: string}} [options]
 */
export function toast(message, { type = 'info', duration = LIMITS.toastDuration, iconName } = {}) {
  const container = ensureRegion();
  const toastEl = document.createElement('div');
  toastEl.className = `toast toast--${type}`;
  toastEl.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const iconWrap = document.createElement('span');
  iconWrap.className = 'toast__icon';
  iconWrap.innerHTML = icon(iconName || TYPE_ICON[type] || 'info', { size: 18 });

  const text = document.createElement('span');
  text.className = 'toast__text';
  text.textContent = message;

  toastEl.append(iconWrap, text);
  container.append(toastEl);

  // ভিজ্যুয়াল ওভারফ্লো রোধে পুরনো টোস্ট সরান
  while (container.children.length > 4) {
    container.firstElementChild?.remove();
  }

  const remove = () => {
    toastEl.classList.add('toast--out');
    toastEl.addEventListener('animationend', () => toastEl.remove(), { once: true });
    setTimeout(() => toastEl.remove(), 300);
  };

  const timer = setTimeout(remove, duration);
  toastEl.addEventListener('click', () => {
    clearTimeout(timer);
    remove();
  });

  return remove;
}
