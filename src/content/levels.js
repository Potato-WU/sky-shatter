// 内置关卡包：4 张地图（苔灯庭院 = 原版战役；雾林 / 钟楼 / 熔窟 = 新造）
// 统一的关卡格式（与 UGC 工坊一致）：{ v,w,h,tile,runs,spawns,decor,start,arena,rules,goal }
import { runsFromGrid } from '../ugc/model.js';

const W = 176;
const H = 70;
const T = 32;

function blank() {
  return new Uint8Array(W * H);
}

function set(g, x, y, v) {
  if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = v;
}

function ground(g, row, x0 = 0, x1 = W - 1) {
  for (let x = x0; x <= x1; x++) for (let y = row; y < H; y++) set(g, x, y, 1);
}

function platform(g, x0, x1, y, tile = 2) {
  for (let x = x0; x <= x1; x++) set(g, x, y, tile);
}

function hill(g, cx, halfW, height, row) {
  for (let x = cx - halfW; x <= cx + halfW; x++) {
    const k = 1 - Math.abs(x - cx) / (halfW + 1);
    const top = row - Math.round(height * k);
    for (let y = top; y < row; y++) set(g, x, y, 1);
  }
}

function pit(g, x0, x1, row, spikes = true) {
  for (let x = x0; x <= x1; x++) {
    for (let y = row; y < H; y++) set(g, x, y, 0);
    if (spikes) set(g, x, row, 3);
  }
}

function box(g, x0, x1, y0, y1, tile = 1) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(g, x, y, tile);
}

function mkLevel({ name, author, theme, grid, spawns, start, goal, arena = null, rules = {}, bossKind = null }) {
  return {
    v: 1,
    name,
    author: author || '碎章工坊',
    note: '',
    w: W,
    h: H,
    tile: T,
    theme: theme || 'forest',
    rules: { boss: 0, dash: 1, time: 0, ...rules },
    arena,
    bossKind,
    goal: goal || null,
    start,
    runs: runsFromGrid(grid),
    spawns,
    decor: [],
  };
}

/* ---------------- 雾林 · 悬根回廊 ---------------- */
function forestLevel() {
  const g = blank();
  const row = 62;
  ground(g, row);
  // 起伏
  hill(g, 26, 8, 3, row);
  hill(g, 60, 10, 3, row);
  hill(g, 104, 8, 2, row);
  hill(g, 140, 10, 3, row);
  // 断崖：一律 4 格宽（跳跃水平距离 5.4 格）
  pit(g, 40, 43, row);
  pit(g, 78, 81, row);
  pit(g, 120, 123, row);
  // 悬空根桥：从地面/前一段平台往上 2~3 格
  platform(g, 32, 39, row - 3);
  platform(g, 52, 60, row - 3);
  platform(g, 64, 72, row - 6);
  platform(g, 84, 92, row - 3);
  platform(g, 96, 104, row - 6);
  platform(g, 112, 119, row - 3);
  platform(g, 126, 134, row - 6);
  platform(g, 146, 156, row - 3);
  set(g, 58, row - 5, 7);
  set(g, 98, row - 8, 7);
  set(g, 130, row - 8, 7);
  const spawns = [
    { t: 'crawler', x: 20 * T, y: row * T },
    { t: 'crawler', x: 52 * T, y: (row - 3) * T },
    { t: 'crawler', x: 96 * T, y: (row - 6) * T },
    { t: 'crawler', x: 132 * T, y: row * T },
    { t: 'floater', x: 44 * T, y: (row - 10) * T },
    { t: 'floater', x: 86 * T, y: (row - 12) * T },
    { t: 'floater', x: 124 * T, y: (row - 10) * T },
    { t: 'piranha', x: 70 * T, y: row * T },
    { t: 'piranha', x: 146 * T, y: row * T },
    { t: 'coin', x: 34 * T, y: (row - 5) * T },
    { t: 'coin', x: 36 * T, y: (row - 5) * T },
    { t: 'coin', x: 58 * T, y: (row - 7) * T },
    { t: 'coin', x: 98 * T, y: (row - 10) * T },
    { t: 'coin', x: 128 * T, y: (row - 8) * T },
    { t: 'lamp', x: 10 * T, y: row * T },
    { t: 'lamp', x: 88 * T, y: row * T },
    { t: 'weapon', x: 46 * T, y: row * T, w: 'shell' },
    { t: 'tablet', x: 14 * T, y: row * T, title: '雾林路牌', text: '藤根把这座庭园吊在半空，脚下就是旧王国的屋顶。' },
  ];
  return mkLevel({
    name: '雾林 · 悬根回廊',
    theme: 'forest',
    grid: g,
    spawns,
    start: { x: 6 * T + 16, y: row * T },
    goal: { x: 168 * T + 16, y: row * T },
  });
}

