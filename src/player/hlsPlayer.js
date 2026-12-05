/**
 * HLS প্লেয়ার — hls.js (UMD গ্লোবাল `Hls`) এর উপর নির্ভরশীল পাতলা র‍্যাপার।
 *
 * দায়িত্ব:
 *  - স্ট্রিম লোড, প্লে/পজ, ভলিউম, মিউট
 *  - কোয়ালিটি (লেভেল) নিয়ন্ত্রণ
 *  - ফ্যাটাল এররে অটো-রিকভারি ও পুনঃচেষ্টা
 *  - স্টেট মেশিন (idle → loading → playing/paused/buffering → error)
 *
 * ইভেন্ট: `statechange`, `error`, `levels`, `timeupdate`
 */

import { HLS_OPTIONS } from '../core/config.js';
import { clamp } from '../core/utils.js';

export const PLAYER_STATE = {
  IDLE: 'idle',
  LOADING: 'loading',
  PLAYING: 'playing',
  PAUSED: 'paused',
  BUFFERING: 'buffering',
  ERROR: 'error',
  ENDED: 'ended',
};

const MAX_NETWORK_RETRIES = 3;

export class HlsPlayer extends EventTarget {
  constructor(video) {
    super();
    this.video = video;
    this.hls = null;
    this.state = PLAYER_STATE.IDLE;
    this.levels = [];
    this.currentLevel = -1;
    this.url = '';
    this._volume = 0.8;
    this._muted = false;
    this._networkRetries = 0;
    this._mediaRetries = 0;

    this._bindVideoEvents();
  }

  /* ---------------- ইভেন্ট ---------------- */

  _bindVideoEvents() {
    const { video } = this;
    video.addEventListener('playing', () => this._setState(PLAYER_STATE.PLAYING));
    video.addEventListener('pause', () => {
      if (this.state !== PLAYER_STATE.IDLE && this.state !== PLAYER_STATE.ENDED) {
        this._setState(PLAYER_STATE.PAUSED);
      }
    });
    video.addEventListener('waiting', () => {
      if (this.state === PLAYER_STATE.PLAYING) this._setState(PLAYER_STATE.BUFFERING);
    });
    video.addEventListener('canplay', () => {
      if (this.state === PLAYER_STATE.BUFFERING || this.state === PLAYER_STATE.LOADING) {
        this._setState(PLAYER_STATE.PLAYING);
      }
    });
    video.addEventListener('ended', () => this._setState(PLAYER_STATE.ENDED));
    video.addEventListener('error', () => {
      if (this.state !== PLAYER_STATE.ERROR && this.state !== PLAYER_STATE.IDLE) {
        this._fail(this.video.error?.message || 'মিডিয়া প্লে করা যাচ্ছে না');
      }
    });
  }

  _setState(next, detail = {}) {
    if (this.state === next) return;
    const prev = this.state;
    this.state = next;
    this.dispatchEvent(
      new CustomEvent('statechange', { detail: { state: next, prev, ...detail } }),
    );
  }

  /* ---------------- লোড ---------------- */

  load(url) {
    if (!url) return;
    this.stop();
    this.url = url;
    this._networkRetries = 0;
    this._mediaRetries = 0;
    this._setState(PLAYER_STATE.LOADING);

    const { video } = this;

    if (window.Hls?.isSupported?.()) {
      this._loadWithHls(url);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      this._loadNative(url);
    } else {
      this._fail('এই ব্রাউজারে HLS সাপোর্ট নেই');
    }
  }

