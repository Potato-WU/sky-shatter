// UGC 关卡模型：空关卡生成、分享码编码、校验、缩略图。
// 说明：编辑器直接编辑「真实网格」（HK.setTile），本文件只负责关卡数据层面的东西。

export const CODE_PREFIX = 'HM1.';
export const TILE = 32;

/** 瓦片展示信息（编辑器调色板 / 缩略图共用） */
export const TILE_INFO = [
  { id: 0, name: '空气', color: null, key: '0', hint: '空地 / 可通行' },
  { id: 1, name: '岩壁', color: '#1c4a43', top: '#3f8f74', key: '1', hint: '实心地面，带苔草与 AO' },
  { id: 2, name: '砖檐', color: '#2a5a52', top: '#cdf7d2', key: '2', hint: '可踩穿的薄檐，能被击碎' },
  { id: 3, name: '尖刺', color: '#93a8a2', key: '3', hint: '踩到扣血' },
  { id: 5, name: '脆桥', color: '#4c6f6b', key: '5', hint: '可踩，受击会塌' },
  { id: 7, name: '问号块', color: '#c9a24a', key: '7', hint: '顶头敲出金币' },
  { id: 4, name: '隐形墙', color: '#2a4f50', ghost: true, key: '4', hint: '实心但看不见（做边界用）' },
  { id: 6, name: '木箱', color: '#8a6134', key: '6', hint: '薄台 + 可击碎' },
  { id: 8, name: '废问号', color: '#5b5844', key: '8', hint: '已敲空的问号块' },
];

/** 可放置实体（x,y 为像素，y 取「脚底/落点」） */
export const ENTITY_INFO = [
  { type: 'crawler', name: '爬虫', color: '#ff9f6e', key: 'q', hint: '地面巡逻，可踩' },
  { type: 'floater', name: '飘蘑', color: '#b58cff', key: 'w', hint: '浮空，会冲刺' },
  { type: 'piranha', name: '食人花', color: '#7de08a', key: 'e', hint: '管内伸缩，不可踩' },
  { type: 'coin', name: '金币', color: '#ffe58a', key: 'r', hint: '收集品' },
  { type: 'lamp', name: '苔灯', color: '#9df0b0', key: 't', hint: '存档点 / 回血' },
  { type: 'tablet', name: '路碑', color: '#cfd8d0', key: 'y', hint: '可阅读：留一句话' },
  { type: 'bounce', name: '弹蘑', color: '#f2c9ff', key: 'u', hint: '踩上去弹高' },
  { type: 'bulb', name: '灯球', color: '#ffe9a0', key: 'i', hint: '打亮后照亮四周' },
  { type: 'pod', name: '孢囊', color: '#a8f0c8', key: 'o', hint: '打碎给金币' },
  { type: 'weapon', name: '武器', color: '#ffb060', key: 'p', hint: '龟壳 / 喷雾等副武器' },
];

export const ENTITY_MAP = Object.fromEntries(ENTITY_INFO.map((e) => [e.type, e]));

/** 编码 tile 网格为 Run-Length：[[id,count],...] → 扁平数组 */
export function runsFromGrid(grid) {
  const out = [];
  let prev = grid[0] ?? 0;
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

export function gridFromRuns(runs, size) {
  const g = new Uint8Array(size);
  let i = 0;
  for (let k = 0; k + 1 < runs.length; k += 2) {
    const id = runs[k] | 0;
    const n = runs[k + 1] | 0;
    if (i + n > size) break;
    g.fill(id, i, i + n);
    i += n;
  }
  return g;
}

export function specSize(spec) {
  return { w: spec?.w ?? 176, h: spec?.h ?? 70, tile: spec?.tile ?? TILE };
}

/** 生成一张能直接玩的空关卡（地面 + 两级砖檐 + 一只爬虫 + 起点） */
export function blankLevel(name = '我的庭院', author = '') {
  const w = 176;
  const h = 70;
  const grid = new Uint8Array(w * h);
  const set = (x, y, v) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    grid[y * w + x] = v;
  };
  const ground = 62;
  for (let x = 0; x < w; x++) for (let y = ground; y < h; y++) set(x, y, 1);
  // 几段起伏地形
  for (const [x0, x1, top] of [
    [20, 34, ground - 3],
    [52, 70, ground - 5],
    [88, 104, ground - 2],
    [122, 140, ground - 6],
  ]) {
    for (let x = x0; x <= x1; x++)
      for (let y = top; y < ground; y++) set(x, y, 1);
  }
  // 浮空砖檐
  for (const [x0, x1, y] of [
    [12, 18, ground - 6],
    [40, 47, ground - 8],
    [74, 82, ground - 7],
    [110, 118, ground - 9],
    [146, 156, ground - 6],
  ]) {
    for (let x = x0; x <= x1; x++) set(x, y, 2);
  }
  // 问号块
  set(44, ground - 10, 7);
  set(112, ground - 12, 7);
  const spawns = [
    { t: 'coin', x: 15 * TILE + 16, y: (ground - 7) * TILE },
    { t: 'coin', x: 16 * TILE + 16, y: (ground - 7) * TILE },
    { t: 'coin', x: 43 * TILE + 16, y: (ground - 9) * TILE },
    { t: 'coin', x: 76 * TILE + 16, y: (ground - 8) * TILE },
    { t: 'crawler', x: 28 * TILE + 16, y: ground * TILE },
    { t: 'crawler', x: 60 * TILE + 16, y: (ground - 5) * TILE },
    { t: 'floater', x: 96 * TILE + 16, y: (ground - 12) * TILE },
    { t: 'pod', x: 130 * TILE + 16, y: (ground - 6) * TILE },
    { t: 'lamp', x: 70 * TILE + 16, y: (ground - 5) * TILE },
  ];
  return {
    v: 1,
    name,
    author,
    note: '',
    w,
    h,
    tile: TILE,
    theme: 0,
    rules: { boss: 0, dash: 1, time: 0 },
    arena: null,
    start: { x: 6 * TILE + 16, y: ground * TILE },
    runs: runsFromGrid(grid),
    spawns,
    decor: [],
  };
}