/* ---------------- 钟楼 · 灰烬阶 ---------------- */
function castleLevel() {
  const g = blank();
  const row = 62;
  ground(g, row);
  // 钟楼：每段抬升 3 格（跳跃高度 3.5 格），横向 10 格
  for (let i = 0; i < 9; i++) {
    const x0 = 18 + i * 10;
    const top = row - 3 - i * 3;
    box(g, x0, x0 + 7, top, row - 1, 1);
  }
  for (let x = 34; x <= 38; x++) set(g, x, row - 1, 3);
  for (let x = 84; x <= 87; x++) set(g, x, row - 1, 3);
  platform(g, 106, 117, row - 28);
  box(g, 118, 140, row - 30, row - 27, 1);
  set(g, 124, row - 32, 7);
  set(g, 132, row - 32, 7);
  const spawns = [
    { t: 'crawler', x: 22 * T, y: (row - 3) * T },
    { t: 'crawler', x: 56 * T, y: (row - 12) * T },
    { t: 'crawler', x: 96 * T, y: (row - 21) * T },
    { t: 'floater', x: 40 * T, y: (row - 14) * T },
    { t: 'floater', x: 72 * T, y: (row - 22) * T },
    { t: 'floater', x: 110 * T, y: (row - 26) * T },
    { t: 'piranha', x: 64 * T, y: (row - 9) * T },
    { t: 'piranha', x: 100 * T, y: (row - 15) * T },
    { t: 'coin', x: 122 * T, y: (row - 30) * T },
    { t: 'coin', x: 128 * T, y: (row - 30) * T },
    { t: 'coin', x: 134 * T, y: (row - 30) * T },
    { t: 'lamp', x: 8 * T, y: row * T },
    { t: 'lamp', x: 120 * T, y: (row - 27) * T },
    { t: 'weapon', x: 12 * T, y: row * T, w: 'spore' },
    { t: 'pod', x: 78 * T, y: (row - 9) * T },
  ];
  return mkLevel({
    name: '钟楼 · 灰烬阶',
    theme: 'castle',
    grid: g,
    spawns,
    start: { x: 5 * T + 16, y: row * T },
    goal: { x: 136 * T + 16, y: (row - 27) * T },
    arena: { x0: 118, x1: 140, floor: row - 30 },
    rules: { boss: 1 },
    bossKind: 'knight',
  });
}

