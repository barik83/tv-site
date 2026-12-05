/**
 * প্লেয়ার প্যানেল — ভিডিও শেল, কন্ট্রোল, নাউ-প্লেয়িং তথ্য।
 * HlsPlayer কে UI সংগে যুক্ত করে।
 */

import { icon } from '../core/icons.js';
import { HlsPlayer, PLAYER_STATE } from '../player/hlsPlayer.js';

const OVERLAYS = {
  idle: 'overlayIdle',
  loading: 'overlayLoading',
  error: 'overlayError',
};

export class PlayerPanel {
  /**
   * @param {{onPrev: ()=>void, onNext: ()=>void, onToggleFavorite: (channel:object)=>void, onVolumeChange: (v:number)=>void, onQualityChange: (level:number)=>void}} handlers
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.shell = document.getElementById('playerShell');
    this.video = document.getElementById('video');
    this.liveBadge = document.getElementById('liveBadge');
    this.npLogo = document.getElementById('npLogo');
    this.npName = document.getElementById('npName');
    this.npGroup = document.getElementById('npGroup');
    this.npFavBtn = document.getElementById('npFavBtn');
    this.playPauseBtn = document.getElementById('playPauseBtn');
    this.prevBtn = document.getElementById('prevBtn');
    this.nextBtn = document.getElementById('nextBtn');
    this.muteBtn = document.getElementById('muteBtn');
    this.volumeRange = document.getElementById('volumeRange');
    this.qualitySelect = document.getElementById('qualitySelect');
    this.pipBtn = document.getElementById('pipBtn');
    this.fullscreenBtn = document.getElementById('fullscreenBtn');

    this.player = new HlsPlayer(this.video);
    this.currentChannel = null;
    this._autoAdvanceTimer = null;

    // স্ট্যাটিক ওভারলে আইকন (data-icon অ্যাট্রিবিউট)
    this.shell.querySelectorAll('[data-icon]').forEach((node) => {
      node.innerHTML = icon(node.dataset.icon, { size: 26 });
    });

    this._wire();
  }

  _wire() {
    const { player } = this;

    player.addEventListener('statechange', (event) => this._onState(event.detail));
    player.addEventListener('error', () => {
      /* স্টেটচেঞ্জেই এরর ওভারলে দেখানো হয় */
    });
    player.addEventListener('levels', (event) => this._renderQuality(event.detail.levels));
    player.addEventListener('levelchange', (event) => {
      this.qualitySelect.value = String(event.detail.level);
    });
    player.addEventListener('mutedchange', () => this._renderMute());

    this.playPauseBtn.addEventListener('click', () => player.toggle());
    this.prevBtn.addEventListener('click', () => this.handlers.onPrev());
    this.nextBtn.addEventListener('click', () => this.handlers.onNext());
    this.muteBtn.addEventListener('click', () => player.toggleMute());
    this.volumeRange.addEventListener('input', () => {
      const value = Number(this.volumeRange.value) / 100;
      player.setVolume(value);
      this.handlers.onVolumeChange(value);
    });
    this.qualitySelect.addEventListener('change', () => {
      this.handlers.onQualityChange(Number(this.qualitySelect.value));
    });
    this.pipBtn.addEventListener('click', () => this.togglePip());
    this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
    this.video.addEventListener('click', () => player.toggle());

    // মোবাইলে ট্যাপ করলে কন্ট্রোল দৃশ্যমান
    let controlsTimer = null;
    this.shell.addEventListener('pointerdown', () => {
      this.shell.classList.add('show-controls');
      clearTimeout(controlsTimer);
      controlsTimer = setTimeout(() => this.shell.classList.remove('show-controls'), 3200);
    });

    document.getElementById('retryBtn').addEventListener('click', () => player.retry());
    document.getElementById('nextErrorBtn').addEventListener('click', () => this.handlers.onNext());

    this.npFavBtn.addEventListener('click', () => {
      if (this.currentChannel) this.handlers.onToggleFavorite(this.currentChannel);
    });

    document.addEventListener('fullscreenchange', () => this._renderFullscreen());
    if (!document.pictureInPictureEnabled) this.pipBtn.hidden = true;

    this._renderPlayPause();
    this._renderMute();
    this._renderFullscreen();
  }

  /* ---------------- চ্যানেল ---------------- */

  play(channel) {
    this.currentChannel = channel;
    this._renderNowPlaying(channel);
    this.liveBadge.hidden = false;
    this.player.load(channel.url);
  }

  stop() {
    this.currentChannel = null;
    this.player.stop();
    this.npName.textContent = 'চ্যানেল সিলেক্ট করুন';
    this.npGroup.textContent = 'লাইভ টিভি';
    const fallback = document.createElement('span');
    fallback.className = 'now-playing__logo now-playing__logo--fallback';
    fallback.textContent = '–';
    fallback.setAttribute('aria-hidden', 'true');
    this.npLogo.replaceWith(fallback);
    this.npLogo = fallback;
    this.liveBadge.hidden = true;
    this.npFavBtn.setAttribute('aria-pressed', 'false');
    this.npFavBtn.classList.remove('icon-btn--active');
    this.npFavBtn.innerHTML = icon('star', { size: 19 });
  }

  _renderNowPlaying(channel) {
    this.npName.textContent = channel.name;
    this.npGroup.textContent = channel.group;

    if (channel.logo) {
      const img = document.createElement('img');
      img.className = 'now-playing__logo';
      img.src = channel.logo;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener(
        'error',
        () => {
          const fallback = document.createElement('span');
          fallback.className = 'now-playing__logo now-playing__logo--fallback';
          fallback.textContent = channel.name.charAt(0).toUpperCase();
          fallback.setAttribute('aria-hidden', 'true');
          img.replaceWith(fallback);
          this.npLogo = fallback;
        },
        { once: true },
      );
      this.npLogo.replaceWith(img);
      this.npLogo = img;
    } else {
      const fallback = document.createElement('span');
      fallback.className = 'now-playing__logo now-playing__logo--fallback';
      fallback.textContent = channel.name.charAt(0).toUpperCase();
      fallback.setAttribute('aria-hidden', 'true');
      this.npLogo.replaceWith(fallback);
      this.npLogo = fallback;
    }

    this.setFavorite(this._isFavorite(channel));
  }

  _isFavorite(channel) {
    return Boolean(this.favoriteUrls?.has(channel.url));
  }

  setFavorite(isFavorite) {
    this.npFavBtn.setAttribute('aria-pressed', String(isFavorite));
    this.npFavBtn.classList.toggle('icon-btn--active', isFavorite);
    this.npFavBtn.innerHTML = icon(isFavorite ? 'heart' : 'star', { size: 19 });
    this.npFavBtn.setAttribute('aria-label', isFavorite ? 'পছন্দ থেকে সরান' : 'পছন্দে যোগ করুন');
  }

  syncFavorites(favoriteUrls) {
    this.favoriteUrls = favoriteUrls;
    if (this.currentChannel) this.setFavorite(favoriteUrls.has(this.currentChannel.url));
  }

  /* ---------------- স্টেট ---------------- */

  _onState({ state, message }) {
    this.shell.classList.toggle('is-paused', state === PLAYER_STATE.PAUSED);
    this.shell.classList.toggle('is-idle', state === PLAYER_STATE.IDLE);

    // সব ওভারলে লুকান
    Object.values(OVERLAYS).forEach((id) => {
      document.getElementById(id).hidden = true;
    });

    if (state === PLAYER_STATE.IDLE) {
      document.getElementById(OVERLAYS.idle).hidden = false;
    } else if (state === PLAYER_STATE.LOADING) {
      document.getElementById(OVERLAYS.loading).hidden = false;
      document.getElementById('loadingText').textContent = 'লোড হচ্ছে…';
    } else if (state === PLAYER_STATE.BUFFERING) {
      document.getElementById(OVERLAYS.loading).hidden = false;
      document.getElementById('loadingText').textContent = 'বাফার হচ্ছে…';
    } else if (state === PLAYER_STATE.ERROR) {
      document.getElementById(OVERLAYS.error).hidden = false;
      document.getElementById('errorText').textContent = message || 'অজানা ত্রুটি';
    } else if (state === PLAYER_STATE.ENDED) {
      document.getElementById(OVERLAYS.idle).hidden = false;
      this.liveBadge.hidden = true;
    }

    // এরর হলে ঐচ্ছিক অটো-অ্যাডভান্স
    clearTimeout(this._autoAdvanceTimer);
    if (state === PLAYER_STATE.ERROR) {
      this._autoAdvanceTimer = setTimeout(() => {
        if (this.player.state === PLAYER_STATE.ERROR) this.handlers.onAutoAdvance?.();
      }, 4000);
    }

    if (state === PLAYER_STATE.PLAYING || state === PLAYER_STATE.PAUSED) {
      this.liveBadge.hidden = false;
    }

    this._renderPlayPause();
  }

  _renderPlayPause() {
    const playing = this.player.state === PLAYER_STATE.PLAYING;
    this.playPauseBtn.innerHTML = icon(playing ? 'pause' : 'play', { size: 19 });
    this.playPauseBtn.setAttribute('aria-label', playing ? 'পজ করুন' : 'প্লে করুন');
  }

  _renderMute() {
    const muted = this.player.muted;
    this.muteBtn.innerHTML = icon(muted ? 'volumeX' : 'volume', { size: 19 });
    this.muteBtn.setAttribute('aria-label', muted ? 'আনমিউট' : 'মিউট');
    this.muteBtn.classList.toggle('is-active', muted);
  }

  _renderFullscreen() {
    const active = Boolean(document.fullscreenElement);
    this.fullscreenBtn.innerHTML = icon(active ? 'minimize' : 'maximize', { size: 19 });
    this.fullscreenBtn.setAttribute('aria-label', active ? 'ফুলস্ক্রিন বন্ধ' : 'ফুলস্ক্রিন');
  }

  _renderQuality(levels) {
    if (!levels || levels.length < 2) {
      this.qualitySelect.hidden = true;
      return;
    }
    const sorted = this.player.sortedLevels();
    const options = [{ index: -1, label: 'অটো' }, ...sorted].map((level) => {
      const label = level.height ? `${level.height}p` : `লেভেল ${level.index + 1}`;
      return { index: level.index, label };
    });
    this.qualitySelect.replaceChildren(
      ...options.map((option) => {
        const el = document.createElement('option');
        el.value = String(option.index);
        el.textContent = option.label;
        return el;
      }),
    );
    this.qualitySelect.value = String(this.player.currentLevel);
    this.qualitySelect.hidden = false;
  }

  /* ---------------- নিয়ন্ত্রণ ---------------- */

  setVolume(value) {
    this.volumeRange.value = String(Math.round(value * 100));
  }

  togglePip() {
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else {
      this.video.requestPictureInPicture?.().catch(() => {});
    }
  }

  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      this.shell.requestFullscreen?.().catch(() => {});
    }
  }
}
