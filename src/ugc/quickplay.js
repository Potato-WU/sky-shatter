// 零门槛试玩悬浮栏：一键切关 / 切主角 / 轻松试玩（无限血+魂力）/ 屏幕手柄 / 打开工坊
import { buildLevels } from '../content/levels.js';
import { playBGM } from '../audio/bgm.js';

const CSS = `
#qp-root{position:fixed;top:10px;right:148px;z-index:72;font-family:system-ui,-apple-system,'PingFang SC',sans-serif;color:#e4f7ee}
#qp-toggle{
  all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;
  padding:6px 12px;border-radius:999px;font-size:12.5px;font-weight:700;letter-spacing:.5px;
  background:rgba(7,26,24,.88);border:1px solid rgba(142,243,197,.55);color:#b9ffe2;
  box-shadow:0 4px 16px rgba(0,0,0,.45);backdrop-filter:blur(6px);
}
#qp-toggle:hover{background:rgba(14,48,42,.95);border-color:#9df0c2}
#qp-panel{
  margin-top:8px;width:274px;padding:12px;border-radius:12px;
  background:rgba(6,20,19,.94);border:1px solid rgba(142,243,197,.35);
  box-shadow:0 12px 32px rgba(0,0,0,.6);backdrop-filter:blur(8px);
  display:none;flex-direction:column;gap:10px;
}
#qp-panel.open{display:flex}
body.ugc-editor-open #qp-root{display:none}
.qp-sec-lbl{font-size:11px;color:#82b3a3;font-weight:700;letter-spacing:.6px;margin-bottom:4px}
.qp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
.qp-row{display:flex;gap:6px;flex-wrap:wrap}
.qp-btn{
  all:unset;cursor:pointer;text-align:center;padding:5px 7px;border-radius:7px;font-size:11.5px;font-weight:600;
  background:rgba(255,255,255,.06);border:1px solid rgba(157,240,194,.22);color:#d8f5ea;
  transition:background .12s,border-color .12s;
}
.qp-btn:hover{background:rgba(110,230,180,.18);border-color:rgba(157,240,194,.5)}
.qp-btn.on{background:linear-gradient(180deg,#a6f7d2,#66d3a5);color:#042016;border-color:#b8ffe0;font-weight:800}
.qp-btn.grow{flex:1}
#qp-vpad{position:fixed;inset:0;z-index:55;pointer-events:none;display:none}
#qp-vpad.on{display:block}
#qp-vpad .pad{position:fixed;bottom:16px;display:flex;gap:10px;pointer-events:none}
#qp-vpad .pad-l{left:16px;align-items:flex-end}
#qp-vpad .pad-r{right:16px;display:grid;gap:8px;grid-template-columns:auto auto;grid-template-areas:"sub dash" "atk jump";align-items:end}
#qp-vpad button{
  pointer-events:auto;user-select:none;-webkit-user-select:none;touch-action:none;
  width:50px;height:50px;border-radius:50%;border:1px solid rgba(157,240,194,.5);
  background:rgba(6,26,24,.68);color:#c8ffe4;font-size:15px;font-weight:700;cursor:pointer;
  display:grid;place-items:center;backdrop-filter:blur(4px);
}
#qp-vpad button:active{background:rgba(110,230,180,.42);color:#04170f}
#qp-vpad [data-act="jump"]{grid-area:jump;width:62px;height:62px;font-size:18px;border-color:#9df0c2}
#qp-vpad [data-act="atk"]{grid-area:atk}
#qp-vpad [data-act="dash"]{grid-area:dash}
#qp-vpad [data-act="sub"]{grid-area:sub}
`;

const KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  down: 'ArrowDown',
  jump: 'Space',
  atk: 'KeyJ',
  dash: 'KeyL',
  sub: 'KeyK',
};