/* ---------------- 熔窟 · 心钟残响 ---------------- */
function crimsonLevel() {
  const g = blank();
  const row = 64;
  ground(g, row);
  for (const [a, b] of [[28, 31], [64, 67], [98, 101], [140, 143]]) pit(g, a, b, row, true);
  platform(g, 24, 27, row - 3);
  platform(g, 32, 40, row - 3);
  platform(g, 60, 63, row - 3);
  platform(g, 68, 76, row - 3);
  platform(g, 94, 97, row - 3);
  platform(g, 102, 110, row - 3);
  platform(g, 136, 139, row - 3);
  platform(g, 144, 152, row - 3);
  platform(g, 118, 128, row - 6);
  set(g, 50, row - 5, 7);
  set(g, 86, row - 5, 7);
  set(g, 122, row - 8, 7);
  const spawns = [
    { t: 'crawler', x: 20 * T, y: row * T },
    { t: 'crawler', x: 70 * T, y: (row - 3) * T },
    { t: 'crawler', x: 104 * T, y: (row - 3) * T },
    { t: 'floater', x: 36 * T, y: (row - 10) * T },
    { t: 'floater', x: 74 * T, y: (row - 12) * T },
    { t: 'floater', x: 110 * T, y: (row - 10) * T },
    { t: 'piranha', x: 56 * T, y: row * T },
    { t: 'piranha', x: 90 * T, y: row * T },
    { t: 'piranha', x: 132 * T, y: row * T },
    { t: 'coin', x: 34 * T, y: (row - 5) * T },
    { t: 'coin', x: 70 * T, y: (row - 5) * T },
    { t: 'coin', x: 120 * T, y: (row - 8) * T },
    { t: 'coin', x: 124 * T, y: (row - 8) * T },
    { t: 'lamp', x: 10 * T, y: row * T },
    { t: 'lamp', x: 96 * T, y: row * T },
    { t: 'weapon', x: 14 * T, y: row * T, w: 'fire' },
    { t: 'tablet', x: 160 * T, y: row * T, title: '心钟残响', text: '第一片碎章沉在熔窟底下。它还记得心跳的节拍。' },
  ];
  return mkLevel({
    name: '熔窟 · 心钟残响',
    theme: 'crimson',
    grid: g,
    spawns,
    start: { x: 6 * T + 16, y: row * T },
    goal: { x: 168 * T + 16, y: row * T },
    arena: { x0: 152, x1: 172, floor: row - 1 },
    rules: { boss: 1 },
    bossKind: 'ogre',
  });
}


/* ---------------- 雪岭 · 冻灯哨 ---------------- */
function snowLevel() {
  const g = blank();
  const row = 60;
  ground(g, row);
  hill(g, 30, 9, 3, row);
  hill(g, 70, 11, 3, row);
  hill(g, 120, 9, 2, row);
  pit(g, 44, 47, row);
  pit(g, 92, 95, row);
  pit(g, 136, 139, row);
  platform(g, 18, 25, row - 3);
  platform(g, 40, 47, row - 3);
  platform(g, 54, 62, row - 6);
  platform(g, 76, 84, row - 3);
  platform(g, 88, 95, row - 6);
  platform(g, 104, 112, row - 3);
  platform(g, 132, 139, row - 3);
  platform(g, 144, 152, row - 6);
  set(g, 58, row - 8, 7);
  set(g, 108, row - 5, 7);
  const spawns = [
    { t: 'crawler', x: 24 * T, y: row * T },
    { t: 'crawler', x: 56 * T, y: (row - 6) * T },
    { t: 'crawler', x: 106 * T, y: (row - 3) * T },
    { t: 'floater', x: 46 * T, y: (row - 12) * T },
    { t: 'floater', x: 84 * T, y: (row - 14) * T },
    { t: 'floater', x: 128 * T, y: (row - 12) * T },
    { t: 'piranha', x: 70 * T, y: (row - 3) * T },
    { t: 'coin', x: 20 * T, y: (row - 5) * T },
    { t: 'coin', x: 42 * T, y: (row - 5) * T },
    { t: 'coin', x: 90 * T, y: (row - 8) * T },
    { t: 'lamp', x: 10 * T, y: row * T },
    { t: 'lamp', x: 96 * T, y: row * T },
    { t: 'weapon', x: 14 * T, y: row * T, w: 'shell' },
    { t: 'pod', x: 122 * T, y: (row - 2) * T },
    { t: 'tablet', x: 160 * T, y: row * T, title: '雪岭哨碑', text: '冻住的钟声最响。狼王守着第二片碎章。' },
  ];
  for (let x = 150; x <= 172; x++) for (let y = row - 1; y < row; y++) set(g, x, y, 1);
  return mkLevel({
    name: '雪岭 · 冻灯哨',
    theme: 'snow',
    grid: g,
    spawns,
    start: { x: 6 * T + 16, y: row * T },
    goal: { x: 166 * T + 16, y: (row - 1) * T },
    arena: { x0: 152, x1: 172, floor: row - 1 },
    rules: { boss: 1 },
    bossKind: 'wolf',
  });
}

