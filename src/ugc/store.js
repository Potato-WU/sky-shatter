// UGC 存档层：本地关卡库 + 成绩 + 分享码导入导出。
// 云同步走 B 站 ToyHost（只有在 B 站 Toy 宿主 iframe 里才存在），否则纯本地。

import { blankLevel, encodeSpec, decodeSpec, renderThumb, specHash, specStats } from './model.js';

const KEY_LEVELS = 'hk.ugc.levels.v1';
const KEY_STATS = 'hk.ugc.stats.v1';
const KEY_CFG = 'hk.ugc.cfg.v1';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('[ugc] 存档失败（可能是配额满）', e);
    return false;
  }
}

/** ToyHost 适配：宿主存在时把关卡写进 B 站云存档；不存在时静默降级 */
const cloud = {
  get host() {
    const h = window.ToyHost;
    return h && (h.storage || h.sharedStorage) ? h : null;
  },
  available() {
    return !!this.host;
  },
  async push(levels) {
    if (!this.host) return false;
    try {
      const api = this.host.storage || this.host;
      const body = JSON.stringify(levels);
      if (typeof api.save === 'function') await api.save({ key: 'ugc-levels', value: body });
      else if (typeof api.set === 'function') await api.set('ugc-levels', body);
      else return false;
      return true;
    } catch (e) {
      console.warn('[ugc] 云同步失败', e);
      return false;
    }
  },
  async pull() {
    if (!this.host) return null;
    try {
      const api = this.host.storage || this.host;
      let v = null;
      if (typeof api.get === 'function') v = await api.get({ key: 'ugc-levels' });
      else if (typeof api.get === 'function') v = await api.get('ugc-levels');
      if (!v) return null;
      const raw = typeof v === 'string' ? v : v.value || v.data;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};

function uid() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export const store = {
  config() {
    return read(KEY_CFG, { author: '', lastLevel: '' });
  },
  saveConfig(patch) {
    const cfg = { ...this.config(), ...patch };
    write(KEY_CFG, cfg);
    return cfg;
  },

  levels() {
    const list = read(KEY_LEVELS, []);
    return Array.isArray(list) ? list : [];
  },

  get(id) {
    return this.levels().find((l) => l.id === id) || null;
  },

  stats() {
    return read(KEY_STATS, {});
  },

  /**
   * 保存（新建或覆盖）。spec 已经是完整关卡数据；meta 提供 id / 名字 / 作者。
   * 同名同内容视为同一张关卡（覆盖），否则新建。
   */
  save(spec, meta = {}) {
    const list = this.levels();
    const hash = specHash(spec);
    const cfg = this.config();
    const entry = {
      id: meta.id || list.find((l) => l.hash === hash)?.id || uid(),
      name: (meta.name || spec.name || '未命名庭院').slice(0, 24),
      author: (meta.author || spec.author || cfg.author || '匿名旅人').slice(0, 16),
      note: (meta.note || '').slice(0, 80),
      hash,
      updatedAt: Date.now(),
      spec,
    };
    const i = list.findIndex((l) => l.id === entry.id);
    if (i >= 0) list[i] = { ...list[i], ...entry };
    else list.unshift(entry);
    write(KEY_LEVELS, list.slice(0, 60));
    this.saveConfig({ author: entry.author, lastLevel: entry.id });
    cloud.push(list);
    return entry;
  },

  remove(id) {
    const list = this.levels().filter((l) => l.id !== id);
    write(KEY_LEVELS, list);
    cloud.push(list);
    return list;
  },

  duplicate(id) {
    const src = this.get(id);
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src.spec));
    copy.name = (src.name + ' 副本').slice(0, 24);
    return this.save(copy, { name: copy.name, author: src.author, note: src.note });
  },

  importCode(code, fallbackAuthor = '') {
    const spec = decodeSpec(code);
    if (!spec) return null;
    return this.save(spec, {
      name: spec.name,
      author: spec.author || fallbackAuthor,
      note: spec.note || '',
    });
  },

  exportCode(id) {
    const l = this.get(id);
    return l ? encodeSpec(l.spec) : '';
  },

  /** 记录一次游玩 / 通关 */
  record(id, { cleared = false, ms = 0 } = {}) {
    const stats = this.stats();
    const s = stats[id] || { plays: 0, clears: 0, bestMs: 0, lastPlay: 0 };
    s.plays += 1;
    s.lastPlay = Date.now();
    if (cleared) {
      s.clears += 1;
      if (!s.bestMs || (ms > 0 && ms < s.bestMs)) s.bestMs = ms;
    }
    stats[id] = s;
    write(KEY_STATS, stats);
    return s;
  },

  statOf(id) {
    return this.stats()[id] || { plays: 0, clears: 0, bestMs: 0 };
  },

  /** 关卡缩略图（带缓存，避免每次重画） */
  thumbOf(entry) {
    if (!entry) return '';
    if (entry.thumb) return entry.thumb;
    entry.thumb = renderThumb(entry.spec, 320, 128);
    return entry.thumb;
  },

  /** 内置示例关卡（第一次打开工坊时写入） */
  seedSamples() {
    const list = this.levels();
    if (list.length) return list;
    const samples = buildSamples();
    for (const s of samples) this.save(s, { name: s.name, author: s.author });
    return this.levels();
  },

  newLevel(name = '我的庭院') {
    const cfg = this.config();
    const spec = blankLevel(name, cfg.author || '匿名旅人');
    return this.save(spec, { name: spec.name, author: spec.author });
  },

  specStats,
};