/** 关卡 JSON → 分享码（HM1.<base64url>） */
export function encodeSpec(spec) {
  const json = JSON.stringify(spec);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return CODE_PREFIX + b64;
}

export function decodeSpec(code) {
  try {
    const raw = String(code || '').trim();
    const body = raw.startsWith(CODE_PREFIX) ? raw.slice(CODE_PREFIX.length) : raw;
    const b64 = body.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const spec = JSON.parse(new TextDecoder().decode(bytes));
    return validateSpec(spec).ok ? spec : null;
  } catch {
    return null;
  }
}

export function validateSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') errors.push('不是关卡对象');
  else {
    if (spec.v !== 1) errors.push('版本号不是 1');
    if (!Array.isArray(spec.runs) || spec.runs.length < 2) errors.push('缺少地形数据');
    else {
      const total = spec.runs.filter((_, i) => i % 2 === 1).reduce((a, b) => a + (b | 0), 0);
      if (total !== (spec.w | 0) * (spec.h | 0)) errors.push(`地形格子数不符（${total}）`);
      if (spec.runs.some((v, i) => (i % 2 === 0 ? v < 0 || v > 9 : v < 0))) errors.push('地形取值越界');
    }
    if (!Array.isArray(spec.spawns)) errors.push('缺少实体表');
    if (!spec.start || !Number.isFinite(spec.start.x) || !Number.isFinite(spec.start.y))
      errors.push('缺少出生点');
  }
  return { ok: errors.length === 0, errors };
}

export function specStats(spec) {
  const grid = gridFromRuns(spec.runs || [], (spec.w | 0) * (spec.h | 0));
  let solid = 0;
  let spike = 0;
  let coins = 0;
  let enemies = 0;
  for (const v of grid) {
    if (v === 1) solid++;
    else if (v === 3) spike++;
  }
  for (const s of spec.spawns || []) {
    if (s.t === 'coin') coins++;
    else if (['crawler', 'floater', 'piranha'].includes(s.t)) enemies++;
  }
  return { solid, spike, coins, enemies, spawns: (spec.spawns || []).length };
}

/** 缩略图：把瓦片画成色块（不依赖运行中的游戏） */
export function renderThumb(spec, targetW = 320, targetH = 128) {
  const w = spec.w | 0 || 176;
  const h = spec.h | 0 || 70;
  const cv = document.createElement('canvas');
  cv.width = targetW;
  cv.height = targetH;
  const c = cv.getContext('2d');
  const grad = c.createLinearGradient(0, 0, 0, targetH);
  grad.addColorStop(0, '#0b1f22');
  grad.addColorStop(1, '#050f11');
  c.fillStyle = grad;
  c.fillRect(0, 0, targetW, targetH);
  const cell = Math.min(targetW / w, targetH / h);
  const ox = (targetW - cell * w) / 2;
  const oy = (targetH - cell * h) / 2;
  const grid = gridFromRuns(spec.runs || [], w * h);
  const colorOf = { 1: '#1c4a43', 2: '#2f6b60', 3: '#93a8a2', 4: '#234a4b', 5: '#4c6f6b', 6: '#8a6134', 7: '#c9a24a', 8: '#5b5844' };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (!v) continue;
      c.fillStyle = colorOf[v] || '#2a6a5c';
      c.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const s of spec.spawns || []) {
    const info = ENTITY_MAP[s.t];
    if (!info) continue;
    c.fillStyle = info.color;
    const px = ox + (s.x / TILE) * cell;
    const py = oy + (s.y / TILE) * cell;
    c.fillRect(px - cell * 0.6, py - cell * 0.6, cell * 1.2, cell * 1.2);
  }
  if (spec.start) {
    c.fillStyle = '#ff6b6b';
    c.beginPath();
    c.arc(ox + (spec.start.x / TILE) * cell, oy + (spec.start.y / TILE) * cell, Math.max(2, cell * 0.9), 0, Math.PI * 2);
    c.fill();
  }
  return cv.toDataURL('image/png');
}

/** 内容指纹：用于「同一张关卡」的判定 */
export function specHash(spec) {
  const s = JSON.stringify({ r: spec.runs, p: spec.spawns, s: spec.start, a: spec.arena, ru: spec.rules });
  let h1 = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(36);
}
