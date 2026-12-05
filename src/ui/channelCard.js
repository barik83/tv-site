/**
 * চ্যানেল কার্ড — লোগো, নাম, গ্রুপ, পছন্দ বাটন ও প্লে ওভারলে।
 * সব ইউজার-নির্ভর টেক্সট textContent দিয়ে বসে (XSS প্রতিরোধ)।
 */

import { icon } from '../core/icons.js';
import { initial } from '../core/utils.js';

function makeFallback(name) {
  const span = document.createElement('span');
  span.className = 'channel-card__logo channel-card__logo--fallback';
  span.textContent = initial(name);
  span.setAttribute('aria-hidden', 'true');
  return span;
}

/**
 * @param {object} params
 * @param {object} params.channel
 * @param {number} params.index
 * @param {boolean} params.isActive
 * @param {boolean} params.isFavorite
 * @param {(index: number) => void} params.onPlay
 * @param {(channel: object) => void} params.onToggleFavorite
 */
export function createChannelCard({
  channel,
  index,
  isActive,
  isFavorite,
  onPlay,
  onToggleFavorite,
}) {
  const card = document.createElement('div');
  card.className = `channel-card${isActive ? ' active' : ''}`;
  card.dataset.index = String(index);
  card.dataset.url = channel.url;
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `${channel.name} প্লে করুন`);
  card.setAttribute('aria-pressed', String(isActive));

  let logo;
  if (channel.logo) {
    logo = document.createElement('img');
    logo.className = 'channel-card__logo';
    logo.src = channel.logo;
    logo.alt = '';
    logo.loading = 'lazy';
    logo.decoding = 'async';
    logo.referrerPolicy = 'no-referrer';
    logo.addEventListener('error', () => card.replaceChild(makeFallback(channel.name), logo), {
      once: true,
    });
  } else {
    logo = makeFallback(channel.name);
  }

  const name = document.createElement('div');
  name.className = 'channel-card__name';
  name.textContent = channel.name;
  name.title = channel.name;

  const group = document.createElement('div');
  group.className = 'channel-card__group';
  group.textContent = channel.group;

  const fav = document.createElement('button');
  fav.type = 'button';
  fav.className = `channel-card__fav${isFavorite ? ' is-fav' : ''}`;
  fav.setAttribute('aria-label', isFavorite ? 'পছন্দ থেকে সরান' : 'পছন্দে যোগ করুন');
  fav.setAttribute('aria-pressed', String(isFavorite));
  fav.innerHTML = icon('star', { size: 15 });
  fav.addEventListener('click', (event) => {
    event.stopPropagation();
    onToggleFavorite(channel);
  });

  const play = document.createElement('span');
  play.className = 'channel-card__play';
  play.setAttribute('aria-hidden', 'true');
  play.innerHTML = `<span class="channel-card__play-icon">${icon('play', { size: 18 })}</span>`;

  card.append(logo, name, group, fav, play);

  card.addEventListener('click', () => onPlay(index));
  card.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onPlay(index);
      }
    },
    { passive: true },
  );

  return card;
}