/** 三个内置示例：改自空关卡，各有玩法重心 */
function buildSamples() {
  const mk = (name, author, fn) => {
    const spec = blankLevel(name, author);
    fn(spec);
    spec.name = name;
    spec.author = author;
    return spec;
  };

  const stairway = mk('弹蘑阶梯', '苔灯工坊', (spec) => {
    const w = spec.w;
    const grid = new Uint8Array(w * spec.h);
    const set = (x, y, v) => {
      if (x >= 0 && x < w && y >= 0 && y < spec.h) grid[y * w + x] = v;
    };
    for (let x = 0; x < w; x++) for (let y = 56; y < spec.h; y++) set(x, y, 1);
    // 阶梯
    for (let i = 0; i < 7; i++) {
      const x = 18 + i * 12;
      const top = 54 - i * 5;
      for (let k = x; k < x + 8; k++) for (let y = top; y < 56; y++) set(k, y, 1);
      for (let k = x + 2; k < x + 6; k++) set(k, top - 1, 2);
    }
    // 尖刺坑
    for (let x = 96; x < 104; x++) set(x, 55, 3);
    spec.runs = runsOf(grid);
    spec.spawns = [
      { t: 'bounce', x: 16 * 32, y: 56 * 32 },
      { t: 'bounce', x: 30 * 32, y: 49 * 32 },
      { t: 'bounce', x: 44 * 32, y: 44 * 32 },
      { t: 'coin', x: 31 * 32, y: 46 * 32 },
      { t: 'coin', x: 45 * 32, y: 41 * 32 },
      { t: 'floater', x: 70 * 32, y: 40 * 32 },
      { t: 'crawler', x: 110 * 32, y: 56 * 32 },
      { t: 'lamp', x: 8 * 32, y: 56 * 32 },
      { t: 'weapon', x: 76 * 32, y: 45 * 32, w: 'shell' },
    ];
    spec.start = { x: 6 * 32 + 16, y: 56 * 32 };
    spec.rules = { boss: 0, dash: 1, time: 0 };
  });

  const gauntlet = mk('空庭试炼', '苔灯工坊', (spec) => {
    const w = spec.w;
    const grid = new Uint8Array(w * spec.h);
    for (let x = 0; x < w; x++) for (let y = 62; y < spec.h; y++) grid[y * w + x] = 1;
    for (let x = 0; x < 4; x++) for (let y = 0; y < spec.h; y++) grid[y * w + x] = 1;
    for (let x = w - 4; x < w; x++) for (let y = 0; y < spec.h; y++) grid[y * w + x] = 1;
    // 擂台高台
    for (let x = 40; x < 96; x++) for (let y = 58; y < 62; y++) grid[y * w + x] = 1;
    // 两段可踩砖檐
    for (let x = 20; x < 34; x++) grid[52 * w + x] = 2;
    for (let x = 100; x < 116; x++) grid[52 * w + x] = 2;
    // 尖刺陷阱
    for (let x = 34; x < 40; x++) grid[61 * w + x] = 3;
    for (let x = 96; x < 102; x++) grid[61 * w + x] = 3;
    spec.runs = runsOf(grid);
    spec.spawns = [
      { t: 'lamp', x: 8 * 32, y: 62 * 32 },
      { t: 'weapon', x: 14 * 32, y: 62 * 32, w: 'spore' },
      { t: 'crawler', x: 30 * 32, y: 62 * 32 },
      { t: 'crawler', x: 60 * 32, y: 58 * 32 },
      { t: 'floater', x: 70 * 32, y: 48 * 32 },
      { t: 'floater', x: 86 * 32, y: 44 * 32 },
      { t: 'piranha', x: 118 * 32, y: 62 * 32 },
      { t: 'coin', x: 26 * 32, y: 51 * 32 },
      { t: 'coin', x: 106 * 32, y: 51 * 32 },
      { t: 'pod', x: 62 * 32, y: 58 * 32 },
    ];
    spec.start = { x: 7 * 32, y: 62 * 32 };
    spec.rules = { boss: 0, dash: 1, time: 0 };
  });

  const duet = mk('双生回廊', '苔灯工坊', (spec) => {
    const w = spec.w;
    const grid = new Uint8Array(w * spec.h);
    for (let x = 0; x < w; x++) for (let y = 64; y < spec.h; y++) grid[y * w + x] = 1;
    // 上下两层回廊
    for (let x = 24; x < 140; x++) grid[48 * w + x] = 2;
    for (let x = 40; x < 130; x++) {
      for (let y = 48; y < 52; y++) grid[y * w + x] = 0;
    }
    for (let x = 60; x < 100; x++) for (let y = 56; y < 64; y++) grid[y * w + x] = 1;
    for (let x = 20; x < 30; x++) grid[60 * w + x] = 7;
    spec.runs = runsOf(grid);
    spec.spawns = [
      { t: 'lamp', x: 10 * 32, y: 64 * 32 },
      { t: 'coin', x: 26 * 32, y: 47 * 32 },
      { t: 'coin', x: 32 * 32, y: 47 * 32 },
      { t: 'coin', x: 38 * 32, y: 47 * 32 },
      { t: 'floater', x: 50 * 32, y: 42 * 32 },
      { t: 'floater', x: 66 * 32, y: 40 * 32 },
      { t: 'crawler', x: 72 * 32, y: 56 * 32 },
      { t: 'crawler', x: 88 * 32, y: 56 * 32 },
      { t: 'tablet', x: 44 * 32, y: 64 * 32, title: '回廊题记', text: '这里没有主人，只有旅人留下的路。' },
      { t: 'bulb', x: 100 * 32, y: 56 * 32 },
      { t: 'pod', x: 108 * 32, y: 56 * 32 },
      { t: 'weapon', x: 22 * 32, y: 64 * 32, w: 'fire' },
    ];
    spec.start = { x: 8 * 32, y: 64 * 32 };
    spec.rules = { boss: 0, dash: 1, time: 0 };
  });

  return [stairway, gauntlet, duet];
}

function runsOf(grid) {
  const out = [];
  let prev = grid[0];
  let n = 1;
  for (let i = 1; i < grid.length; i++) {
    if (grid[i] === prev) n++;
    else {
      out.push(prev, n);
      prev = grid[i];
      n = 1;
    }
  }
  out.push(prev, n);
  return out;
}