  _loadWithHls(url) {
    const hls = new Hls({ ...HLS_OPTIONS });
    this.hls = hls;

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      this.levels = hls.levels ? [...hls.levels] : [];
      this.currentLevel = hls.currentLevel;
      this.dispatchEvent(new CustomEvent('levels', { detail: { levels: this.levels } }));
      this._applyVolume();
      this._play();
    });

    hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
      this.currentLevel = data.level;
      this.dispatchEvent(
        new CustomEvent('levelchange', {
          detail: { level: data.level, levels: this.levels },
        }),
      );
    });

    hls.on(Hls.Events.ERROR, (_event, data) => this._onHlsError(data));

    hls.loadSource(url);
    hls.attachMedia(this.video);
  }

  _loadNative(url) {
    this.video.src = url;
    this._applyVolume();
    this._play();
  }

  _play() {
    const result = this.video.play();
    if (result?.catch) {
      result.catch(() => {
        // অটোপ্লে নিষিদ্ধ হলে নীরব করে আবার চেষ্টা
        this.video.muted = true;
        this._muted = true;
        this.video.play().catch(() => this._fail('প্লেব্যাক শুরু করা যায়নি'));
        this.dispatchEvent(new CustomEvent('mutedchange', { detail: { muted: true } }));
      });
    }
  }

  _onHlsError(data) {
    if (!data?.fatal) return;
    const HlsRef = window.Hls;
    if (data.type === HlsRef.ErrorTypes.NETWORK_ERROR) {
      this._setState(PLAYER_STATE.BUFFERING);
      this._networkRetries += 1;
      if (this._networkRetries > MAX_NETWORK_RETRIES) {
        this._fail('নেটওয়ার্কে সংযোগ ব্যর্থ — স্ট্রিম লোড হচ্ছে না');
        return;
      }
      this.hls?.startLoad();
    } else if (data.type === HlsRef.ErrorTypes.MEDIA_ERROR) {
      this._mediaRetries += 1;
      if (this._mediaRetries > 1) {
        this._fail('মিডিয়া ডিকোড ত্রুটি');
        return;
      }
      this.hls?.recoverMediaError();
    } else {
      this._fail('স্ট্রিম লোড করা যাচ্ছে না');
    }
  }

  _fail(message) {
    this._setState(PLAYER_STATE.ERROR, { message });
    this.dispatchEvent(new CustomEvent('error', { detail: { message } }));
  }

  /* ---------------- নিয়ন্ত্রণ ---------------- */

  play() {
    if (!this.url) return;
    this.video.play().catch(() => {});
  }

  pause() {
    this.video.pause();
  }

  toggle() {
    if (this.video.paused) this.play();
    else this.pause();
  }

  retry() {
    if (this.url) this.load(this.url);
  }

  stop() {
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.video.removeAttribute('src');
    this.video.load();
    this.levels = [];
    this.currentLevel = -1;
    this._networkRetries = 0;
    this._mediaRetries = 0;
    this._setState(PLAYER_STATE.IDLE);
  }

  /* ---------------- ভলিউম ---------------- */

  _applyVolume() {
    this.video.volume = clamp(this._volume, 0, 1);
    this.video.muted = this._muted;
  }

  setVolume(value) {
    this._volume = clamp(value, 0, 1);
    if (this._volume > 0 && this._muted) {
      this._muted = false;
      this.dispatchEvent(new CustomEvent('mutedchange', { detail: { muted: false } }));
    }
    this._applyVolume();
  }

  get volume() {
    return this._volume;
  }

  get muted() {
    return this._muted;
  }

  toggleMute() {
    this._muted = !this._muted;
    this._applyVolume();
    this.dispatchEvent(new CustomEvent('mutedchange', { detail: { muted: this._muted } }));
    return this._muted;
  }

  /* ---------------- কোয়ালিটি ---------------- */

  setLevel(index) {
    if (!this.hls) return;
    this.hls.currentLevel = index;
    this.currentLevel = index;
    this.dispatchEvent(
      new CustomEvent('levelchange', { detail: { level: index, levels: this.levels } }),
    );
  }

  /** লেভেলের আকার (পিক্সেল) দিয়ে সাজানো */
  sortedLevels() {
    return this.levels
      .map((level, index) => ({ ...level, index }))
      .sort((a, b) => (b.height || 0) - (a.height || 0));
  }

  /* ---------------- তথ্য ---------------- */

  get isLive() {
    return this.video.duration === Infinity || Boolean(this.hls?.liveSyncPosition);
  }

  get currentTime() {
    return this.video.currentTime || 0;
  }
}
