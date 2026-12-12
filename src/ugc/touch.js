// 触屏操作层：横屏布局 + 一组互不遮挡的按键 + 竖屏引导。
// 原游戏只认键盘（window keydown/keyup + event.code），这里按同样的 code 派发合成事件。
const PRESS_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  jump: 'Space',
  atk: 'KeyJ',
  dash: 'KeyL',
  sub: 'KeyK',
};

function press(code, down) {
  const ev = new KeyboardEvent(down ? 'keydown' : 'keyup', {
    code,
    key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

const CSS = `
#ugc-touch{position:fixed;inset:0;z-index:50;pointer-events:none;
  font-family:system-ui,-apple-system,'PingFang SC',sans-serif;
  --b:clamp(44px,10.5vh,62px); --jump:clamp(56px,13.5vh,80px);}
#ugc-touch .pad{position:fixed;display:flex;gap:var(--gap,10px);pointer-events:none;
  bottom:max(14px,env(safe-area-inset-bottom));}
#ugc-touch .pad-left{left:max(14px,env(safe-area-inset-left));align-items:flex-end;}
#ugc-touch .pad-right{right:max(14px,env(safe-area-inset-right));
  display:grid;gap:var(--gap,8px);align-items:end;justify-items:center;
  grid-template-columns:auto auto;
  grid-template-areas:"sub dash" "atk jump";}
#ugc-touch button{
  pointer-events:auto;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;
  width:var(--b);height:var(--b);border-radius:50%;
  border:1px solid rgba(157,240,194,.45);
  background:rgba(6,26,24,.55);color:#c8ffe4;
  font-size:clamp(13px,2.1vh,17px);letter-spacing:1px;
  backdrop-filter:blur(4px);touch-action:none;
  display:grid;place-items:center;padding:0;
}
#ugc-touch button:active{background:rgba(110,230,180,.38);color:#04170f}
#ugc-touch [data-act="sub"]{grid-area:sub;opacity:.9}
#ugc-touch [data-act="dash"]{grid-area:dash;opacity:.9}
#ugc-touch [data-act="atk"]{grid-area:atk}
#ugc-touch .pad-left [data-act="down"]{
  width:calc(var(--b) * 0.82);height:calc(var(--b) * 0.82);
  font-size:clamp(11px,1.8vh,14px);opacity:.82;align-self:flex-end;
}
#ugc-touch [data-act="jump"]{grid-area:jump;width:var(--jump);height:var(--jump);
  border-color:rgba(157,240,194,.75);font-size:clamp(15px,2.6vh,20px)}
#ugc-touch-workshop{
  position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);
  pointer-events:auto;width:auto;height:32px;border-radius:999px;padding:0 14px;
  font-size:12.5px;letter-spacing:1px;color:#b8ffe0;border:1px solid rgba(157,240,194,.5);
  background:rgba(6,24,22,.78);backdrop-filter:blur(4px);
}
/* 竖屏：藏掉所有按键，换成横屏引导 */
body.ugc-portrait #ugc-touch .pad,
body.ugc-portrait #ugc-touch-workshop{display:none}
body.ugc-editor-open #ugc-touch{display:none}
#ugc-launch{display:none !important}
#ugc-rotate{position:fixed;inset:0;z-index:80;display:none;place-items:center;
  background:radial-gradient(circle at 50% 40%,#0b2426 0%,#030b0c 70%);color:#cfe9e0;text-align:center}
body.ugc-portrait #ugc-rotate{display:grid}
#ugc-rotate .inner{display:grid;justify-items:center;gap:18px;padding:20px}
#ugc-rotate .phone{width:56px;height:96px;border:3px solid #9df0c2;border-radius:10px;
  box-shadow:0 0 28px rgba(157,240,194,.35);animation:ugc-rot 2.4s ease-in-out infinite}
@keyframes ugc-rot{0%,35%{transform:rotate(0)}65%,100%{transform:rotate(90deg)}}
#ugc-rotate h3{margin:0;font-size:19px;letter-spacing:3px;font-weight:400;color:#eafff5}
#ugc-rotate p{margin:0;font-size:13px;line-height:1.9;color:#7fa79b;max-width:300px}
#ugc-rotate button{all:unset;cursor:pointer;margin-top:4px;padding:10px 22px;border-radius:999px;
  border:1px solid rgba(157,240,194,.55);color:#06231b;font-size:14px;font-weight:700;
  background:linear-gradient(180deg,#b8ffe0,#6fd8ac)}
#ugc-rotate .tiny{font-size:11.5px;color:#5c7d74}
`;

export function installTouchControls({ onWorkshop } = {}) {
  const coarse =
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;
  if (!coarse) return { enabled: false };

  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);

  const root = document.createElement('div');
  root.id = 'ugc-touch';
  root.innerHTML = `
    <div class="pad pad-left">
      <button data-act="left">←</button>
      <button data-act="right">→</button>
      <button data-act="down" class="down">下</button>
    </div>
    <div class="pad pad-right">
      <button data-act="sub">术</button>
      <button data-act="dash">冲</button>
      <button data-act="atk">锤</button>
      <button data-act="jump">跳</button>
    </div>
    <button id="ugc-touch-workshop">工坊</button>`;

  const rotate = document.createElement('div');
  rotate.id = 'ugc-rotate';
  rotate.innerHTML = `
    <div class="inner">
      <div class="phone"></div>
      <h3>请横屏游玩</h3>
      <p>这个游戏是横版关卡，竖屏会把画面压成一条。<br>把手机横过来，或者点下面按钮进全屏横屏。</p>
      <button id="ugc-rotate-go">进入横屏</button>
      <button id="ugc-rotate-skip" style="margin-top:0;background:transparent;color:#9df0c2;border:1px solid rgba(157,240,194,.35);font-weight:500;font-size:12.5px;padding:7px 16px">仍然竖屏继续试玩</button>
      <span class="tiny">iPhone 需手动旋转；安卓/Chrome 可直接锁定</span>
    </div>`;

  document.body.classList.add('ugc-touch');
  document.body.append(root, rotate);

  // 横竖屏判定
  let bypassPortrait = false;
  const isPortrait = () => window.matchMedia('(orientation: portrait)').matches || innerHeight > innerWidth;
  const sync = () => document.body.classList.toggle('ugc-portrait', !bypassPortrait && isPortrait());
  sync();
  addEventListener('resize', sync);
  addEventListener('orientationchange', () => setTimeout(sync, 120));

  rotate.querySelector('#ugc-rotate-skip').addEventListener('click', () => {
    bypassPortrait = true;
    document.body.classList.remove('ugc-portrait');
  });

  rotate.querySelector('#ugc-rotate-go').addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {}
    try {
      await screen.orientation?.lock?.('landscape');
    } catch {}
    setTimeout(sync, 250);
  });

  for (const b of root.querySelectorAll('[data-act]')) {
    const code = PRESS_KEYS[b.dataset.act];
    if (!code) continue;
    const down = (e) => {
      e.preventDefault();
      try {
        b.setPointerCapture?.(e.pointerId);
      } catch {}
      press(code, true);
    };
    const up = (e) => {
      e.preventDefault();
      press(code, false);
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
    // 触屏长按不要弹出系统菜单
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  root.querySelector('#ugc-touch-workshop').addEventListener('click', () => onWorkshop?.());

  // 触屏没有键盘：点一下屏幕等于“按任意键开始”
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (document.body.classList.contains('ugc-portrait')) return;
      const g = window.HK && window.HK.game && window.HK.game();
      if (!g || g.started) return;
      if (e.target.closest && e.target.closest('button, input, textarea, .ugc-card')) return;
      press('Space', true);
      setTimeout(() => press('Space', false), 60);
    },
    true,
  );

  return {
    enabled: true,
    root,
    hide: () => root.classList.add('hidden'),
    show: () => root.classList.remove('hidden'),
    isPortrait,
  };
}