function sendKey(code, down) {
  window.dispatchEvent(
    new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code,
      key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function ensureStarted() {
  const g = window.HK && window.HK.game && window.HK.game();
  if (g && !g.started) {
    sendKey('Space', true);
    setTimeout(() => sendKey('Space', false), 40);
  }
}

export function installQuickPlay() {
  if (document.getElementById('qp-root')) return;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);

  const builtin = buildLevels();
  const root = document.createElement('div');
  root.id = 'qp-root';
  root.innerHTML = `
    <button id="qp-toggle" type="button">🎮 零门槛试玩</button>
    <div id="qp-panel" role="dialog" aria-label="零门槛试玩面板">
      <div>
        <div class="qp-sec-lbl">一键选关（即点即玩）</div>
        <div class="qp-grid" id="qp-maps">
          ${builtin
            .map(
              (m, i) =>
                `<button class="qp-btn${i === 0 ? ' on' : ''}" data-map="${m.id}" type="button">${m.name.split(' · ')[0]}</button>`,
            )
            .join('')}
        </div>
      </div>
      <div>
        <div class="qp-sec-lbl">切换主角</div>
        <div class="qp-row" id="qp-heroes">
          <button class="qp-btn grow on" data-hero="fox" type="button">🦊 苔灯狐</button>
          <button class="qp-btn grow" data-hero="heroine" type="button">⚔️ 桥畔少女</button>
        </div>
      </div>
      <div>
        <div class="qp-sec-lbl">辅助与工具</div>
        <div class="qp-row">
          <button class="qp-btn grow" id="qp-god" type="button">🛡️ 轻松模式：关</button>
          <button class="qp-btn grow" id="qp-pad-btn" type="button">🕹️ 屏幕手柄：关</button>
        </div>
        <div class="qp-row" style="margin-top:5px">
          <button class="qp-btn grow" id="qp-workshop" type="button">🛠️ 碎章工坊</button>
          <button class="qp-btn" id="qp-keys" type="button">❓ 按键</button>
          <button class="qp-btn" id="qp-mute" type="button">🔊 音效</button>
        </div>
      </div>
    </div>`;

  const vpad = document.createElement('div');
  vpad.id = 'qp-vpad';
  vpad.innerHTML = `
    <div class="pad pad-l">
      <button data-act="left" type="button">←</button>
      <button data-act="right" type="button">→</button>
      <button data-act="down" type="button">下</button>
    </div>
    <div class="pad pad-r">
      <button data-act="sub" type="button">术</button>
      <button data-act="dash" type="button">冲</button>
      <button data-act="atk" type="button">锤</button>
      <button data-act="jump" type="button">跳</button>
    </div>`;

  document.body.append(root, vpad);

  const panel = root.querySelector('#qp-panel');
  const toggleBtn = root.querySelector('#qp-toggle');
  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('open');
  });

  // 地图直达
  root.querySelectorAll('[data-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.map;
      root.querySelectorAll('[data-map]').forEach((b) => b.classList.toggle('on', b === btn));
      ensureStarted();
      const ugc = window.__UGC__;
      if (id === 'campaign') {
        if (ugc && ugc.state && ugc.state.mode !== 'campaign') {
          ugc.closeWorkshop?.();
        }
        window.HK?.resetToCampaign?.();
        playBGM('forest');
      } else {
        const found = builtin.find((m) => m.id === id);
        if (found && found.spec && ugc?.playLevel) {
          ugc.playLevel(found.spec, { id: found.id, name: found.name, mode: 'story' }, { fromEditor: false, count: false });
        }
      }
      panel.classList.remove('open');
    });
  });

  // 主角切换
  root.querySelectorAll('[data-hero]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hero = btn.dataset.hero;
      root.querySelectorAll('[data-hero]').forEach((b) => b.classList.toggle('on', b === btn));
      window.HK?.setHero?.(hero);
      try {
        localStorage.setItem('hk.hero', hero);
      } catch {}
    });
  });

  // 轻松试玩（防卡关：自动回满血+魂力）
  let easyMode = false;
  const godBtn = root.querySelector('#qp-god');
  godBtn.addEventListener('click', () => {
    easyMode = !easyMode;
    godBtn.classList.toggle('on', easyMode);
    godBtn.textContent = easyMode ? '🛡️ 轻松模式：开' : '🛡️ 轻松模式：关';
  });
  function easyLoop() {
    if (easyMode) {
      const g = window.HK && window.HK.game && window.HK.game();
      if (g && g.player) {
        if (g.player.dead) window.HK.restart?.();
        g.player.hp = g.player.maxHp;
        if (typeof g.player.soul === 'number') g.player.soul = Math.max(g.player.soul, 40);
      }
    }
    requestAnimationFrame(easyLoop);
  }
  requestAnimationFrame(easyLoop);

  // 屏幕虚拟手柄（若触屏层已存在则直接控制其显隐，避免双份重叠）
  const nativeTouch = document.getElementById('ugc-touch');
  let padOn = !!(window.__TOUCH__ && window.__TOUCH__.enabled);
  const padBtn = root.querySelector('#qp-pad-btn');
  if (padOn) {
    padBtn.classList.add('on');
    padBtn.textContent = '🕹️ 屏幕手柄：开';
  }
  padBtn.addEventListener('click', () => {
    padOn = !padOn;
    padBtn.classList.toggle('on', padOn);
    padBtn.textContent = padOn ? '🕹️ 屏幕手柄：开' : '🕹️ 屏幕手柄：关';
    if (nativeTouch && window.__TOUCH__ && window.__TOUCH__.enabled) {
      nativeTouch.style.display = padOn ? '' : 'none';
      vpad.classList.remove('on');
    } else {
      vpad.classList.toggle('on', padOn);
    }
  });
  vpad.querySelectorAll('[data-act]').forEach((b) => {
    const code = KEYS[b.dataset.act];
    if (!code) return;
    const dn = (e) => {
      e.preventDefault();
      ensureStarted();
      sendKey(code, true);
    };
    const up = (e) => {
      e.preventDefault();
      sendKey(code, false);
    };
    b.addEventListener('pointerdown', dn);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // 打开工坊 / 按键提示 / 静音
  root.querySelector('#qp-workshop').addEventListener('click', () => {
    panel.classList.remove('open');
    window.__UGC__?.openWorkshop?.();
  });
  root.querySelector('#qp-keys').addEventListener('click', () => {
    const g = window.HK && window.HK.game && window.HK.game();
    if (g) g.showKeys = !g.showKeys;
  });
  const muteBtn = root.querySelector('#qp-mute');
  muteBtn.addEventListener('click', () => {
    const m = window.__AUDIO__?.toggleBGM?.();
    muteBtn.textContent = m ? '🔇 已静音' : '🔊 音效';
  });

  return { root, vpad, toggle: () => panel.classList.toggle('open') };
}
