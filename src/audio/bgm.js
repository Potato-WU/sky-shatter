// BGM：Pascal Belisle《platformer_level03》(loop) —— 授权免费使用，需署名
// 首次交互后淡入循环播放；M 键与原版静音开关同步。
// 曲目：SunnyLand Music Pack（Luis Zuno / ansimuz，可商用免署名）
const TRACKS = {
  forest: { src: 'assets/audio/bgm-forest.ogg', gain: 0.34 },
  castle: { src: 'assets/audio/bgm-castle.ogg', gain: 0.3 },
  crimson: { src: 'assets/audio/bgm-crimson.ogg', gain: 0.32 },
  snow: { src: 'assets/audio/bgm-snow.ogg', gain: 0.32 },
  cavern: { src: 'assets/audio/bgm-cavern.ogg', gain: 0.3 },
  boss: { src: 'assets/audio/bgm-boss.ogg', gain: 0.38 },
};

let el = null;
let current = 'forest';
let muted = false;
let started = false;
let currentGain = null;

function ensure(src) {
  if (!el) {
    el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    el.addEventListener('error', () => {
      /* 离线单文件模式下可能无外部 audio 文件，静默降级 */
    });
  }
  if (!el.src.endsWith(src)) el.src = src;
  return el;
}

function fadeTo(target, ms = 900) {
  if (!el) return;
  const t0 = performance.now();
  const from = el.volume;
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (target - from) * k));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function playBGM(theme = 'forest') {
  if (typeof location !== 'undefined' && location.protocol === 'file:' && !window.__AUDIO_EMBED__) {
    return;
  }
  const t = TRACKS[theme] || TRACKS.forest;
  current = theme;
  const a = ensure(t.src);
  a.playbackRate = t.rate || 1;
  started = true;
  if (!muted) {
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    fadeTo(currentGain ?? t.gain);
  }
}

export function setBgmVolume(v01) {
  const t = TRACKS[current] || TRACKS.forest;
  const g = Math.max(0, Math.min(1, v01)) * 0.6;
  currentGain = g;
  if (el && !muted) fadeTo(g, 200);
  void t;
}

let bossMode = false;
export function setBossMusic(on) {
  if (bossMode === !!on) return;
  bossMode = !!on;
  playBGM(bossMode ? 'boss' : current === 'boss' ? 'forest' : current);
}
export function currentTheme() {
  return current;
}

export function toggleBGM() {
  muted = !muted;
  try {
    localStorage.setItem('hk.bgm.muted', muted ? '1' : '0');
  } catch {}
  if (muted) fadeTo(0, 260);
  else if (started) playBGM(current);
  return muted;
}

export function bgmInfo() {
  return el ? { src: el.src.split('/').pop(), volume: +el.volume.toFixed(2), paused: el.paused, rate: el.playbackRate, muted } : null;
}

export function initBGM() {
  window.__BGM_INFO__ = bgmInfo;
  muted = (() => {
    try {
      return localStorage.getItem('hk.bgm.muted') === '1';
    } catch {
      return false;
    }
  })();
  const kick = () => {
    window.removeEventListener('pointerdown', kick);
    window.removeEventListener('keydown', kick);
    playBGM(current);
  };
  window.addEventListener('pointerdown', kick, { once: true });
  window.addEventListener('keydown', kick, { once: true });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) toggleBGM();
  });
}