/* ---------------- 洞窟 · 钟乳深处 ---------------- */
function cavernLevel() {
  const g = blank();
  const row = 64;
  ground(g, row);
  // 低矮洞顶 + 石柱
  for (let x = 0; x < W; x += 22) {
    const h = 6 + (x % 3) * 3;
    box(g, x, x + 5, 20, 20 + h, 1);
  }
  box(g, 0, W - 1, 18, 20, 1);
  // 石柱与坑
  for (const [a, b] of [[36, 39], [72, 75], [110, 113]]) pit(g, a, b, row, true);
  for (const c of [30, 56, 96, 130, 150]) box(g, c, c + 3, row - 3, row - 1, 1);
  platform(g, 48, 60, row - 7);
  platform(g, 84, 100, row - 10);
  platform(g, 120, 140, row - 6);
  set(g, 54, row - 9, 7);
  set(g, 90, row - 12, 7);
  const spawns = [
    { t: 'crawler', x: 22 * T, y: row * T },
    { t: 'crawler', x: 88 * T, y: (row - 10) * T },
    { t: 'floater', x: 40 * T, y: (row - 12) * T },
    { t: 'floater', x: 76 * T, y: (row - 14) * T },
    { t: 'floater', x: 124 * T, y: (row - 12) * T },
    { t: 'piranha', x: 52 * T, y: (row - 7) * T },
    { t: 'piranha', x: 104 * T, y: row * T },
    { t: 'coin', x: 50 * T, y: (row - 9) * T },
    { t: 'coin', x: 86 * T, y: (row - 12) * T },
    { t: 'coin', x: 126 * T, y: (row - 8) * T },
    { t: 'lamp', x: 8 * T, y: row * T },
    { t: 'lamp', x: 112 * T, y: row * T },
    { t: 'weapon', x: 12 * T, y: row * T, w: 'spore' },
    { t: 'tablet', x: 158 * T, y: row * T, title: '钟乳刻痕', text: '第三片钟骸在火里睡着，别把它叫醒——除非你准备好了。' },
  ];
  for (let x = 152; x <= 172; x++) for (let y = row - 1; y < row; y++) set(g, x, y, 1);
  return mkLevel({
    name: '洞窟 · 钟乳深处',
    theme: 'cavern',
    grid: g,
    spawns,
    start: { x: 6 * T + 16, y: row * T },
    goal: { x: 166 * T + 16, y: (row - 1) * T },
    arena: { x0: 154, x1: 172, floor: row - 1 },
    rules: { boss: 1 },
    bossKind: 'skull',
  });
}

export const BUILTIN_LEVELS = [
  { id: 'campaign', name: '藤壳庭园', theme: 'forest', source: 'campaign' },
  { id: 'mistroot', name: '雾林 · 悬根回廊', theme: 'forest', build: forestLevel },
  { id: 'ashstep', name: '钟楼 · 灰烬阶', theme: 'castle', build: castleLevel },
  { id: 'heartclock', name: '熔窟 · 心钟残响', theme: 'crimson', build: crimsonLevel },
  { id: 'snowridge', name: '雪岭 · 冻灯哨', theme: 'snow', build: snowLevel },
  { id: 'deeps', name: '洞窟 · 钟乳深处', theme: 'cavern', build: cavernLevel },
];

export function buildLevels() {
  return BUILTIN_LEVELS.map((l) => (l.build ? { ...l, spec: l.build() } : l));
}
