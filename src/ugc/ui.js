// 碎章工坊 · UGC 界面层：关卡列表 / 编辑器 / 试玩 / 分享码。
// 与原游戏共用一个 canvas（#game），编辑器另开自己的 canvas 覆盖在上面。
import { store } from './store.js';
import { playBGM, setBossMusic } from '../audio/bgm.js';
import {
  TILE_INFO,
  ENTITY_INFO,
  ENTITY_MAP,
  blankLevel,
  encodeSpec,
  decodeSpec,
  renderThumb,
  specStats,
} from './model.js';
import { LevelEditor } from './editor.js';

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

export function createUGC() {
  const HK = window.HK;
  if (!HK) throw new Error('HK 未就绪');

  const state = {
    mode: 'campaign', // campaign | workshop | editor | play
    tab: 'levels',
    editor: null,
    entry: null,
    play: null,
  };

  /* ---------------- 骨架 DOM ---------------- */

  const heroPick = el('div');
  heroPick.id = 'hero-pick';
  heroPick.innerHTML = `
    <span class="lbl">主角</span>
    <button data-hero="fox" class="on">苔灯狐</button>
    <button data-hero="heroine">桥畔少女</button>`;

  const launch = el('div');
  launch.id = 'ugc-launch';
  launch.innerHTML = '<button data-act="open"><span>按 U · 碎章工坊（造关卡）</span><kbd>U</kbd></button>';

  const app = el('section');
  app.id = 'ugc-app';
  app.className = 'hidden';
  app.innerHTML = `
    <header class="ugc-top">
      <div class="ugc-brand"><span class="ugc-dot"></span>碎章工坊<small>UGC WORKSHOP</small></div>
      <div class="ugc-tabs">
        <button data-tab="adventure">冒险</button>
        <button data-tab="levels">我的关卡</button>
        <button data-tab="new">新建关卡</button>
        <button data-tab="import">分享码导入</button>
        <button data-tab="settings">设置</button>
      </div>
      <div class="ugc-top-right">
        <span id="ugc-author-chip"></span>
        <button class="ugc-btn ghost" data-act="to-campaign">回原版战役<kbd>R</kbd></button>
        <button class="ugc-btn" data-act="close">关工坊<kbd>Esc</kbd></button>
      </div>
    </header>
    <main id="ugc-main"></main>`;

  const playBar = el('div');
  playBar.id = 'ugc-play';
  playBar.className = 'hidden';
  playBar.innerHTML = `
    <span class="name">试玩</span>
    <span class="timer">0.0s</span>
    <span class="hint">目标：抵达终点 / 击败 Boss</span>
    <button data-act="retry">重试<kbd>R</kbd></button>
    <button data-act="exit-play">返回<kbd>Esc</kbd></button>`;

  const modal = el('div');
  modal.id = 'ugc-modal';
  modal.className = 'hidden';

  const toast = el('div');
  toast.id = 'ugc-toast';

  document.body.append(heroPick, launch, app, playBar, modal, toast);

  const main = app.querySelector('#ugc-main');
  const chip = app.querySelector('#ugc-author-chip');

  /* ---------------- 小工具 ---------------- */

  let toastTimer = 0;
  function say(text) {
    toast.textContent = text;
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 1900);
  }

  function closeModal() {
    modal.classList.add('hidden');
    modal.innerHTML = '';
  }

  function openModal({ title, desc, body, actions = [] }) {
    modal.innerHTML = '';
    const box = el('div', 'ugc-modal-box');
    box.append(el('h3', null, title));
    if (desc) box.append(el('p', null, desc));
    if (body) box.append(body);
    const row = el('div', 'row');
    for (const a of actions) {
      const b = el('button', 'ugc-btn ' + (a.cls || ''), a.label);
      b.addEventListener('click', () => {
        if (a.keepOpen !== true) closeModal();
        a.onClick?.();
      });
      row.append(b);
    }
    box.append(row);
    modal.append(box);
    modal.classList.remove('hidden');
    return modal;
  }

  function isTyping(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  /* ---------------- 工坊列表 ---------------- */

  function refreshChip() {
    const author = store.config().author || '匿名旅人';
    chip.textContent = `作者：${author}`;
  }

  function showWorkshop() {
    state.mode = 'workshop';
    document.body.classList.add('ugc-editor-open');
    launch.style.display = 'none';
    app.classList.remove('hidden');
    playBar.classList.add('hidden');
    refreshChip();
    if (state.editor) {
      state.editor.close();
      state.editor = null;
    }
    setTab(state.tab === 'levels' ? 'levels' : state.tab);
  }

  function setTab(tab) {
    state.tab = tab;
    app.querySelectorAll('.ugc-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    main.innerHTML = '';
    if (tab === 'adventure') renderAdventure();
    else if (tab === 'levels') renderLevels();
    else if (tab === 'new') renderNew();
    else if (tab === 'import') renderImport();
    else if (tab === 'settings') renderSettings();
  }

  function levelCard(entry) {
    const card = el('div', 'ugc-card');
    const st = store.statOf(entry.id);
    const stats = specStats(entry.spec);
    card.innerHTML = `
      <div class="thumb"><span class="badge">${stats.enemies} 敌人 · ${stats.coins} 金币</span></div>
      <div class="body">
        <div class="name"></div>
        <div class="meta">
          <span class="author"></span>
          <span>游玩 ${st.plays}</span>
          <span>通关 ${st.clears}</span>
          ${st.bestMs ? `<span>最佳 ${(st.bestMs / 1000).toFixed(1)}s</span>` : ''}
        </div>
        <div class="acts">
          <button class="ugc-btn primary" data-act="play">试玩</button>
          <button class="ugc-btn" data-act="edit">编辑</button>
          <button class="ugc-btn" data-act="code">分享</button>
          <button class="ugc-btn" data-act="dup">复制</button>
          <button class="ugc-btn danger" data-act="del">删除</button>
        </div>
      </div>`;
    const thumb = card.querySelector('.thumb');
    thumb.style.backgroundImage = `url(${store.thumbOf(entry)})`;
    card.querySelector('.name').textContent = entry.name;
    card.querySelector('.author').textContent = `by ${entry.author}`;
    card.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const act = b.dataset.act;
        if (act === 'play') playLevel(entry.spec, entry);
        else if (act === 'edit') openEditor(entry.spec, entry);
        else if (act === 'code') showCode(entry);
        else if (act === 'dup') {
          store.duplicate(entry.id);
          say('已复制一份');
          renderLevels();
        } else if (act === 'del') {
          openModal({
            title: '删除这张关卡？',
            desc: `《${entry.name}》会从本地关卡库里消失，分享码仍然有效。`,
            actions: [
              { label: '取消' },
              {
                label: '确认删除',
                cls: 'danger',
                onClick: () => {
                  store.remove(entry.id);
                  renderLevels();
                  say('已删除');
                },
              },
            ],
          });
        }
      });
    });
    card.addEventListener('dblclick', () => playLevel(entry.spec, entry));
    return card;
  }

  function renderAdventure() {
    const { BUILTIN_LEVELS } = window.__LEVELS__;
    const hero = el('div', 'ugc-hero');
    hero.style.flexDirection = 'column';
    hero.style.alignItems = 'stretch';
    hero.append(el('h2', null, '冒险'));
    hero.append(
      el(
        'p',
        null,
        '六张地图（雾林 / 钟楼 / 熔窟 / 雪岭 / 洞窟 + 原版战役），三种玩法。每张图有独立的小怪与守关 Boss。',
      ),
    );
    // 模式
    const modeRow = el('div', 'ed-row');
    modeRow.style.maxWidth = '520px';
    const modes = [
      ['story', '剧情'],
      ['timed', '计时（120 秒内通关）'],
      ['endless', '无尽（活下来）'],
    ];
    const cur = localStorage.getItem('hk.mode') || 'story';
    for (const [id, label] of modes) {
      const b = el('button', 'ugc-btn' + (id === cur ? ' primary' : ''), label);
      b.addEventListener('click', () => {
        localStorage.setItem('hk.mode', id);
        modeRow.querySelectorAll('button').forEach((x) => x.classList.remove('primary'));
        b.classList.add('primary');
        say('玩法：' + label);
      });
      modeRow.append(b);
    }
    hero.append(modeRow);
    main.append(hero);

    const grid = el('div', 'ugc-grid');
    main.append(grid);
    for (const lv of BUILTIN_LEVELS) {
      const card = el('div', 'ugc-card');
      card.innerHTML = `
        <div class="thumb"><span class="badge"></span></div>
        <div class="body">
          <div class="name"></div>
          <div class="meta"><span class="theme"></span><span class="stat"></span></div>
          <div class="acts"><button class="ugc-btn primary" data-act="play">开始</button>
          <button class="ugc-btn" data-act="edit">在工坊里改</button></div>
        </div>`;
      const themeName = { forest: '雾林', castle: '钟楼', crimson: '熔窟', snow: '雪岭', cavern: '洞窟' }[lv.theme] || lv.theme;
      card.querySelector('.name').textContent = lv.name;
      card.querySelector('.badge').textContent = themeName;
      card.querySelector('.theme').textContent = lv.id === 'campaign' ? '原版战役' : '内置关卡';
      card.querySelector('.stat').textContent =
        lv.id === 'campaign' ? '完整 Boss 战' : '新地图';
      const thumb = card.querySelector('.thumb');
      resolveBuiltinSpec(lv)
        .then((sp) => {
          try {
            const { renderThumb } = window.__MODEL__;
            thumb.style.backgroundImage = `url(${renderThumb(sp, 320, 128)})`;
            thumb.style.backgroundSize = '100% 100%';
          } catch {}
        })
        .catch(() => {});
      thumb.style.background = {
        forest: 'linear-gradient(160deg,#0d2f2a,#061613)',
        castle: 'linear-gradient(160deg,#1b2233,#080b12)',
        crimson: 'linear-gradient(160deg,#33131a,#0d0507)',
      }[lv.theme] || 'linear-gradient(160deg,#0d2f2a,#061613)';
      card.querySelector('[data-act="play"]').addEventListener('click', async () => {
        const spec = await resolveBuiltinSpec(lv);
        playLevel(spec, { id: 'builtin:' + lv.id, name: lv.name }, { theme: lv.theme, mode: localStorage.getItem('hk.mode') || 'story' });
      });
      card.querySelector('[data-act="edit"]').addEventListener('click', async () => {
        const spec = await resolveBuiltinSpec(lv);
        openEditor(spec, { name: lv.name });
      });
      grid.append(card);
    }
  }

  async function resolveBuiltinSpec(lv) {
    if (lv.spec) return lv.spec;
    if (lv.source === 'campaign') {
      if (window.__CAMPAIGN_TEMPLATE__) return JSON.parse(JSON.stringify(window.__CAMPAIGN_TEMPLATE__));
      const r = await fetch('./assets/campaign.level.json', { cache: 'no-store' });
      return r.json();
    }
    return lv.build();
  }

  function renderLevels() {
    const levels = store.seedSamples();
    const hero = el('div', 'ugc-hero');
    hero.append(
      el('h2', null, '关卡库'),
      el(
        'p',
        null,
        `自己造一张庭院，或者玩别人的。${levels.length} 张关卡保存在本机（B 站 Toy 宿主里会自动云同步）。双击卡片直接试玩。`,
      ),
    );
    main.append(hero);
    const grid = el('div', 'ugc-grid');
    main.append(grid);
    for (const entry of levels) grid.append(levelCard(entry));
    if (!levels.length) main.append(el('div', 'ugc-empty', '还没有关卡。点「新建关卡」开始。'));
    refreshChip();
  }

  function renderNew() {
    const cfg = store.config();
    const box = el('div', 'ugc-hero');
    box.style.flexDirection = 'column';
    box.style.alignItems = 'stretch';
    box.append(el('h2', null, '新建关卡'));
    box.append(
      el(
        'p',
        null,
        '从一张空白庭院开始：地面已经铺好，先画地形，再放敌人、苔灯和终点，最后点「试玩」。',
      ),
    );
    const card = el('div', 'ugc-card');
    card.style.maxWidth = '460px';
    card.style.margin = '8px 0 30px';
    card.innerHTML = `
      <div class="body">
        <div class="ed-field"><label>关卡名</label><input id="nl-name" maxlength="24" /></div>
        <div class="ed-field"><label>作者署名</label><input id="nl-author" maxlength="16" /></div>
        <div class="ed-row">
          <button class="ugc-btn primary" id="nl-go">空白庭院</button>
          <button class="ugc-btn" id="nl-campaign">以原版战役为模板</button>
        </div>
        <div class="ed-stats">原版战役模板 = 通关时那张完整地图（176×70 格），可以直接在上面改。</div>
      </div>`;
    box.append(card);
    main.append(box);
    const nameInput = card.querySelector('#nl-name');
    const authorInput = card.querySelector('#nl-author');
    nameInput.value = '我的庭院';
    authorInput.value = cfg.author || '';
    card.querySelector('#nl-go').addEventListener('click', () => {
      const name = nameInput.value.trim() || '我的庭院';
      const author = authorInput.value.trim() || '匿名旅人';
      store.saveConfig({ author });
      const spec = blankLevel(name, author);
      openEditor(spec, { name, author });
    });
    card.querySelector('#nl-campaign').addEventListener('click', async () => {
      try {
        // 单文件发布版把战役模板内联在 window.__CAMPAIGN_TEMPLATE__ 里
        const spec = window.__CAMPAIGN_TEMPLATE__
          ? JSON.parse(JSON.stringify(window.__CAMPAIGN_TEMPLATE__))
          : await (async () => {
              const r = await fetch('./assets/campaign.level.json', { cache: 'no-store' });
              if (!r.ok) throw new Error('no file');
              return r.json();
            })();
        spec.name = nameInput.value.trim() || '苔灯庭园 · 改';
        spec.author = authorInput.value.trim() || '匿名旅人';
        store.saveConfig({ author: spec.author });
        openEditor(spec, { name: spec.name, author: spec.author });
      } catch (e) {
        say('没有找到战役模板文件，改用空白庭院');
        openEditor(blankLevel(nameInput.value.trim() || '我的庭院', authorInput.value.trim() || '匿名旅人'), {});
      }
    });
  }

  function renderSettings() {
    const { setBgmVolume } = window.__AUDIO__ || {};
    const hero = el('div', 'ugc-hero');
    hero.style.flexDirection = 'column';
    hero.style.alignItems = 'stretch';
    hero.append(el('h2', null, '手感与无障碍'));
    hero.append(el('p', null, '这些设置会影响打击反馈：震屏、闪光、音量。'));
    // 主角切换（触屏上左下角那排会隐藏，这里保留入口）
    const heroRow = el('div', 'ed-row');
    heroRow.style.maxWidth = '520px';
    const heroNames = { fox: '苔灯狐', heroine: '桥畔少女' };
    const curHero = window.HK.heroId();
    for (const id of ['fox', 'heroine']) {
      const b = el('button', 'ugc-btn' + (id === curHero ? ' primary' : ''), heroNames[id]);
      b.addEventListener('click', () => {
        window.HK.setHero(id);
        try { localStorage.setItem('hk.hero', id); } catch {}
        heroRow.querySelectorAll('button').forEach((x) => x.classList.remove('primary'));
        b.classList.add('primary');
        say('主角换成「' + heroNames[id] + '」');
      });
      heroRow.append(b);
    }
    hero.append(el('p', null, '主角'), heroRow);

    const card = el('div', 'ugc-card');
    card.style.maxWidth = '520px';
    const shake = Number(localStorage.getItem('hk.a11y.shake') ?? '100');
    const flash = localStorage.getItem('hk.a11y.flash') === '1';
    const vol = Number(localStorage.getItem('hk.audio.vol') ?? '100');
    card.innerHTML = `
      <div class="body">
        <div class="ed-field"><label>震屏强度：<b id="sv">${shake}%</b></label>
          <input id="s-shake" type="range" min="0" max="100" value="${shake}" /></div>
        <label class="ed-check"><input id="s-flash" type="checkbox" ${flash ? 'checked' : ''} /> 减少闪光（通关/受击白闪减半）</label>
        <div class="ed-field"><label>BGM 音量：<b id="vv">${vol}%</b></label>
          <input id="s-vol" type="range" min="0" max="100" value="${vol}" /></div>
        <div class="ed-stats">按 M 可随时静音。设置立即生效并保存在本机。</div>
      </div>`;
    hero.append(card);
    main.append(hero);
    const apply = () => {
      const v = Number(card.querySelector('#s-shake').value);
      const f = card.querySelector('#s-flash').checked;
      const a = Number(card.querySelector('#s-vol').value);
      card.querySelector('#sv').textContent = v + '%';
      card.querySelector('#vv').textContent = a + '%';
      window.__A11Y_SHAKE__ = v / 100;
      window.__A11Y_FLASH__ = f ? 0.45 : 1;
      localStorage.setItem('hk.a11y.shake', String(v));
      localStorage.setItem('hk.a11y.flash', f ? '1' : '0');
      localStorage.setItem('hk.audio.vol', String(a));
      setBgmVolume?.(a / 100);
    };
    card.querySelectorAll('input').forEach((i) => i.addEventListener('input', apply));
    apply();
  }

  function renderImport() {
    const hero = el('div', 'ugc-hero');
    hero.style.flexDirection = 'column';
    hero.style.alignItems = 'stretch';
    hero.append(el('h2', null, '分享码导入'));
    hero.append(el('p', null, '把别人给你的 HM1.xxx 分享码贴进来，解码后直接进编辑器。'));
    const ta = el('textarea');
    ta.placeholder = 'HM1.eyJ2IjoxLCJuYW1lIjoi...';
    ta.style.cssText =
      'width:min(720px,90%);height:160px;background:#04100f;color:#cfe9e0;border:1px solid rgba(150,240,210,.2);border-radius:10px;padding:12px;font-family:ui-monospace,monospace;font-size:12px;';
    const row = el('div', 'ed-row');
    row.style.maxWidth = '720px';
    const go = el('button', 'ugc-btn primary', '解码并编辑');
    go.style.flex = '0 0 auto';
    go.addEventListener('click', () => {
      const spec = decodeSpec(ta.value);
      if (!spec) {
        say('分享码解析失败');
        return;
      }
      openEditor(spec, { name: spec.name, author: spec.author });
    });
    row.append(go);
    hero.append(ta, row);
    main.append(hero);
  }

  function showCode(entry) {
    const code = encodeSpec(entry.spec);
    const ta = el('textarea');
    ta.value = code;
    ta.readOnly = true;
    openModal({
      title: `《${entry.name}》分享码`,
      desc: `长度 ${code.length} 字。对方在「分享码导入」里粘贴即可拿到同一张地图。`,
      body: ta,
      actions: [
        {
          label: '复制',
          cls: 'primary',
          keepOpen: true,
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(code);
              say('已复制到剪贴板');
            } catch {
              ta.select();
              say('请手动 Ctrl+C');
            }
          },
        },
        { label: '关闭' },
      ],
    });
    ta.focus();
    ta.select();
  }

  /* ---------------- 编辑器 ---------------- */

  function openEditor(spec, entry = {}) {
    state.mode = 'editor';
    launch.style.display = 'none';
    app.classList.remove('hidden');
    playBar.classList.add('hidden');
    document.body.classList.add('ugc-editor-open');
    app.querySelectorAll('.ugc-tabs button').forEach((b) => b.classList.remove('on'));
    main.innerHTML = '';

    const coarse =
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
    const wrap = el('div', 'ed' + (coarse ? ' ed-touch' : ''));
    const left = el('aside', 'ed-left' + (coarse ? '' : ' on'));
    const stage = el('div', 'ed-stage');
    const canvas = el('canvas');
    const status = el('div', 'ed-status', '准备就绪');
    const right = el('aside', 'ed-right');
    const tabs = el('div', 'ed-tabs');
    tabs.innerHTML = coarse
      ? '<button data-panel="left">绘制</button>' +
        '<button data-panel="right">设置</button>' +
        '<button data-panel="none" class="on">全屏</button>'
      : '';
    stage.append(canvas, status);
    wrap.append(left, stage, right, tabs);
    main.append(wrap);
    if (coarse) {
      tabs.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const which = b.dataset.panel;
        tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        left.classList.toggle('on', which === 'left');
        right.classList.toggle('on', which === 'right');
        requestAnimationFrame(() => editor.resize());
      });
    }

    // 左：地形 + 实体
    const help = el('div', 'ed-stats');
    help.style.cssText = 'border:0;padding:0 0 6px;line-height:1.75;';
    help.innerHTML = coarse
      ? '单指点按/拖动绘制 · 双指捏合缩放平移 · 长按擦除<br>双击放大 · 底部「设置」里保存 / 试玩'
      : '左键画 · 右键擦 · 空格拖拽平移 · 滚轮缩放<br>Alt+左键取样 · Ctrl+Z 撤销 · T 试玩';
    left.append(help);
    left.append(el('h4', null, '地形'));
    const tiles = el('div', 'ed-tiles');
    left.append(tiles);
    left.append(el('h4', null, '实体'));
    const ents = el('div', 'ed-ents');
    left.append(ents);

    // 右：工具
    right.append(el('h4', null, '工具'));
    const tools = el('div', 'ed-tools');
    right.append(tools);
    const TOOLS = [
      ['brush', '笔刷 B'],
      ['rect', '矩形 R'],
      ['fill', '油漆桶 F'],
      ['entity', '实体 E'],
      ['start', '出生点 S'],
      ['goal', '终点 G'],
      ['arena', 'Boss 场地 A'],
      ['pan', '平移 空格'],
    ];
    if (coarse) {
      const zoomIn = el('button', null, '放大 ＋');
      const zoomOut = el('button', null, '缩小 −');
      zoomIn.addEventListener('click', () => editor.zoomBy(1.35));
      zoomOut.addEventListener('click', () => editor.zoomBy(1 / 1.35));
      tools.append(zoomIn, zoomOut);
    }
    for (const [id, label] of TOOLS) {
      const b = el('button', null, label);
      b.dataset.tool = id;
      b.addEventListener('click', () => {
        editor.tool = id;
        tools.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      });
      tools.append(b);
    }

    right.append(el('h4', null, '关卡信息'));
    const fName = el('input');
    fName.maxLength = 24;
    fName.value = spec.name || '我的庭院';
    const fAuthor = el('input');
    fAuthor.maxLength = 16;
    fAuthor.value = spec.author || store.config().author || '';
    const fNote = el('textarea');
    fNote.rows = 2;
    fNote.maxLength = 80;
    fNote.value = spec.note || '';
    fNote.style.cssText = 'resize:vertical;min-height:44px;';
    const field = (label, input) => {
      const f = el('div', 'ed-field');
      f.append(el('label', null, label), input);
      return f;
    };
    right.append(field('名字', fName), field('作者', fAuthor), field('留言（显示在关卡库）', fNote));
    right.append(el('h4', null, '关卡的「话」'));
    const tabletInp = el('input');
    tabletInp.maxLength = 60;
    tabletInp.value = '旅人到此一游。';
    tabletInp.addEventListener('input', () => {
      editor.tabletText = tabletInp.value;
    });
    const weaponSel = el('select');
    weaponSel.innerHTML = '<option value="shell">回旋龟壳</option><option value="spore">毒蘑喷雾</option><option value="fire">火焰花</option>';
    weaponSel.style.cssText = 'width:100%;padding:6px 8px;border-radius:7px;border:1px solid var(--ugc-line);background:rgba(2,10,10,.6);color:#cfe9e0;font-size:12.5px;';
    weaponSel.addEventListener('change', () => {
      editor.weapon = weaponSel.value;
    });
    right.append(field('路碑留言（放路碑时写入）', tabletInp), field('武器类型（放武器时）', weaponSel));


    const dashChk = el('input');
    dashChk.type = 'checkbox';
    dashChk.checked = !(spec.rules && spec.rules.dash === 0);
    const dashRow = el('label', 'ed-check');
    dashRow.append(dashChk, el('span', null, '允许冲刺（L / I 无敌闪避）'));
    dashRow.style.cssText += 'border:1px solid var(--ugc-line);border-radius:8px;padding:7px 9px;';

    const timeInp = el('input');
    timeInp.type = 'number';
    timeInp.min = '0';
    timeInp.max = '600';
    timeInp.value = String((spec.rules && spec.rules.time) || 0);
    timeInp.style.cssText = 'width:88px;padding:5px 8px;';

    const bossChk = el('input');
    bossChk.type = 'checkbox';
    bossChk.checked = !!(spec.rules && spec.rules.boss);
    const bossRow = el('label', 'ed-check');
    bossRow.append(bossChk, el('span', null, '启用 Boss（藤冠巨螳）'));
    bossRow.style.cssText += 'border:1px solid var(--ugc-line);border-radius:8px;padding:7px 9px;';
    right.append(bossRow, dashRow);
    const timeRow = el('div', 'ed-check');
    timeRow.append(el('span', null, '限时（秒，0 = 不限）'), timeInp);
    timeRow.style.cssText += 'border:1px solid var(--ugc-line);border-radius:8px;padding:7px 9px;';
    right.append(timeRow);

    right.append(el('h4', null, '操作'));
    const row1 = el('div', 'ed-row');
    const bSave = el('button', 'ugc-btn', '保存');
    const bTest = el('button', 'ugc-btn primary', '试玩 T');
    const bCode = el('button', 'ugc-btn', '导出码');
    const bBack = el('button', 'ugc-btn', '回列表');
    row1.append(bSave, bTest);
    const row2 = el('div', 'ed-row');
    row2.append(bCode, bBack);
    const row3 = el('div', 'ed-row');
    const bUndo = el('button', 'ugc-btn', '撤销');
    const bRedo = el('button', 'ugc-btn', '重做');
    row3.append(bUndo, bRedo);
    const row4 = el('div', 'ed-row');
    const bGround = el('button', 'ugc-btn', '铺一层地面');
    const bClear = el('button', 'ugc-btn danger', '清空地形');
    row4.append(bGround, bClear);
    const row5 = el('div', 'ed-row');
    const bFit = el('button', 'ugc-btn', '适应窗口');
    const bJump = el('button', 'ugc-btn', '跳到出生点');
    row5.append(bFit, bJump);
    right.append(row1, row2, row3, row4, row5);

    const statsBox = el('div', 'ed-stats');
    right.append(statsBox);

    const editor = new LevelEditor(canvas, {
      onStatus: (t) => {
        status.textContent = t;
        if (t.includes('烘焙')) status.textContent = t;
      },
      onDirty: (dirty) => {
        bSave.textContent = dirty ? '保存 *' : '保存';
        updateStats();
      },
    });
    state.editor = editor;

    function updateStats() {
      const s = editor.stats();
      statsBox.innerHTML = `地形 ${s.solid} 实心格 · 尖刺 ${s.spike}<br>实体 ${s.spawns}（敌人 ${s.enemies} / 金币 ${s.coins}）<br>终点 ${editor.goal ? '已设置' : '未设置'} · Boss ${bossChk.checked ? '开' : '关'}`;
    }

    // 瓦片按钮
    for (const t of TILE_INFO) {
      const b = el('button', null, `<span class="sw" style="background:${t.color || 'transparent'}"></span>${t.name}`);
      b.title = `${t.hint}（快捷键 ${t.key}）`;
      b.addEventListener('click', () => {
        editor.tile = t.id;
        editor.tool = editor.tool === 'entity' ? 'brush' : editor.tool;
        editor.setEntity = null;
        tiles.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        ents.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      });
      tiles.append(b);
    }

    // 实体按钮
    for (const e of ENTITY_INFO) {
      const b = el('button', null, `<span class="sw" style="background:${e.color}"></span>${e.name}`);
      b.title = e.hint;
      b.addEventListener('click', () => {
        editor.entity = e.type;
        editor.tool = 'entity';
        ents.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        tiles.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        tools.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.tool === 'entity'));
      });
      ents.append(b);
    }

    // 键盘快捷键
    const onKey = (e) => {
      if (state.mode !== 'editor' || isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (e.code === 'KeyZ') {
          e.preventDefault();
          e.shiftKey ? editor.redo() : editor.undo();
          updateStats();
        } else if (e.code === 'KeyY') {
          e.preventDefault();
          editor.redo();
          updateStats();
        }
        return;
      }
      if (k === 'b') setTool('brush');
      else if (k === 'r') setTool('rect');
      else if (k === 'f') setTool('fill');
      else if (k === 'e') setTool('entity');
      else if (k === 's') setTool('start');
      else if (k === 'g') setTool('goal');
      else if (k === 'a') setTool('arena');
      else if (k === 't') doTest();
      else if (/^[0-9]$/.test(k)) {
        const t = TILE_INFO.find((x) => x.key === k);
        if (t) {
          editor.tile = t.id;
          setTool('brush');
        }
      }
    };
    const setTool = (id) => {
      editor.tool = id;
      tools.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.tool === id));
    };
    window.addEventListener('keydown', onKey);
    window.__UGC_KEYHOOK__ = onKey;
    editor._onEditorKey = onKey;

    function currentSpec() {
      editor.setMeta({
        name: fName.value.trim() || '我的庭院',
        author: fAuthor.value.trim() || '匿名旅人',
        note: fNote.value.trim(),
        rules: {
          boss: bossChk.checked ? 1 : 0,
          dash: dashChk.checked ? 1 : 0,
          time: Math.max(0, Math.min(600, Number(timeInp.value) || 0)),
        },
      });
      return editor.buildSpec();
    }

    function doSave() {
      const spec = currentSpec();
      const entrySaved = store.save(spec, {
        id: editor.meta.id || entry.id,
        name: spec.name,
        author: spec.author,
        note: spec.note,
      });
      editor.meta.id = entrySaved.id;
      editor.markDirty(false);
      updateStats();
      say(`已保存《${spec.name}》`);
      return entrySaved;
    }

    function doTest() {
      const spec = currentSpec();
      const saved = doSave();
      playLevel(spec, saved, { fromEditor: true, count: false });
    }

    bSave.addEventListener('click', doSave);
    bTest.addEventListener('click', doTest);
    bBack.addEventListener('click', () => {
      showWorkshop();
      setTab('levels');
    });
    bCode.addEventListener('click', () => {
      const spec = currentSpec();
      const saved = store.save(spec, { id: editor.meta.id || entry.id, name: spec.name, author: spec.author });
      editor.meta.id = saved.id;
      showCode(saved);
    });
    bUndo.addEventListener('click', () => {
      editor.undo();
      updateStats();
    });
    bRedo.addEventListener('click', () => {
      editor.redo();
      updateStats();
    });
    bGround.addEventListener('click', () => {
      editor.stampGround(62);
      updateStats();
    });
    bClear.addEventListener('click', () => {
      openModal({
        title: '清空地形？',
        desc: '只清瓦片，实体和终点会保留；可以用 Ctrl+Z 撤销。',
        actions: [
          { label: '取消' },
          {
            label: '清空',
            cls: 'danger',
            onClick: () => {
              editor.clearTiles();
              updateStats();
            },
          },
        ],
      });
    });
    bFit.addEventListener('click', () => editor.fit());
    bJump.addEventListener('click', () => editor.centerOn(editor.start.x / 32, editor.start.y / 32));

    bossChk.addEventListener('change', updateStats);

    // 启动编辑器
    requestAnimationFrame(() => {
      editor.open(spec, entry);
      updateStats();
      setTool('brush');
    });

    // 清理：离开编辑器时移除快捷键
    editor._teardown = () => {
      window.removeEventListener('keydown', onKey);
      if (window.__UGC_KEYHOOK__ === onKey) window.__UGC_KEYHOOK__ = null;
    };
  }

  /* ---------------- 试玩 ---------------- */

  function playLevel(spec, entry, { fromEditor = false, count = true, theme = 'forest', mode = 'story' } = {}) {
    const HKg = window.HK;
    state.mode = 'play';
    state.entry = entry || null;
    if (state.editor) {
      state.editor.close();
    }
    app.classList.add('hidden');
    launch.style.display = 'none';
    document.body.classList.remove('ugc-editor-open');
    const runSpec = JSON.parse(JSON.stringify(spec));
    if (mode === 'timed') runSpec.rules = { ...(runSpec.rules || {}), time: 120 };
    if (mode === 'endless') {
      runSpec.goal = null;
      runSpec.rules = { ...(runSpec.rules || {}), boss: 0, time: 0 };
    }
    HKg.applyLevel(runSpec);
    HKg.pause(false);
    playBar.classList.remove('hidden');
    playBar.classList.remove('cleared');
    playBar.querySelector('.name').textContent = spec.name || '试玩';
    playBar.querySelector('.timer').textContent = '0.0s';
    playBar.querySelector('.hint').textContent = spec.goal
      ? '目标：抵达终点'
      : spec.rules?.boss
        ? '目标：击败藤冠巨螳'
        : '这张关卡没有终点也没有 Boss（回编辑器补一个）';
    // 主题色调 + BGM
    try {
      playBGM(theme);
      const cv = document.getElementById('game');
      cv.style.filter = 'none';
    } catch (e) {
      console.warn(e);
    }
    state.play = {
      mode,
      theme,
      spec: runSpec,
      entry,
      fromEditor,
      recorded: false,
      failed: false,
      startAt: performance.now(),
      id: entry?.id || '',
    };
    if (entry?.id && count) store.record(entry.id, {});
    clearInterval(playLevel._timer);
    playLevel._timer = setInterval(tickPlay, 100);
    tickPlay();
  }

  function tickPlay() {
    if (state.mode !== 'play' || !state.play) return;
    const g = window.HK.game();
    const t = g.time || 0;
    const limit = state.play.spec.rules?.time || 0;
    if (!state.play.clearTime)
      playBar.querySelector('.timer').textContent = limit
        ? Math.max(0, limit - t).toFixed(1) + 's'
        : t.toFixed(1) + 's';
    if (g.boss && g.boss.active && !state.play.bossMusic) {
      state.play.bossMusic = true;
      try { setBossMusic(true); } catch {}
    }
    if (state.play.mode === 'endless' && !state.play.recorded) {
      if (!state.play.nextWave) state.play.nextWave = 4;
      if (t > state.play.nextWave) {
        state.play.nextWave += 7;
        const g2 = window.HK.game();
        const px = g2.player.cx;
        const kind = Math.random() < 0.6 ? 'crawler' : 'floater';
        window.HK.addSpawn(kind, px + (Math.random() < 0.5 ? -1 : 1) * (260 + Math.random() * 160), g2.player.cy - 40);
      }
      if (g.player.dead) {
        state.play.recorded = true;
        playBar.classList.add('cleared');
        playBar.querySelector('.hint').textContent = `存活 ${t.toFixed(1)} 秒`;
        say(`无尽结束 · 存活 ${t.toFixed(1)} 秒`);
      }
    }
    if (limit && t > limit && !state.play.recorded && !state.play.failed) {
      state.play.failed = true;
      playBar.querySelector('.hint').textContent = '超时失败 · 按 R 重来';
      say('时间到');
    }
    const clearedByGoal = !!g.cleared;
    const clearedByBoss = !!(state.play.spec.rules?.boss && g.boss && g.boss.defeated && g.boss.dissolve > 0.4);
    if ((clearedByGoal || clearedByBoss) && !state.play.recorded) {
      state.play.recorded = true;
      state.play.clearTime = t;
      playBar.querySelector('.timer').textContent = t.toFixed(1) + 's';
      playBar.classList.add('cleared');
      playBar.querySelector('.hint').textContent = `通关！${t.toFixed(1)} 秒`;
      if (state.play.id) store.record(state.play.id, { cleared: true, ms: Math.round(t * 1000) });
      say(`通关 · ${t.toFixed(1)}s`);
    }
  }

  function exitPlay() {
    if (state.mode !== 'play') return;
    clearInterval(playLevel._timer);
    window.HK.pause(true);
    playBar.classList.add('hidden');
    const from = state.play?.fromEditor;
    const spec = state.play?.spec;
    state.play = null;
    try { setBossMusic(false); } catch {}
    if (from && spec) {
      openEditor(spec, { name: spec.name, author: spec.author });
    } else {
      showWorkshop();
      setTab('levels');
    }
  }

  /* ---------------- 全局开关 ---------------- */

  function openWorkshop() {
    if (state.mode === 'editor' || state.mode === 'play') return;
    window.HK.pause(true);
    showWorkshop();
  }

  function closeWorkshop() {
    document.body.classList.remove('ugc-editor-open');
    if (state.mode === 'editor') {
      state.editor?._teardown?.();
      state.editor = null;
    }
    window.__UGC_KEYHOOK__ = null;
    state.mode = 'campaign';
    app.classList.add('hidden');
    playBar.classList.add('hidden');
    launch.style.display = '';
    window.HK.pause(false);
  }

  function backToCampaign() {
    // 用启动时抓的世界快照还原（藤墙 / 吊桥 / 竞技场门 / Boss 一并复原）
    const ok = window.HK.restoreCampaign();
    if (!ok) {
      location.reload();
      return;
    }
    if (state.editor) {
      state.editor._teardown?.();
      state.editor.close();
      state.editor = null;
    }
    state.mode = 'campaign';
    app.classList.add('hidden');
    playBar.classList.add('hidden');
    launch.style.display = '';
    window.HK.pause(false);
    say('已回到原版战役');
  }

  /* ---------------- 事件绑定 ---------------- */

  heroPick.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-hero]');
    if (!b) return;
    const id = b.dataset.hero;
    window.HK.setHero(id);
    try { localStorage.setItem('hk.hero', id); } catch {}
    heroPick.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    say(`主角换成「${b.textContent}」`);
  });
  try {
    const saved = localStorage.getItem('hk.hero');
    if (saved) {
      window.HK.setHero(saved);
      heroPick.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.hero === saved));
    }
  } catch {}

  launch.addEventListener('click', openWorkshop);
  app.querySelectorAll('.ugc-tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  app.querySelector('[data-act="close"]').addEventListener('click', closeWorkshop);
  app.querySelector('[data-act="to-campaign"]').addEventListener('click', backToCampaign);
  playBar.querySelector('[data-act="exit-play"]').addEventListener('click', exitPlay);
  playBar.querySelector('[data-act="retry"]').addEventListener('click', () => {
    const p = state.play;
    if (!p) return;
    window.HK.game().cleared = false;
    playLevel(p.spec, p.entry, { fromEditor: p.fromEditor });
  });

  window.addEventListener(
    'keydown',
    (e) => {
      if (isTyping(e)) return;
      if (state.mode === 'play') return; // 试玩时把键全给游戏
      const k = e.key.toLowerCase();
      if (k === 'u') {
        e.preventDefault();
        if (state.mode === 'campaign') openWorkshop();
        else if (state.mode === 'workshop') closeWorkshop();
      } else if (k === 'escape') {
        if (state.mode === 'editor') {
          state.editor?.close();
          showWorkshop();
          setTab('levels');
        } else if (state.mode === 'workshop') closeWorkshop();
      }
    },
    true,
  );

  // 编辑/工坊界面里把按键拦下来，别让游戏吃到；先让编辑器自己的快捷键处理
  window.addEventListener(
    'keydown',
    (e) => {
      if (state.mode === 'campaign' || state.mode === 'play') return;
      try {
        window.__UGC_KEYHOOK__ && window.__UGC_KEYHOOK__(e);
      } catch (err) {
        console.warn(err);
      }
      e.stopPropagation();
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (state.mode === 'campaign' || state.mode === 'play') return;
      e.stopPropagation();
    },
    true,
  );

  // 编辑器里 Esc 退出
  window.addEventListener('keydown', (e) => {
    if (state.mode !== 'play') return;
    if (e.key === 'Escape') exitPlay();
    else if (e.key.toLowerCase() === 'r' && !isTyping(e)) {
      const p = state.play;
      if (!p) return;
      window.HK.game().cleared = false;
      playLevel(p.spec, p.entry, { fromEditor: p.fromEditor, count: false });
    }
  });

  // 第一次进游戏：轻轻提示一下工坊入口
  setTimeout(() => {
    if (state.mode !== 'campaign') return;
    const btn = launch.querySelector('button');
    if (btn) {
      btn.animate(
        [
          { boxShadow: '0 0 0 0 rgba(157,240,194,.55)' },
          { boxShadow: '0 0 0 12px rgba(157,240,194,0)' },
        ],
        { duration: 1400, iterations: 3 },
      );
    }
  }, 2600);

  return {
    openWorkshop,
    closeWorkshop,
    playLevel,
    state,
  };
}
