// 入口：先启动逆向还原的原游戏，再挂 UGC 工坊层。
import './core/game.js';
import { createUGC } from './ugc/ui.js';
import { installTouchControls } from './ugc/touch.js';
import { installQuickPlay } from './ugc/quickplay.js';
import { loadArt } from './art/assets.js';
import { initBGM, playBGM } from './audio/bgm.js';
import { BUILTIN_LEVELS } from './content/levels.js';
import * as MODEL from './ugc/model.js';
import * as AUDIO from './audio/bgm.js';

function boot() {
  try {
    window.__A11Y_SHAKE__ = Number(localStorage.getItem('hk.a11y.shake') ?? '100') / 100;
    window.__A11Y_FLASH__ = localStorage.getItem('hk.a11y.flash') === '1' ? 0.45 : 1;
    window.__LEVELS__ = { BUILTIN_LEVELS };
    window.__MODEL__ = MODEL;
    window.__UGC__ = createUGC();
    loadArt().then(() => {
      // 素材到位后重烘地形（瓦片贴图要重画）
      try { window.HK?.rebuildTerrainOnly?.(); } catch (e) { console.warn(e); }
    });
    window.__AUDIO__ = AUDIO;
    initBGM();
    AUDIO.setBgmVolume(Number(localStorage.getItem('hk.audio.vol') ?? '100') / 100);
    window.__TOUCH__ = installTouchControls({ onWorkshop: () => window.__UGC__.openWorkshop() });
    window.__QUICKPLAY__ = installQuickPlay();
    // 触屏设备上隐藏键盘提示（右侧那一列），改成触屏按键
    if (window.__TOUCH__?.enabled) window.HK.game().showKeys = false;
    console.log('[hollow-mario] 苔灯工坊 ready · window.__UGC__');
  } catch (e) {
    console.error('[hollow-mario] UGC 启动失败', e);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
