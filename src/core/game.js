/* =============================================================================
 * 《空洞马里奥骑士》逆向还原内核（B站 Toy · toy_id 55452134276096 · 作者 LTDZ123456）
 * -----------------------------------------------------------------------------
 * 原始产物：https://www.bilibili.com/toy/mwFYQT01huIr0hMh/55452134276096-v49822/index.html
 *           单个 42KB 的 HTML，全部逻辑内联在一个 <script type="module"> 里。
 * 处理流程：抽取内联脚本 → prettier 还原排版 → 标注符号 → 注入 UGC 关卡 API。
 *
 * 【引擎】纯 Canvas2D，无第三方库。rAF 主循环以 1/120s 固定步长推进（he()）。
 *
 * 【世界数据模型】
 *   b  = 32            格子像素
 *   V  = 176           地图列数
 *   N  = 70            地图行数（含 HUD 预留 I=28 行偏移）
 *   Ft = Uint8Array(V*N)  瓦片网格（行优先）
 *   W(x,y) / pt(x,y,v)    读/写瓦片
 *   K(t)  = 实心（1 岩壁 / 4 隐形墙 / 7 问号块 / 8 废问号 / 9 机关门）
 *   yt(t) = 可踩穿的薄台（2 砖檐 / 6 木箱）
 *   瓦片 id：0 空气 · 1 岩壁 · 2 砖檐 · 3 尖刺 · 4 隐形墙 · 5 脆桥 · 6 木箱
 *            7 问号块 · 8 已敲问号 · 9 机关门
 *
 *   mt = 关卡实体表：player / coin / lamp / tablet / bounce / bulb / pod / weapon
 *                     crawler / floater / piranha（Boss 是独立对象，不在表里）
 *   st = 装饰表：vine / fern / shroom
 *   B  = Boss 竞技场 {x0,x1,floor,gateR,gateL}，Ce 的出生点与活动边界都从它推导
 *   et = 崩落吊桥 {x0,x1,row,g,active,fromRight}
 *   rt = 藤墙 + 竞技场门坐标
 *
 * 【三大类】Se = Player（18 个状态位 + 冲刺/蹬墙跳/三连锤/副武器）、
 *           Ce = Boss（藤冠巨螳，两阶段 + 冲刺/跳劈/藤刺/孢子弹幕 + 幽灵残影）、
 *           Ze = Game（相机、命中停顿、粒子、掉落、Q 方块、过场、HUD、渲染）
 *
 * 【逆向出来的关键函数】ye() 战役关卡生成（全部硬编码调用）、be() 地形烘焙
 *   （5632×2240 画布 + AO + 苔草）、ce() 视差背景、$t() 玩家碰撞、pe() 区域名、
 *   Ne() 主渲染、we() 背景绘制、jt() Boss 绘制、Yt() 玩家绘制。
 *
 * 【我们注入的部分（搜索 "HK" 可见）】
 *   1. he() 里的 window.__HK_PAUSED__ 暂停开关（编辑器用）
 *   2. Ze.update 里 customLevel 时不再按坐标算区域名
 *   3. Ze.update 里终点判定（this.goal）+ 通关横幅 + 计时
 *   4. Ne() 里 hkDrawGoal()：世界里绘制发光的「森之核」终点
 *   5. 文件尾部 HK 关卡 API：exportLevel / applyLevel / captureCampaign /
 *      restoreCampaign / rebuildTerrainOnly / pause / meta ...
 *   6. Se.update 里 noDash 规则位（UGC 关卡可以禁用冲刺）
 * ========================================================================== */
import { drawFrame, isArtReady, IMG } from "../art/assets.js";
import { getHero } from "../content/heroes.js";
(function () {
  const e = document.createElement("link").relList;
  if (e && e.supports && e.supports("modulepreload")) return;
  for (const o of document.querySelectorAll('link[rel="modulepreload"]')) i(o);
  new MutationObserver((o) => {
    for (const a of o)
      if (a.type === "childList")
        for (const r of a.addedNodes)
          r.tagName === "LINK" && r.rel === "modulepreload" && i(r);
  }).observe(document, { childList: !0, subtree: !0 });
  function s(o) {
    const a = {};
    return (
      o.integrity && (a.integrity = o.integrity),
      o.referrerPolicy && (a.referrerPolicy = o.referrerPolicy),
      o.crossOrigin === "use-credentials"
        ? (a.credentials = "include")
        : o.crossOrigin === "anonymous"
          ? (a.credentials = "omit")
          : (a.credentials = "same-origin"),
      a
    );
  }
  function i(o) {
    if (o.ep) return;
    o.ep = !0;
    const a = s(o);
    fetch(o.href, a);
  }
})();
const kt = new Set(),
  bt = new Set(),
  Qt = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "up",
    KeyW: "jump",
    ArrowDown: "down",
    KeyS: "down",
    Space: "jump",
    KeyZ: "jump",
    KeyJ: "attack",
    KeyX: "attack",
    KeyK: "fire",
    KeyC: "fire",
    KeyL: "dash",
    KeyI: "dash",
    KeyE: "interact",
    KeyQ: "switch",
    KeyH: "help",
    KeyM: "mute",
    Enter: "start",
  },
  A = {
    held: (t) => kt.has(t),
    pressed: (t) => bt.has(t),
    anyPressed: () => bt.size > 0,
    endTick() {
      bt.clear();
    },
    onFirst: null,
  };
addEventListener("keydown", (t) => {
  var s;
  const e = Qt[t.code];
  e &&
    (t.preventDefault(),
    t.repeat || (kt.has(e) || bt.add(e), kt.add(e)),
    (s = A.onFirst) == null || s.call(A));
});
addEventListener("keyup", (t) => {
  const e = Qt[t.code];
  e && kt.delete(e);
});
addEventListener("blur", () => {
  (kt.clear(), bt.clear());
});
let $ = null;
const _t = () => $.currentTime;
let nt,
  Ct = !1;
function fe() {
  if (!$) {
    try {
      $ = new AudioContext();
    } catch {
      return;
    }
    ((nt = $.createGain()),
      (nt.gain.value = 0.5),
      nt.connect($.destination),
      ue());
  }
}
function de() {
  ((Ct = !Ct), $ && (nt.gain.value = Ct ? 0 : 0.5));
}
function F(t, e, s, i, o = 0, a = 0) {
  if (!$) return;
  // 每次发声轻微随机音高，避免重复音效听腻
  const pv = 0.96 + Math.random() * 0.08;
  ((t = t * pv), (o = o ? o * pv : 0));
  const r = _t() + a,
    l = $.createOscillator(),
    n = $.createGain();
  ((l.type = s),
    l.frequency.setValueAtTime(t, r),
    o && l.frequency.exponentialRampToValueAtTime(o, r + e),
    n.gain.setValueAtTime(i, r),
    n.gain.exponentialRampToValueAtTime(1e-4, r + e),
    l.connect(n).connect(nt),
    l.start(r),
    l.stop(r + e + 0.02));
}
let ct = null;
function _(t, e, s, i = "lowpass", o = 0) {
  if (!$) return;
  if (!ct) {
    ct = $.createBuffer(1, $.sampleRate, $.sampleRate);
    const f = ct.getChannelData(0);
    for (let m = 0; m < f.length; m++) f[m] = Math.random() * 2 - 1;
  }
  const a = _t() + o,
    r = $.createBufferSource();
  ((r.buffer = ct), (r.loop = !0));
  const l = $.createBiquadFilter();
  ((l.type = i), (l.frequency.value = s));
  const n = $.createGain();
  (n.gain.setValueAtTime(e, a),
    n.gain.exponentialRampToValueAtTime(1e-4, a + t),
    r.connect(l).connect(n).connect(nt),
    r.start(a),
    r.stop(a + t + 0.02));
}
function ue() {
  if ($)
    for (const [t, e] of [
      [55, 0.05],
      [82.6, 0.03],
      [110.4, 0.018],
    ]) {
      const s = $.createOscillator();
      ((s.type = "sine"), (s.frequency.value = t));
      const i = $.createGain();
      i.gain.value = e;
      const o = $.createOscillator();
      o.frequency.value = 0.05 + Math.random() * 0.08;
      const a = $.createGain();
      ((a.gain.value = e * 0.6),
        o.connect(a).connect(i.gain),
        s.connect(i).connect(nt),
        s.start(),
        o.start());
    }
}
const Et = {
    jump: () => F(300, 0.14, "square", 0.05, 560),
    land: () => _(0.08, 0.08, 500),
    dash: () => _(0.16, 0.12, 2400, "bandpass"),
    swing: () => _(0.1, 0.11, 3200, "highpass"),
    hit: () => {
      (_(0.09, 0.2, 1400), F(180, 0.1, "triangle", 0.12, 70));
    },
    kill: () => {
      (_(0.22, 0.2, 900), F(240, 0.25, "sawtooth", 0.07, 50));
    },
    hurt: () => {
      (F(200, 0.3, "sawtooth", 0.12, 55), _(0.2, 0.15, 700));
    },
    coin: () => {
      (F(988, 0.07, "square", 0.045), F(1319, 0.2, "square", 0.045, 0, 0.07));
    },
    bounce: () => F(160, 0.28, "sine", 0.2, 620),
    fire: () => F(520, 0.14, "sawtooth", 0.05, 140),
    stomp: () => {
      (F(420, 0.1, "square", 0.07, 160), _(0.07, 0.12, 900));
    },
    block: () => F(240, 0.09, "square", 0.07, 320),
    crack: () => _(0.18, 0.22, 500),
    breakWall: () => {
      (_(0.6, 0.3, 320), F(90, 0.5, "triangle", 0.15, 40));
    },
    grow: () => {
      (F(220, 0.9, "sine", 0.08, 660), _(0.9, 0.05, 1800, "bandpass"));
    },
    rest: () => {
      (F(523, 0.5, "sine", 0.08),
        F(659, 0.6, "sine", 0.07, 0, 0.15),
        F(784, 0.9, "sine", 0.07, 0, 0.3));
    },
    read: () => F(392, 0.25, "sine", 0.06, 494),
    spit: () => F(300, 0.2, "triangle", 0.07, 120),
    pop: () => _(0.1, 0.12, 1800, "bandpass"),
  },
  M = Object.fromEntries(
    Object.keys(Et).map((t) => {
      let last = 0;
      return [
        t,
        () => {
          const now = performance.now();
          if (now - last < 30) return;
          last = now;
          Et[t]();
        },
      ];
    }),
  ),
  P = Math.PI * 2;
function it(t) {
  return function () {
    ((t |= 0), (t = (t + 1831565813) | 0));
    let e = Math.imul(t ^ (t >>> 15), 1 | t);
    return (
      (e = (e + Math.imul(e ^ (e >>> 7), 61 | e)) ^ e),
      ((e ^ (e >>> 14)) >>> 0) / 4294967296
    );
  };
}
const G = (t, e, s) => (t < e ? e : t > s ? s : t),
  D = (t, e, s) => t + (e - t) * s,
  Zt = (t) => 1 - (1 - t) * (1 - t);
function Kt(t, e, s) {
  return t < e ? Math.min(t + s, e) : Math.max(t - s, e);
}
function Y(t, e) {
  const s = document.createElement("canvas");
  return (
    (s.width = Math.max(1, Math.round(t))),
    (s.height = Math.max(1, Math.round(e))),
    [s, s.getContext("2d")]
  );
}
function X(t, e) {
  return (
    t.x < e.x + e.w && t.x + t.w > e.x && t.y < e.y + e.h && t.y + t.h > e.y
  );
}
const b = 32,
  V = 176,
  I = 28,
  N = 42 + I,
  tt = 0,
  ot = 1,
  gt = 2,
  ut = 3,
  te = 4,
  ee = 5,
  ie = 6,
  ht = 7,
  se = 8,
  Dt = 9,
  Ft = new Uint8Array(V * N);
function W(t, e) {
  return t < 0 || t >= V || e < 0 || e >= N ? ot : Ft[e * V + t];
}
function pt(t, e, s) {
  t < 0 || t >= V || e < 0 || e >= N || (Ft[e * V + t] = s);
}
const K = (t) => t === ot || t === te || t === ht || t === se || t === Dt,
  yt = (t) => t === gt || t === ie,
  mt = [],
  st = [],
  et = { x0: 133, x1: 144, row: 36 + I },
  rt = {
    y0: 12 + I,
    x1: 166,
    y1: 22 + I,
    wallX0: 151,
    wallX1: 152,
    wallY0: 17 + I,
    wallY1: 20 + I,
  },
  B = {
    x0: 66,
    x1: 101,
    floor: -12 + I,
    gateR: { x: 102, y0: -19 + I, y1: -13 + I },
    gateL: { x: 65, y0: -17 + I, y1: -13 + I },
  };
function pe(t, e) {
  return e < -11 + I
    ? t < 58
      ? "弹蘑井"
      : t < 103
        ? "巨螳修剪场"
        : t >= 152
          ? "孢子巢"
          : "藤蔓回廊 · 高处"
    : t >= 54 && t < 58 && e < 28 + I
      ? "弹蘑井"
      : t < 57
        ? "庭园入口"
        : t < 112
          ? "弹蘑温室"
          : "藤蔓回廊";
}
function xt(t, e) {
  for (let s = t.y0; s <= t.y1; s++) pt(t.x, s, e ? Dt : tt);
}
function ye() {
  (Ft.fill(ot), (mt.length = 0), (st.length = 0));
  const t = (r, l, n, f, m = ot) => {
      for (let d = l; d <= f; d++) for (let x = r; x <= n; x++) pt(x, d + I, m);
    },
    e = (r, l, n, f) => t(r, l, n, f, tt),
    s = (r, l, n, f, m) => {
      for (let d = r; d <= l; d++) {
        const x = Math.round(
            ((Math.sin(d * 0.61 + m) + Math.sin(d * 0.23 + m * 2.1) + 2) / 4) *
              f,
          ),
          g = Math.min(x, d - r, l - d);
        for (let u = 1; u <= g; u++) pt(d, n - u + I, tt);
      }
    },
    i = (r, l, n, f = {}) =>
      mt.push({ type: r, x: (l + 0.5) * b, y: (n + I) * b, ...f }),
    o = (r, l, n) => {
      for (let f = r; f <= l; f++)
        mt.push({ type: "coin", x: (f + 0.5) * b, y: (n + I) * b + 14 });
    },
    a = (r, l, n) => t(r, n, l, n, gt);
  (e(4, 25, 44, 35),
    s(4, 44, 25, 3, 1),
    t(17, 35, 27, 35),
    t(19, 34, 25, 34),
    t(22, 30, 22, 30, ht),
    a(31, 34, 33),
    a(36, 39, 30),
    o(31, 34, 32),
    o(36, 39, 29),
    i("player", 7, 36),
    i("lamp", 10, 36),
    i("tablet", 14, 36, {
      title: "苔灯营地 · 路碑",
      text: "苍穹碎成七章的那夜，四位守关者各取一片碎章，沉入古国四境。由此深入，便是藤壳庭园——园丁之王守着第一章的碎片。",
    }),
    i("crawler", 40, 36),
    i("pod", 29, 36),
    i("pod", 43, 36),
    e(45, 29, 59, 35),
    s(45, 59, 29, 1, 2),
    e(50, 36, 53, 37),
    t(50, 37, 53, 37, ut),
    e(60, 7, 110, 35),
    s(60, 110, 7, 3, 3),
    t(74, 30, 82, 31),
    a(85, 88, 27),
    a(91, 94, 24),
    t(97, 21, 110, 23),
    e(86, 36, 91, 37),
    t(86, 37, 91, 37, ut),
    a(88, 89, 34),
    a(91, 95, 15),
    t(77, 12, 87, 13),
    t(81, 8, 81, 8, ht),
    i("bounce", 70, 36),
    i("bounce", 99, 21),
    i("crawler", 78, 30),
    i("crawler", 100, 36),
    i("piranha", 105, 36),
    i("piranha", 107, 21),
    i("floater", 89, 20),
    i("floater", 68, 23),
    i("floater", 85, 9.5),
    i("pod", 64, 36),
    i("pod", 95, 36),
    i("tablet", 66, 36, {
      title: "温室铭牌",
      text: "弹蘑由初代园丁亲手栽下，供后来者攀上高处。踩上去吧——它们还记得，如何托起一位旅人。",
    }),
    o(75, 81, 29),
    o(86, 87, 26),
    o(92, 93, 23),
    o(92, 94, 14),
    o(78, 80, 11),
    o(82, 84, 11),
    e(111, 30, 118, 35),
    e(119, 27, 168, 35),
    s(119, 168, 27, 2, 4),
    e(133, 36, 144, 37),
    t(133, 37, 144, 37, ut),
    t(133, 36, 144, 36, ee),
    i("bulb", 130, 36, { side: -1 }),
    i("bulb", 150, 36, { side: 1 }),
    i("piranha", 154, 36),
    i("crawler", 159, 36),
    i("floater", 161, 30),
    i("pod", 162, 36),
    i("tablet", 164, 36, {
      title: "回廊供台",
      text: "前人留下的龟壳仍在供台上打转——掷出去，它会回到你手里。沿上层回廊一路向上攀，便是巨螳的修剪场。",
    }),
    i("weapon", 167, 36, { weapon: "shell" }),
    o(136, 141, 34),
    e(111, 15, 125, 20),
    e(126, 10, 150, 20),
    s(126, 150, 10, 2, 5),
    a(130, 133, 18),
    o(130, 133, 17),
    e(146, 21, 148, 26),
    a(146, 148, 21),
    i("crawler", 118, 21),
    i("floater", 137, 13),
    i("floater", 143, 14),
    i("crawler", 138, 21),
    i("pod", 135, 21),
    t(rt.wallX0, rt.wallY0 - I, rt.wallX1, rt.wallY1 - I, te),
    e(153, 14, 164, 20),
    t(158, 16, 158, 16, ht),
    o(154, 156, 20),
    o(160, 161, 20),
    i("tablet", 163, 21, {
      title: "残页 · 其一",
      text: "园丁并非被回声夺走了心智。它只是答应过，要等花园的主人回来。",
    }),
    a(127, 129, 15),
    a(130, 131, 12),
    e(127, -11, 131, 9));
  for (let r = 0; r < 7; r++) {
    const l = 9 - r * 3;
    (r % 2 === 0 ? a(127, 128, l) : a(130, 131, l),
      o(r % 2 === 0 ? 127 : 130, r % 2 === 0 ? 128 : 131, l - 1));
  }
  (e(102, -19, 151, -13),
    s(104, 151, -19, 2, 6),
    a(127, 131, -12),
    i("lamp", 113, -12),
    i("tablet", 107, -12, {
      title: "修剪场界碑",
      text: "花开之前，闲人止步。——园丁　（碑脚有后人刻的小字：它的冲斩，要么跳过去，要么迎着它冲刺穿过去；它落地劈空之后，才是出锤的时候。）",
    }),
    i("crawler", 142, -12),
    i("pod", 120, -12),
    i("pod", 146, -12),
    e(152, -24, 172, -13),
    s(152, 172, -24, 2, 7),
    a(159, 164, -16),
    o(159, 164, -17),
    i("floater", 157, -18),
    i("floater", 165, -21),
    i("floater", 170, -17),
    i("piranha", 162, -12));
  for (const r of [154, 156, 166, 169]) i("pod", r, -12);
  (i("pod", 160, -16),
    i("pod", 163, -16),
    i("tablet", 158, -12, {
      title: "巢壁刻痕",
      text: "飘蘑在此孵化。园丁从不驱赶它们——「它们也是花。」",
    }),
    i("weapon", 171, -12, { weapon: "spore" }),
    e(B.x0, -26, B.x1, -13),
    i("bounce", 68, -12, { landOnly: !0 }),
    i("bounce", 99, -12, { landOnly: !0 }),
    e(58, -17, 65, -13),
    e(55, -17, 57, 28));
  for (const r of [33, 27, 21, 15, 9, 3, -3, -9])
    (a(55, 56, r), r !== -9 && i("bounce", 55.5, r));
  (xt(B.gateL, !0), xe());
}
function xe() {
  const t = it(20261115);
  for (let e = 1; e < N - 1; e++)
    for (let s = 1; s < V - 1; s++) {
      if (W(s, e) !== ot) continue;
      const o = W(s, e - 1),
        a = W(s, e + 1),
        r = s >= B.x0 && s <= B.x1 && e === B.floor;
      if (o === tt) {
        const l = 2 + Math.floor(t() * 3);
        for (let f = 0; f < l; f++)
          st.push({
            kind: "grass",
            x: s * b + t() * b,
            y: e * b,
            seed: t() * 100,
            len: 8 + t() * 14,
          });
        const n = t();
        n < 0.1
          ? st.push({
              kind: "shroom",
              x: s * b + 6 + t() * 20,
              y: e * b,
              seed: t() * 100,
              len: 7 + t() * 9,
            })
          : n < 0.2 &&
            !r &&
            st.push({
              kind: "fern",
              x: s * b + 16,
              y: e * b,
              seed: t() * 100,
              len: 22 + t() * 22,
            });
      }
      if (a === tt && t() < 0.3) {
        let l = 0;
        for (; l < 8 && W(s, e + 1 + l) === tt;) l++;
        const n = Math.min(l * b - 26, 230);
        n > 30 &&
          st.push({
            kind: "vine",
            x: s * b + 4 + t() * 24,
            y: (e + 1) * b - 3,
            seed: t() * 100,
            len: 30 + t() * (n - 30),
          });
      }
    }
}
function $t(t, e, s, i = !1) {
  if (
    ((t.hitL = t.hitR = t.hitU = !1),
    (t.onGround = !1),
    (t.onPlatform = !1),
    (t.bumpX = -1),
    (t.bumpY = -1),
    e !== 0)
  ) {
    t.x += e;
    const o = Math.floor(t.y / b),
      a = Math.floor((t.y + t.h - 0.01) / b);
    if (e > 0) {
      const r = Math.floor((t.x + t.w) / b);
      for (let l = o; l <= a; l++)
        if (K(W(r, l))) {
          ((t.x = r * b - t.w - 0.01), (t.hitR = !0), (t.vx = 0));
          break;
        }
    } else {
      const r = Math.floor(t.x / b);
      for (let l = o; l <= a; l++)
        if (K(W(r, l))) {
          ((t.x = (r + 1) * b + 0.01), (t.hitL = !0), (t.vx = 0));
          break;
        }
    }
  }
  if (s !== 0) {
    const o = t.y + t.h;
    t.y += s;
    const a = Math.floor(t.x / b),
      r = Math.floor((t.x + t.w - 0.01) / b);
    if (s > 0) {
      const l = Math.floor((t.y + t.h) / b);
      let n = !1,
        f = !1;
      for (let m = a; m <= r; m++) {
        const d = W(m, l);
        K(d) ? (n = !0) : yt(d) && !i && o <= l * b + 0.5 && (f = !0);
      }
      (n || f) &&
        ((t.y = l * b - t.h),
        (t.vy = 0),
        (t.onGround = !0),
        (t.onPlatform = !n));
    } else {
      const l = Math.floor(t.y / b),
        n = Math.floor((t.x + t.w / 2) / b);
      let f = -1;
      if (K(W(n, l))) f = n;
      else
        for (let m = a; m <= r; m++)
          if (K(W(m, l))) {
            f = m;
            break;
          }
      f >= 0 &&
        ((t.y = (l + 1) * b),
        (t.vy = 0),
        (t.hitU = !0),
        (t.bumpX = f),
        (t.bumpY = l));
    }
  }
}
const Pt = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.7, 0.7],
    [-0.7, 0.7],
    [0.7, -0.7],
    [-0.7, -0.7],
  ],
  Wt = [[0, 1]];
function be() {
  const t = V * b,
    e = N * b,
    s = it(7),
    [i, o] = Y(t, e);
  o.fillStyle = "#000";
  for (let k = 0; k < N; k++)
    for (let v = 0; v < V; v++) {
      if (W(v, k) !== ot) continue;
      o.fillRect(v * b, k * b, b, b);
      const w = v * b,
        c = k * b;
      if (W(v, k + 1) === tt && W(v, k + 2) === tt && s() < 0.6) {
        const h = w + 4 + s() * 24,
          T = 6 + s() * 10,
          S = 8 + s() * s() * 46;
        (o.beginPath(),
          o.moveTo(h - T, c + b - 1),
          o.lineTo(h + T, c + b - 1),
          o.lineTo(h + (s() - 0.5) * 6, c + b + S),
          o.fill());
      }
      for (const h of [-1, 1])
        W(v + h, k) === tt &&
          s() < 0.5 &&
          (o.beginPath(),
          o.arc(h < 0 ? w + 2 : w + b - 2, c + s() * b, 4 + s() * 5, 0, P),
          o.fill());
    }
  const [a, r] = Y(t, e);
  if ("filter" in r) {
    ((r.filter = "blur(4px)"), r.drawImage(i, 0, 0), (r.filter = "none"));
    const k = r.getImageData(0, 0, t, e),
      v = k.data;
    for (let w = 3; w < v.length; w += 4) {
      const c = v[w];
      v[w] = c <= 112 ? 0 : c >= 144 ? 255 : (c - 112) * 8;
    }
    r.putImageData(k, 0, 0);
  } else r.drawImage(i, 0, 0);
  i.width = 1;
  const [l, n] = Y(t, e);
  (n.drawImage(a, 0, 0), (n.globalCompositeOperation = "source-atop"));
  const f = n.createLinearGradient(0, 0, 0, e);
  (f.addColorStop(0, "#0a1b1e"),
    f.addColorStop(1, "#040b0d"),
    (n.fillStyle = f),
    n.fillRect(0, 0, t, e));
  for (let k = 0; k < 700; k++) {
    const v = s() * t,
      w = s() * e,
      c = 40 + s() * 120,
      h = n.createRadialGradient(v, w, 0, v, w, c);
    (h.addColorStop(0, s() < 0.5 ? "rgba(40,90,88,0.10)" : "rgba(0,0,0,0.22)"),
      h.addColorStop(1, "rgba(0,0,0,0)"),
      (n.fillStyle = h),
      n.fillRect(v - c, w - c, c * 2, c * 2));
  }
  n.lineCap = "round";
  for (let k = 0; k < 2600; k++) {
    const v = s() * t,
      w = s() * e,
      c = 14 + s() * 60;
    ((n.strokeStyle = `rgba(90,150,140,${0.03 + s() * 0.06})`),
      (n.lineWidth = 1 + s() * 1.5),
      n.beginPath(),
      n.moveTo(v, w),
      n.quadraticCurveTo(
        v + c / 2,
        w + (s() - 0.5) * 14,
        v + c,
        w + (s() - 0.5) * 10,
      ),
      n.stroke());
  }
  const [m, d] = Y(t, e),
    [x, g] = Y(t, e),
    u = (k, v, w, c, h = 0) => {
      ((d.globalCompositeOperation = "copy"),
        d.drawImage(a, 0, 0),
        (d.globalCompositeOperation = "destination-in"));
      for (const [T, S] of c) d.drawImage(a, T * k, S * k);
      ((g.globalCompositeOperation = "copy"),
        g.drawImage(a, 0, 0),
        (g.globalCompositeOperation = "destination-out"),
        g.drawImage(m, 0, 0),
        (g.globalCompositeOperation = "source-in"),
        (g.fillStyle = v),
        g.fillRect(0, 0, t, e),
        (n.globalAlpha = w),
        h && "filter" in n && (n.filter = `blur(${h}px)`),
        n.drawImage(x, 0, 0),
        "filter" in n && (n.filter = "none"),
        (n.globalAlpha = 1));
    };
  (u(22, "#16443f", 0.55, Pt, 7),
    u(8, "#1f5a50", 0.5, Pt, 3),
    u(2.5, "#3f8f7a", 0.55, Pt),
    u(20, "#2c7558", 0.75, Wt, 4),
    u(8, "#5cae7c", 0.95, Wt, 1),
    u(2.5, "#cdf7d2", 0.85, Wt),
    (m.width = 1),
    (x.width = 1),
    (n.globalCompositeOperation = "source-over"));
  for (let k = 0; k < N; k++)
    for (let v = 0; v < V; v++) {
      if (W(v, k) === gt && W(v - 1, k) !== gt) {
        let w = v;
        for (; W(w + 1, k) === gt;) w++;
        ge(n, v * b, (w + 1) * b, k * b, s);
      }
      W(v, k) === ut && me(n, v * b, (k + 1) * b, s);
    }
  const [p, y] = Y(t / 4, e / 4);
  return (
    "filter" in y && (y.filter = "blur(10px)"),
    y.drawImage(a, 0, 0, t / 4, e / 4),
    "filter" in y && (y.filter = "none"),
    (y.globalCompositeOperation = "source-in"),
    (y.fillStyle = "#020a0c"),
    y.fillRect(0, 0, p.width, p.height),
    (a.width = 1),
    { canvas: l, ao: p }
  );
}
function ge(t, e, s, i, o) {
  ((t.strokeStyle = "#08171a"), (t.lineCap = "round"));
  for (let a = e + 8; a < s - 6; a += 9 + o() * 14) {
    const r = 6 + o() * 20;
    ((t.lineWidth = 1.5 + o() * 1.5),
      t.beginPath(),
      t.moveTo(a, i + 8),
      t.quadraticCurveTo(
        a + (o() - 0.5) * 8,
        i + 8 + r * 0.6,
        a + (o() - 0.5) * 10,
        i + 8 + r,
      ),
      t.stroke());
  }
  ((t.fillStyle = "#0a1c1f"),
    t.beginPath(),
    t.moveTo(e + 3, i),
    t.lineTo(s - 3, i),
    t.quadraticCurveTo(s + 3, i + 6, s - 8, i + 12),
    t.lineTo(e + 8, i + 12),
    t.quadraticCurveTo(e - 3, i + 6, e + 3, i),
    t.fill(),
    (t.strokeStyle = "#2a6a5c"),
    (t.lineWidth = 1),
    t.stroke(),
    (t.fillStyle = "#4f9f74"),
    t.beginPath(),
    t.roundRect(e + 2, i, s - e - 4, 4, 2),
    t.fill(),
    (t.fillStyle = "#cdf7d2"),
    t.fillRect(e + 5, i, s - e - 10, 1.2));
}
function me(t, e, s, i) {
  ((t.strokeStyle = "#0a1a1c"),
    (t.lineWidth = 5),
    (t.lineCap = "round"),
    t.beginPath(),
    t.moveTo(e - 2, s - 5),
    t.bezierCurveTo(e + 8, s - 16 - i() * 6, e + 22, s + 2, e + 34, s - 8),
    t.stroke());
  for (let o = 0; o < 5; o++) {
    const a = e + 2 + o * 7 + i() * 3,
      r = 15 + i() * 15,
      l = (i() - 0.5) * 12,
      n = 3.5 + i() * 2,
      f = t.createLinearGradient(0, s, 0, s - r);
    (f.addColorStop(0, "#0b1b1e"),
      f.addColorStop(0.6, "#2b4a4b"),
      f.addColorStop(1, "#d9e8dc"),
      (t.fillStyle = f),
      t.beginPath(),
      t.moveTo(a - n, s),
      t.lineTo(a + l, s - r),
      t.lineTo(a + n, s),
      t.fill());
  }
}
const L = 2400,
  E = 1040;
function Z(t, e, s) {
  (s(t), t - e < 0 && s(t + L), t + e > L && s(t - L));
}
function zt(t, e, s, i, o) {
  const a = o - i;
  (t.beginPath(),
    t.moveTo(e - s * 2.2, i),
    t.bezierCurveTo(
      e - s * 0.8,
      i + a * 0.1,
      e - s * 0.55,
      i + a * 0.25,
      e - s * 0.5,
      i + a * 0.5,
    ),
    t.bezierCurveTo(
      e - s * 0.55,
      o - a * 0.2,
      e - s * 0.9,
      o - a * 0.08,
      e - s * 2.6,
      o,
    ),
    t.lineTo(e + s * 2.6, o),
    t.bezierCurveTo(
      e + s * 0.9,
      o - a * 0.08,
      e + s * 0.55,
      o - a * 0.2,
      e + s * 0.5,
      i + a * 0.5,
    ),
    t.bezierCurveTo(
      e + s * 0.55,
      i + a * 0.25,
      e + s * 0.8,
      i + a * 0.1,
      e + s * 2.2,
      i,
    ),
    t.closePath(),
    t.fill());
}
function Bt(t, e, s, i, o, a) {
  (t.beginPath(),
    t.moveTo(e - i * 0.16, s),
    t.quadraticCurveTo(
      e - i * 0.1 + a * 0.5,
      s - o * 0.5,
      e + a - i * 0.1,
      s - o,
    ),
    t.lineTo(e + a + i * 0.1, s - o),
    t.quadraticCurveTo(e + i * 0.1 + a * 0.5, s - o * 0.5, e + i * 0.2, s),
    t.fill());
  const r = e + a,
    l = s - o;
  (t.beginPath(),
    t.moveTo(r - i, l + i * 0.12),
    t.bezierCurveTo(
      r - i * 1.02,
      l - i * 0.95,
      r + i * 1.02,
      l - i * 0.95,
      r + i,
      l + i * 0.12,
    ),
    t.quadraticCurveTo(r, l + i * 0.34, r - i, l + i * 0.12),
    t.fill());
}
function ke(t, e, s, i, o) {
  t.lineCap = "round";
  const a = 5 + Math.floor(o() * 4);
  for (let r = 0; r < a; r++) {
    const l = -Math.PI / 2 + (r / (a - 1) - 0.5) * 2.2 + (o() - 0.5) * 0.2,
      n = i * (0.6 + o() * 0.5),
      f = e + Math.cos(l) * n,
      m = s + Math.sin(l) * n * 0.9 + n * 0.25,
      d = e + Math.cos(l) * n * 0.55,
      x = s + Math.sin(l) * n * 0.9;
    ((t.lineWidth = i * 0.07),
      t.beginPath(),
      t.moveTo(e, s),
      t.quadraticCurveTo(d, x, f, m),
      t.stroke(),
      (t.lineWidth = i * 0.035));
    for (let g = 1; g < 7; g++) {
      const u = g / 7,
        p = (1 - u) * (1 - u) * e + 2 * (1 - u) * u * d + u * u * f,
        y = (1 - u) * (1 - u) * s + 2 * (1 - u) * u * x + u * u * m,
        k = i * 0.18 * (1 - u * 0.6);
      (t.beginPath(),
        t.moveTo(
          p - k * Math.sin(l) - k * 0.3,
          y + k * Math.cos(l) * 0.4 + k * 0.5,
        ),
        t.lineTo(p, y),
        t.lineTo(
          p + k * Math.sin(l) + k * 0.3,
          y - k * Math.cos(l) * 0.4 + k * 0.5,
        ),
        t.stroke());
    }
  }
}
function qt(t, e, s, i, o, a) {
  const r = (o() - 0.5) * s * 0.3;
  if (
    ((t.lineWidth = i),
    (t.lineCap = "round"),
    t.beginPath(),
    t.moveTo(e, -10),
    t.bezierCurveTo(e + r * 0.3, s * 0.35, e + r, s * 0.7, e + r * 0.6, s),
    t.stroke(),
    a)
  )
    for (let l = 0.2; l < 1; l += 0.09 + o() * 0.06) {
      const n = e + r * l * 0.8,
        f = s * l,
        m = 5 + o() * 8,
        d = o() < 0.5 ? -1 : 1;
      (t.beginPath(),
        t.ellipse(n + d * m * 0.8, f + m * 0.3, m, m * 0.42, d * 0.6, 0, P),
        t.fill());
    }
}
function ve(t, e, s, i, o, a) {
  const r = () => {
    (t.beginPath(),
      t.moveTo(e - i / 2, s),
      t.lineTo(e - i / 2, s - o * 0.45),
      t.bezierCurveTo(
        e - i / 2,
        s - o * 1.02,
        e + i / 2,
        s - o * 1.02,
        e + i / 2,
        s - o * 0.45,
      ),
      t.lineTo(e + i / 2, s));
  };
  (t.save(),
    r(),
    t.closePath(),
    (t.fillStyle = "rgba(150,235,210,0.045)"),
    t.fill(),
    t.clip(),
    (t.lineWidth = 3));
  for (let l = e - i / 2 + 62; l < e + i / 2; l += 62)
    (t.beginPath(),
      t.moveTo(l, s),
      t.lineTo(l, s - o * (0.5 + a() * 0.6)),
      t.stroke());
  for (let l = s - 70; l > s - o; l -= 84) {
    t.beginPath();
    let n = e - i / 2;
    for (t.moveTo(n, l); n < e + i / 2;)
      ((n += 62), a() < 0.82 ? t.lineTo(n, l) : t.moveTo(n, l));
    t.stroke();
  }
  for (let l = 0; l < 6; l++) {
    t.fillStyle = "rgba(170,245,220,0.07)";
    const n = e - i / 2 + 62 * Math.floor(a() * (i / 62)),
      f = s - 70 - 84 * Math.floor(a() * (o / 100));
    t.fillRect(n, f - 84, 62, 84);
  }
  (t.restore(),
    (t.lineWidth = 11),
    r(),
    t.stroke(),
    (t.lineWidth = 5),
    t.beginPath(),
    t.moveTo(e, s - o * 0.87),
    t.lineTo(e, s - o * 0.87 - 46),
    t.stroke(),
    t.beginPath(),
    t.arc(e, s - o * 0.87 - 54, 8, 0, P),
    t.fill());
}
function Rt(t, e, s, i, o) {
  const a = t.createRadialGradient(e, s, 0, e, s, i);
  (a.addColorStop(0, o),
    a.addColorStop(1, "rgba(0,0,0,0)"),
    (t.fillStyle = a),
    t.fillRect(e - i, s - i, i * 2, i * 2));
}
function At(t, e, s) {
  const [i, o] = Y(L, E);
  (e && "filter" in o && (o.filter = `blur(${e}px)`),
    o.drawImage(t, 0, 0),
    o.drawImage(t, -L, 0),
    o.drawImage(t, L, 0),
    "filter" in o && (o.filter = "none"),
    (o.globalCompositeOperation = "source-atop"));
  const a = o.createLinearGradient(0, E * 0.35, 0, E);
  return (
    a.addColorStop(0, "rgba(0,0,0,0)"),
    a.addColorStop(1, s),
    (o.fillStyle = a),
    o.fillRect(0, 0, L, E),
    i
  );
}
function ce() {
  const t = it(99),
    e = [];
  {
    const [u, p] = Y(L, E);
    p.fillStyle = "#1d5d58";
    for (let y = 0; y < 9; y++) {
      const k = (y + t() * 0.7) * (L / 9);
      Z(k, 400, (v) => zt(p, v, 30 + t() * 50, -20, E + 20));
    }
    p.fillStyle = "#1a5550";
    for (let y = 0; y < 7; y++) {
      const k = t() * L,
        v = 90 + t() * 130,
        w = 300 + t() * 380,
        c = (t() - 0.5) * 80;
      Z(k, 300, (h) => Bt(p, h, E, v, w, c));
    }
    e.push({ c: At(u, 5, "rgba(70,170,150,0.35)"), p: 0.07 });
  }
  {
    const [u, p] = Y(L, E);
    ((p.strokeStyle = "#124643"), (p.fillStyle = "#124643"));
    for (let y = 0; y < 3; y++) {
      const k = 300 + y * 800 + t() * 120,
        v = 520 + t() * 120,
        w = 640 + t() * 200;
      Z(k, 420, (c) => {
        ((p.strokeStyle = "#124643"),
          (p.fillStyle = "#124643"),
          ve(p, c, E, v, w, it(y * 31 + 5)));
      });
    }
    ((p.fillStyle = "#0f3d3b"), (p.strokeStyle = "#0f3d3b"));
    for (let y = 0; y < 6; y++) {
      const k = t() * L,
        v = 22 + t() * 34;
      Z(k, 200, (w) => zt(p, w, v, -20, E + 20));
    }
    for (let y = 0; y < 9; y++) {
      const k = t() * L,
        v = 40 + t() * 80,
        w = 120 + t() * 260,
        c = (t() - 0.5) * 50;
      Z(k, 200, (h) => Bt(p, h, E, v, w, c));
    }
    for (let y = 0; y < 26; y++) {
      const k = t() * L,
        v = 120 + t() * 380,
        w = Math.floor(t() * 1e6);
      Z(k, 120, (c) => qt(p, c, v, 3 + (w % 5), it(w), !1));
    }
    e.push({ c: At(u, 2.5, "rgba(60,150,130,0.28)"), p: 0.2 });
  }
  {
    const [u, p] = Y(L, E),
      y = "#0a2b2b";
    ((p.fillStyle = y), (p.strokeStyle = y));
    for (let c = 0; c < 5; c++) {
      const h = t() * L,
        T = 16 + t() * 22;
      Z(h, 160, (S) => zt(p, S, T, -20, E + 20));
    }
    for (let c = 0; c < 20; c++) {
      const h = t() * L,
        T = 90 + t() * 330,
        S = Math.floor(t() * 1e6);
      Z(h, 120, (H) => qt(p, H, T, 2.5 + (S % 3), it(S), !0));
    }
    const k = [];
    for (let c = 0; c < 14; c++) {
      const h = t() * L,
        T = 26 + t() * 46,
        S = 70 + t() * 190,
        H = (t() - 0.5) * 40;
      Z(h, 120, (j) => {
        (Bt(p, j, E, T, S, H), k.push([j + H, E - S, T]));
      });
    }
    for (let c = 0; c < 16; c++) {
      const h = t() * L,
        T = 80 + t() * 110,
        S = Math.floor(t() * 1e6);
      Z(h, 160, (H) => ke(p, H, E + 10, T, it(S)));
    }
    const v = At(u, 1.2, "rgba(40,120,105,0.2)"),
      w = v.getContext("2d");
    w.globalCompositeOperation = "lighter";
    for (const [c, h, T] of k) {
      Rt(w, c, h + 4, T * 1.6, "rgba(120,255,210,0.22)");
      for (let S = 0; S < 4; S++)
        Rt(
          w,
          c + (t() - 0.5) * T * 1.3,
          h - t() * T * 0.5,
          5 + t() * 5,
          "rgba(190,255,225,0.75)",
        );
    }
    e.push({ c: v, p: 0.42 });
  }
  const [s, i] = Y(1024, 512);
  for (let u = 0; u < 90; u++) {
    const p = t() * 1024,
      y = 120 + t() * 300,
      k = 60 + t() * 150;
    for (const v of [-1024, 0, 1024])
      Rt(i, p + v, y, k, "rgba(170,240,215,0.07)");
  }
  const o = 2600,
    [a, r] = Y(o, 720);
  ((r.fillStyle = "#010506"), (r.strokeStyle = "#010506"));
  for (let u = 0; u < 9; u++) {
    const p = t() * o,
      y = 4 + Math.floor(t() * 6);
    for (let k = 0; k < y; k++) {
      const v = p + (t() - 0.5) * 150,
        w = 50 + t() * 120,
        c = (t() - 0.5) * 90,
        h = 9 + t() * 12;
      for (const T of [-o, 0, o])
        (r.beginPath(),
          r.moveTo(v + T - h, 730),
          r.quadraticCurveTo(
            v + T - h * 0.4 + c * 0.3,
            730 - w * 0.6,
            v + T + c,
            730 - w,
          ),
          r.quadraticCurveTo(
            v + T + h * 0.8 + c * 0.3,
            730 - w * 0.5,
            v + T + h,
            730,
          ),
          r.fill());
    }
  }
  for (let u = 0; u < 10; u++) {
    const p = t() * o,
      y = 50 + t() * 120,
      k = Math.floor(t() * 1e6);
    for (const v of [-o, 0, o]) qt(r, p + v, y, 5 + (k % 5), it(k), !0);
  }
  const [l, n] = Y(o, 720);
  ("filter" in n && (n.filter = "blur(3.5px)"),
    n.drawImage(a, 0, 0),
    n.drawImage(a, -o, 0),
    n.drawImage(a, o, 0));
  const [f, m] = Y(512, 288),
    d = m.createRadialGradient(256, 144, 90, 256, 144, 300);
  (d.addColorStop(0, "rgba(0,0,0,0)"),
    d.addColorStop(0.7, "rgba(0,6,8,0.35)"),
    d.addColorStop(1, "rgba(0,4,6,0.85)"),
    (m.fillStyle = d),
    m.fillRect(0, 0, 512, 288));
  const x = [];
  for (let u = 0; u < 90; u++)
    x.push({
      x: t(),
      y: t(),
      z: 0.25 + t() * 1.1,
      s: 0.8 + t() * 2.2,
      ph: t() * P,
    });
  const g = [];
  for (let u = 0; u < 9; u++)
    g.push({ x: u * 420 + t() * 240, w: 70 + t() * 120, ph: t() * P });
  return { layers: e, fog: s, fore: l, vignette: f, motes: x, shafts: g };
}
function we(t, e, s, i, o, a, r, l) {
  const n = t.createLinearGradient(0, 0, 0, a);
  (n.addColorStop(0, "#103c41"),
    n.addColorStop(0.45, "#1f6b62"),
    n.addColorStop(1, "#0a2c31"),
    (t.fillStyle = n),
    t.fillRect(0, 0, o, a),
    (t.globalCompositeOperation = "lighter"));
  for (let f = 0; f < 4; f++) {
    const m = ((f * 760 + 300 - s * 0.04) % (o + 800)) - 200,
      d = 250 + Math.sin(f * 2.3) * 120 - i * 0.04,
      x = t.createRadialGradient(m, d, 0, m, d, 430);
    (x.addColorStop(0, "rgba(110,230,190,0.20)"),
      x.addColorStop(1, "rgba(0,0,0,0)"),
      (t.fillStyle = x),
      t.fillRect(m - 430, d - 430, 860, 860));
  }
  ((t.globalCompositeOperation = "source-over"),
    e.layers.forEach((f, m) => {
      const d = -(((s * f.p) % L) + L) % L,
        x = Math.min(0, -(E - a) + (l - i) * f.p * 0.9);
      if (
        (t.drawImage(f.c, d, x),
        d + L < o && t.drawImage(f.c, d + L, x),
        m === 0)
      ) {
        t.globalCompositeOperation = "lighter";
        for (const g of e.shafts) {
          const u = ((((g.x - s * 0.14) % 3800) + 3800) % 3800) - 500;
          if (u < -400 || u > o + 500) continue;
          const p = 0.1 + 0.05 * Math.sin(r * 0.4 + g.ph),
            y = t.createLinearGradient(0, 0, 0, a);
          (y.addColorStop(0, `rgba(170,255,220,${p})`),
            y.addColorStop(1, "rgba(170,255,220,0)"),
            (t.fillStyle = y),
            t.beginPath(),
            t.moveTo(u, -10),
            t.lineTo(u + g.w, -10),
            t.lineTo(u + g.w * 2.4 - 330, a + 10),
            t.lineTo(u - 330 - g.w * 0.6, a + 10),
            t.fill());
        }
        t.globalCompositeOperation = "source-over";
      }
      if (m === 1) {
        t.globalCompositeOperation = "lighter";
        const g = -(((s * 0.3 + r * 14) % 1024) + 1024) % 1024;
        for (let u = g; u < o; u += 1024)
          t.drawImage(e.fog, u, a - 500 - i * 0.1, 1024, 620);
        t.globalCompositeOperation = "source-over";
      }
    }));
}
function Te(t, e, s, i, o, a, r) {
  const l = e.fore.width,
    n = -(((s * 1.45) % l) + l) % l,
    f = 0;
  (t.drawImage(e.fore, n, f),
    n + l < o && t.drawImage(e.fore, n + l, f),
    (t.globalCompositeOperation = "lighter"));
  for (const m of e.motes) {
    const d = o + 120,
      x =
        ((((m.x * d * 2 -
          s * m.z +
          Math.sin(r * 0.3 + m.ph) * 30 +
          r * 6 * m.z) %
          d) +
          d) %
          d) -
        60,
      g = a + 120,
      u =
        ((((m.y * g * 2 - i * m.z + Math.cos(r * 0.4 + m.ph) * 22 - r * 5) %
          g) +
          g) %
          g) -
        60,
      p = 0.2 + 0.18 * Math.sin(r * 1.3 + m.ph * 3),
      y = m.s * 2.8 * m.z,
      k = t.createRadialGradient(x, u, 0, x, u, y);
    (k.addColorStop(0, `rgba(200,255,225,${p})`),
      k.addColorStop(1, "rgba(200,255,225,0)"),
      (t.fillStyle = k),
      t.fillRect(x - y, u - y, y * 2, y * 2));
  }
  ((t.globalCompositeOperation = "source-over"),
    t.drawImage(e.vignette, 0, 0, o, a));
}
const It = 2200,
  Vt = 270,
  Me = 690,
  Ht = 980,
  vt = {
    fire: { name: "火焰花", desc: "弹地火球", cd: 0.38 },
    shell: { name: "回旋龟壳", desc: "掷出后飞回，来回都会伤敌", cd: 0.3 },
    spore: {
      name: "毒蘑喷雾",
      desc: "抛出孢子团，留下持续伤害的毒云",
      cd: 1.3,
    },
  };
class Se {
  constructor() {
    ((this.w = 22),
      (this.h = 42),
      (this.x = 0),
      (this.y = 0),
      (this.vx = 0),
      (this.vy = 0),
      (this.facing = 1),
      (this.onGround = !1),
      (this.onPlatform = !1),
      (this.hitU = !1),
      (this.bumpX = -1),
      (this.bumpY = -1),
      (this.hp = 40),
      (this.maxHp = 40),
      (this.coins = 0),
      (this.artifacts = []),
      (this.subs = ["fire"]),
      (this.sub = 0),
      (this.coyote = 0),
      (this.buf = 0),
      (this.atkBuf = 0),
      (this.cutOK = !1),
      (this.dashT = 0),
      (this.dashCd = 0),
      (this.dashDir = 1),
      (this.airDash = !0),
      (this.airJump = !0),
      (this.lockT = 0),
      (this.inv = 0),
      (this.wallDir = 0),
      (this.wallCoy = 0),
      (this.wallCoyDir = 0),
      (this.dropT = 0),
      (this.atk = null),
      (this.atkCd = 0),
      (this.combo = 0),
      (this.comboT = 0),
      (this.fireCd = 0),
      (this.runPhase = 0),
      (this.landT = 0),
      (this.dead = !1),
      (this.safeX = 0),
      (this.safeY = 0),
      (this.safeT = 0),
      (this.ghostT = 0),
      (this.flashT = 0));
  }
  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }
  get feet() {
    return this.y + this.h;
  }
  place(e, s) {
    ((this.x = e - this.w / 2),
      (this.y = s - this.h),
      (this.vx = this.vy = 0),
      (this.safeX = this.x),
      (this.safeY = this.y));
  }
  anim() {
    return this.dead
      ? "dead"
      : this.dashT > 0
        ? "dash"
        : this.wallDir
          ? "wall"
          : this.onGround
            ? Math.abs(this.vx) > 30
              ? "run"
              : "idle"
            : this.vy < 0
              ? "jump"
              : "fall";
  }
  wallAt(e) {
    const s = e > 0 ? this.x + this.w + 2 : this.x - 2,
      i = Math.floor(s / b);
    return (
      K(W(i, Math.floor((this.y + 8) / b))) &&
      K(W(i, Math.floor((this.y + this.h - 10) / b)))
    );
  }
  update(e, s) {
    const i = (p) => {
      this[p] > 0 && (this[p] -= s);
    };
    if (
      ([
        "coyote",
        "buf",
        "atkBuf",
        "dashCd",
        "lockT",
        "inv",
        "wallCoy",
        "dropT",
        "atkCd",
        "comboT",
        "fireCd",
        "landT",
        "flashT",
      ].forEach(i),
      this.dead)
    ) {
      ((this.vx = Kt(this.vx, 0, 600 * s)),
        (this.vy = Math.min(this.vy + It * s, Ht)),
        $t(this, this.vx * s, this.vy * s));
      return;
    }
    if (e.frozen) return;
    const o = !!e.cut,
      a = (p) => !o && A.held(p),
      r = (p) => !o && A.pressed(p);
    o && ((this.atk = null), (this.dashT = 0), (this.buf = 0));
    const l = (a("right") ? 1 : 0) - (a("left") ? 1 : 0);
    if (
      (r("dash") &&
        !this.noDash &&
        this.dashCd <= 0 &&
        this.dashT <= 0 &&
        (this.onGround || this.airDash) &&
        ((this.dashT = 0.17),
        (this.dashCd = 0.45 * (this.dashCdMul || 1)),
        (this.dashDir = this.wallDir ? -this.wallDir : l || this.facing),
        (this.facing = this.dashDir),
        this.onGround || (this.airDash = !1),
        (this.cutOK = !1),
        M.dash(),
        e.burst(this.cx, this.cy, 8, {
          color: "#dff",
          speed: 120,
          life: 0.3,
          size: 2,
        })),
      this.dashT > 0)
    )
      ((this.dashT -= s),
        (this.vx = this.dashDir * Me),
        (this.vy = 0),
        (this.ghostT -= s),
        this.ghostT <= 0 && ((this.ghostT = 0.028), e.addGhost()),
        this.dashT <= 0 && (this.vx = this.dashDir * Vt));
    else {
      if (this.lockT <= 0) {
        const p =
          l !== 0 ? (this.onGround ? 3400 : 2600) : this.onGround ? 3800 : 1500;
        ((this.vx = Kt(this.vx, l * Vt, p * s)),
          l !== 0 && !this.atk && (this.facing = l));
      }
      this.vy = Math.min(this.vy + It * s, Ht);
    }
    ((this.wallDir = 0),
      !this.onGround &&
        this.dashT <= 0 &&
        l !== 0 &&
        this.vy > 0 &&
        this.wallAt(l) &&
        ((this.wallDir = l),
        (this.vy = Math.min(this.vy, 120)),
        (this.airDash = !0),
        (this.wallCoy = 0.1),
        (this.wallCoyDir = l),
        this.atk || (this.facing = -l),
        Math.random() < s * 20 &&
          e.burst(this.cx + l * 11, this.y + 10, 1, {
            color: "#9cb",
            speed: 30,
            life: 0.4,
            size: 2,
            grav: 300,
          })),
      // S：站在薄平台上直接穿下去（不需要再按跳）
      r("down") &&
        this.onGround &&
        this.onPlatform &&
        this.dropT <= 0 &&
        ((this.dropT = 0.22), (this.buf = 0), (this.coyote = 0)),
      r("jump") && (this.buf = 0.13),
      this.buf > 0 &&
        this.dashT <= 0 &&
        (this.onGround && this.onPlatform && a("down")
          ? ((this.dropT = 0.2), (this.buf = 0), (this.coyote = 0))
          : this.coyote > 0
            ? ((this.vy = -800),
              (this.coyote = 0),
              (this.buf = 0),
              (this.cutOK = !0),
              M.jump(),
              e.burst(this.cx, this.feet, 5, {
                color: "#bfe",
                speed: 70,
                life: 0.35,
                size: 2.5,
                up: 0.3,
              }))
            : this.wallCoy > 0
              ? ((this.vy = -800 * 0.96),
              (this.vx = -this.wallCoyDir * 330),
              (this.facing = -this.wallCoyDir),
              (this.lockT = 0.15),
              (this.wallCoy = 0),
              (this.buf = 0),
              (this.cutOK = !0),
              M.jump(),
              e.burst(this.cx + this.wallCoyDir * 11, this.cy, 6, {
                color: "#bfe",
                speed: 90,
                life: 0.35,
                size: 2.5,
              }))
            : this.airJump
              ? ((this.airJump = !1),
                (this.vy = -660),
                (this.buf = 0),
                (this.cutOK = !0),
                (this.atk = null),
                M.jump(),
                e.ring(this.cx, this.cy + 6, 46, "#b8ffe0"),
                e.burst(this.cx, this.cy + 12, 10, {
                  color: "#dffff0",
                  speed: 110,
                  life: 0.4,
                  size: 2.6,
                  kind: "glow",
                }))
              : null),
      this.cutOK &&
        !a("jump") &&
        this.vy < -230 &&
        ((this.vy = -230), (this.cutOK = !1)),
      this.vy >= 0 && (this.cutOK = !1));
    const n = this.onGround,
      f = this.vy;
    if (
      ($t(this, this.vx * s, this.vy * s, this.dropT > 0),
      this.onGround &&
        ((this.coyote = 0.09),
        (this.airDash = !0),
        (this.airJump = !0),
        !n &&
          f > 200 &&
          ((this.landT = 0.12),
          M.land(),
          e.burst(this.cx, this.feet, f > 520 ? 12 : 7, {
            color: "#cfeee2",
            speed: f > 520 ? 130 : 80,
            life: 0.4,
            size: 2.6,
            up: 0.25,
          }),
          f > 520 && e.shake(2.4)),
        (this.runPhase += Math.abs(this.vx) * s * 0.058)),
      this.hitU &&
        this.bumpX >= 0 &&
        W(this.bumpX, this.bumpY) === ht &&
        e.hitQ(this.bumpX, this.bumpY),
      this.onGround && !this.onPlatform && this.inv <= 0)
    ) {
      if (((this.safeT += s), this.safeT > 0.25)) {
        const p = Math.floor((this.feet + 2) / b);
        W(Math.floor((this.x - 6) / b), p) === ot &&
          W(Math.floor((this.x + this.w + 6) / b), p) === ot &&
          ((this.safeX = this.x), (this.safeY = this.y));
      }
    } else this.safeT = 0;
    const m = Math.floor((this.x + 5) / b),
      d = Math.floor((this.x + this.w - 5) / b),
      x = Math.floor((this.y + 14) / b),
      g = Math.floor((this.feet - 1) / b);
    let u = this.y > N * b;
    for (let p = x; p <= g && !u; p++)
      for (let y = m; y <= d; y++)
        if (W(y, p) === ut && this.feet > p * b + 10) {
          u = !0;
          break;
        }
    if (u) {
      e.hazard();
      return;
    }
    if (!o) {
      if (
        (r("attack") && (this.atkBuf = 0.12),
        this.atkBuf > 0 && this.atkCd <= 0)
      ) {
        this.atkBuf = 0;
        const p = a("up")
          ? "up"
          : a("down") && !this.onGround
            ? "down"
            : "side";
        ((this.combo = this.comboT > 0 ? (this.combo % 3) + 1 : 1),
          (this.comboT = 0.75),
          (this.atk = {
            t: 0,
            dir: p,
            combo: this.combo,
            facing: this.facing,
            hit: new Set(),
            connected: !1,
          }),
          (this.atkCd = this.combo === 3 ? 0.42 : 0.27),
          e.addSlash(this.atk),
          M.swing());
      }
      if (
        (this.atk && ((this.atk.t += s), this.atk.t > 0.2 && (this.atk = null)),
        r("switch") && this.subs.length > 1)
      ) {
        this.sub = (this.sub + 1) % this.subs.length;
        const p = vt[this.subs[this.sub]];
        ((e.toast = { text: `副武器：${p.name}`, t: 1.6 }), M.block());
      }
      if (r("fire") && this.fireCd <= 0) {
        const p = this.subs[this.sub];
        e.useSub(p, this.cx + this.facing * 12, this.cy - 4, this.facing) &&
          (this.fireCd = vt[p].cd);
      }
    }
  }
  attackBox() {
    const e = this.atk,
      s = e.combo === 3;
    if (e.dir === "up")
      return { x: this.cx - 36, y: this.y - 66, w: 72, h: 78 };
    if (e.dir === "down")
      return { x: this.cx - 36, y: this.feet - 14, w: 72, h: 72 };
    const i = s ? 86 : 68;
    return {
      x: e.facing > 0 ? this.cx + 4 : this.cx - 4 - i,
      y: this.cy - 36,
      w: i,
      h: 66,
    };
  }
  hurt(e, s, i) {
    if (!(this.inv > 0 || this.dashT > 0 || this.dead || e.frozen || e.cut)) {
      if (
        ((this.hp -= s),
        (this.flashT = 0.12),
        (e.hitstop = 0.12),
        e.shake(9),
        (e.hurtFlash = 0.35),
        M.hurt(),
        e.burst(this.cx, this.cy, 14, {
          color: "#fff",
          speed: 220,
          life: 0.45,
          size: 3,
        }),
        this.hp <= 0)
      ) {
        e.die();
        return;
      }
      ((this.inv = 1.3),
        (this.vx = (this.cx < i ? -1 : 1) * 260),
        (this.vy = -360),
        (this.lockT = 0.25),
        (this.atk = null),
        (this.dashT = 0),
        (this.cutOK = !1));
    }
  }
}
const Xt = {
  idle: {
    lean: 0.12,
    crouch: 0,
    f1: -0.5,
    f2: 1.7,
    b1: -0.2,
    b2: 1.9,
    wing: 0,
  },
  prep: {
    lean: 0.55,
    crouch: 18,
    f1: -2.7,
    f2: -2.3,
    b1: -2.4,
    b2: -2,
    wing: 0.35,
  },
  dash: {
    lean: 0.95,
    crouch: 10,
    f1: -0.15,
    f2: 0.05,
    b1: 0.25,
    b2: 0.35,
    wing: 1,
  },
  raise: {
    lean: -0.2,
    crouch: 0,
    f1: -1.9,
    f2: -1.6,
    b1: -1.6,
    b2: -1.3,
    wing: 1,
  },
  slam: {
    lean: 0.6,
    crouch: 20,
    f1: 0.9,
    f2: 1.35,
    b1: 0.7,
    b2: 1.2,
    wing: 0.2,
  },
  wind: {
    lean: -0.25,
    crouch: 4,
    f1: -2.6,
    f2: -2.9,
    b1: -0.2,
    b2: 1.9,
    wing: 0.5,
  },
  thrown: {
    lean: 0.5,
    crouch: 8,
    f1: 0.2,
    f2: 0.5,
    b1: -0.2,
    b2: 1.9,
    wing: 0.4,
  },
  stab: { lean: 0.7, crouch: 24, f1: 1, f2: 1.5, b1: 0.8, b2: 1.4, wing: 0.7 },
  kneel: { lean: 0.75, crouch: 32, f1: 0.9, f2: 1.9, b1: 0.8, b2: 2, wing: 0 },
  roar: {
    lean: -0.4,
    crouch: -6,
    f1: -2.2,
    f2: -0.9,
    b1: -1.2,
    b2: -2.5,
    wing: 1,
  },
};
class Ce {
  constructor() {
    ((this.maxHp = 560),
      (this.hp = 560),
      (this.phase = 1),
      (this.floor = B.floor * b),
      (this.ax0 = B.x0 * b + 76),
      (this.ax1 = (B.x1 + 1) * b - 76),
      (this.homeX = (B.x0 + 11) * b),
      (this.x = this.homeX),
      (this.y = this.floor),
      (this.facing = 1),
      (this.state = "sleep"),
      (this.st = 0),
      (this.flash = 0),
      (this.pose = { ...Xt.kneel }),
      (this.target = "kneel"),
      (this.hazards = []),
      (this.ghosts = []),
      (this.active = !1),
      (this.defeated = !1),
      (this.gone = !1),
      (this.dissolve = 0),
      (this.introSeen = !1),
      (this.last = ""),
      (this.n = 0),
      (this.ghostT = 0),
      (this.tele = null),
      (this.hasBlade = !0),
      (this.prepDur = 0.6),
      (this.recDur = 0.5),
      (this.sx = 0),
      (this.sy = 0),
      (this.tx = 0),
      (this.legT = 0),
      (this.count = 0));
  }
  reset() {
    ((this.hp = this.maxHp),
      (this.phase = 1),
      (this.x = this.homeX),
      (this.y = this.floor),
      (this.facing = 1),
      (this.state = "sleep"),
      (this.target = "kneel"),
      (this.hazards = []),
      (this.ghosts = []),
      (this.active = !1),
      (this.tele = null),
      (this.hasBlade = !0),
      (this.count = 0),
      (this.n = 0));
  }
  clear() {
    ((this.hazards = []),
      (this.tele = null),
      (this.hasBlade = !0),
      (this.y = this.floor),
      (this.x = G(this.x, this.ax0, this.ax1)),
      (this.state = "cut"),
      (this.target = "kneel"),
      (this.n = 0));
  }
  box() {
    const e = 128 - this.pose.crouch;
    return { x: this.x - 42, y: this.y - e, w: 84, h: e };
  }
  set(e) {
    ((this.state = e), (this.st = 0));
  }
  face(e) {
    this.facing = e.player.cx >= this.x ? 1 : -1;
  }
  ghost() {
    this.ghosts.push({
      x: this.x,
      y: this.y,
      facing: this.facing,
      pose: { ...this.pose },
      life: 0.28,
    });
  }
  hit(e, s, i, o = !1) {
    if (!this.active || e.cut || this.gone) return !1;
    ((this.hp -= s), (this.flash = 0.09));
    const a = this.box(),
      r = this.x + (Math.random() - 0.5) * 50,
      l = a.y + 20 + Math.random() * 50;
    return (
      e.num(r, l - 20, s, s >= 18 ? "big" : o ? "dot" : "hit"),
      o ||
        (e.burst(r, l, 8, { color: "#fff", speed: 280, life: 0.3, size: 3 }),
        e.burst(r, l, 5, {
          color: this.phase === 2 ? "#ff9ac0" : "#7fd6a0",
          speed: 200,
          life: 0.7,
          size: 5,
          grav: 600,
          kind: "leaf",
        }),
        e.ring(r, l, 50),
        M.hit()),
      this.phase === 1 && this.hp <= this.maxHp / 2
        ? ((this.hp = this.maxHp / 2), e.startPhase2())
        : this.hp <= 0 && ((this.hp = 0), e.startDefeat()),
      !0
    );
  }
  pick(e) {
    const s = this.phase === 2,
      i = s
        ? ["flurry", "leap", "throw", "erupt", "dash"]
        : ["dash", "leap", "throw"];
    let o = this.count === 0 ? "dash" : i[Math.floor(Math.random() * i.length)];
    (o === this.last && (o = i[(i.indexOf(o) + 1) % i.length]),
      (this.last = o),
      this.count++,
      this.face(e),
      o === "dash"
        ? ((this.n = 0), this.beginDash(e, s ? 0.42 : 0.62))
        : o === "flurry"
          ? ((this.n = 2), this.beginDash(e, 0.38))
          : o === "leap"
            ? this.set("leapPrep")
            : o === "throw"
              ? this.set("throwPrep")
              : this.set("eruptPrep"));
  }
  beginDash(e, s) {
    (this.face(e),
      Math.abs((this.facing > 0 ? this.ax1 : this.ax0) - this.x) < 280 &&
        (this.facing = -this.facing),
      (this.prepDur = s),
      this.set("dashPrep"),
      M.grow());
  }
  update(e, s) {
    this.flash > 0 && (this.flash -= s);
    const i = Xt[this.target],
      o = 1 - Math.exp(-(this.phase === 2 ? 20 : 15) * s);
    for (const d of Object.keys(i)) this.pose[d] = D(this.pose[d], i[d], o);
    for (const d of this.ghosts) d.life -= s;
    if (
      ((this.ghosts = this.ghosts.filter((d) => d.life > 0)),
      this.dissolve > 0 &&
        !this.gone &&
        ((this.dissolve += s),
        Math.random() < s * 90 &&
          e.part({
            kind: Math.random() < 0.5 ? "glow" : "leaf",
            x: this.x + (Math.random() - 0.5) * 120,
            y: this.y - Math.random() * 150,
            vx: (Math.random() - 0.5) * 60,
            vy: -60 - Math.random() * 120,
            life: 1.6,
            max: 1.6,
            size: 3 + Math.random() * 3,
            color: Math.random() < 0.5 ? "#ffb3d0" : "#c8ffe4",
            vr: 4,
          })),
      this.gone || (e.cut || this.updateHazards(e, s), !this.active || e.cut))
    )
      return;
    const a = e.player,
      r = this.phase === 2;
    this.st += s;
    const l = this.st,
      n = this.floor,
      f = () => {
        ((this.ghostT -= s),
          this.ghostT <= 0 && ((this.ghostT = 0.02), this.ghost()));
      };
    let m = !0;
    switch (this.state) {
      case "idle": {
        ((this.target = "idle"), this.face(e));
        const d = a.cx - this.x,
          x = r ? 150 : 95;
        (Math.abs(d) > 240
          ? ((this.x += Math.sign(d) * x * s), (this.legT += s))
          : Math.abs(d) < 110 &&
            ((this.x -= Math.sign(d) * x * s), (this.legT += s)),
          (this.x = G(this.x, this.ax0, this.ax1)),
          l > (r ? 0.5 : 0.95) && this.pick(e));
        break;
      }
      case "dashPrep": {
        this.target = "prep";
        const d = l / this.prepDur,
          x = this.facing > 0 ? this.ax1 : this.ax0;
        ((this.tele = {
          kind: "line",
          x0: this.x,
          y0: n - 58,
          x1: x,
          y1: n - 58,
          a: d,
        }),
          d >= 1 &&
            ((this.tele = null),
            (this.tx = x),
            this.set("dashGo"),
            (e.hitstop = Math.max(e.hitstop, 0.05)),
            e.shake(6),
            M.dash(),
            M.swing(),
            e.part({
              kind: "bslash",
              x: this.x,
              y: n - 60,
              life: 0.32,
              max: 0.32,
              data: {
                flip: this.facing,
                rot: 0,
                scale: 3.2,
                follow: !0,
                pink: r,
              },
            })));
        break;
      }
      case "dashGo": {
        ((this.target = "dash"),
          (m = !1),
          (this.x += this.facing * 1550 * s),
          (this.legT += s * 3),
          f(),
          Math.random() < s * 80 &&
            e.burst(this.x - this.facing * 30, n - 6, 1, {
              color: "#bfe",
              speed: 120,
              life: 0.5,
              size: 3,
              up: 0.3,
            }));
        const d = {
          x: this.facing > 0 ? this.x - 30 : this.x - 130,
          y: n - 86,
          w: 160,
          h: 86,
        };
        (!a.dead && X(a, d) && a.hurt(e, 2, this.x - this.facing * 60),
          (this.facing > 0 ? this.x >= this.tx : this.x <= this.tx) &&
            ((this.x = this.tx),
            e.burst(this.x, n, 12, {
              color: "#bfe",
              speed: 200,
              life: 0.5,
              size: 3,
              up: 0.3,
            }),
            this.n > 0
              ? (this.n--,
                this.n === 1
                  ? (this.face(e),
                    (this.sy = this.y),
                    this.set("diveUp"),
                    M.jump())
                  : this.beginDash(e, 0.34))
              : ((this.recDur = r ? 0.45 : 0.65), this.set("recover"))));
        break;
      }
      case "recover":
        ((this.target = l < 0.12 ? "dash" : "idle"),
          l > this.recDur && this.set("idle"));
        break;
      case "leapPrep":
        ((this.target = "prep"),
          this.face(e),
          l > 0.3 &&
            ((this.sx = this.x),
            (this.tx = G(a.cx, this.ax0, this.ax1)),
            this.set("leapUp"),
            M.jump(),
            e.burst(this.x, n, 10, {
              color: "#bfe",
              speed: 220,
              life: 0.5,
              size: 3,
              up: 0.3,
            })));
        break;
      case "leapUp": {
        this.target = "raise";
        const d = Math.min(1, l / 0.42);
        ((this.x = D(this.sx, this.tx, d)),
          (this.y = n - 270 * Math.sin((d * Math.PI) / 2)),
          f(),
          d >= 1 && this.set("hover"));
        break;
      }
      case "hover": {
        this.target = "raise";
        const d = r ? 0.24 : 0.38;
        ((this.tele = { kind: "beam", x: this.x, a: l / d }),
          l > d && ((this.tele = null), this.set("slam"), M.swing()));
        break;
      }
      case "slam":
        if (((this.target = "slam"), (this.y += 2800 * s), f(), this.y >= n)) {
          ((this.y = n),
            e.shake(14),
            (e.hitstop = Math.max(e.hitstop, 0.07)),
            M.breakWall(),
            e.ring(this.x, n - 10, 190, r ? "#ffb3d0" : "#c8ffe4"),
            e.burst(this.x, n, 18, {
              color: "#1c3a3d",
              speed: 380,
              life: 0.9,
              size: 7,
              grav: 1e3,
              kind: "debris",
              up: 0.5,
            }),
            e.burst(this.x, n, 14, {
              color: "#fff",
              speed: 320,
              life: 0.4,
              size: 3,
              up: 0.6,
            }));
          for (const d of [-1, 1])
            this.hazards.push({
              kind: "wave",
              x: this.x + d * 40,
              dir: d,
              v: r ? 620 : 520,
              t: 0,
            });
          (!a.dead &&
            Math.abs(a.cx - this.x) < 90 &&
            a.feet > n - 40 &&
            a.hurt(e, 2, this.x),
            (this.recDur = r ? 0.8 : 1.1),
            this.set("recover2"));
        }
        break;
      case "recover2":
        ((this.target = l < this.recDur - 0.25 ? "slam" : "idle"),
          l > this.recDur && this.set("idle"));
        break;
      case "throwPrep":
        ((this.target = "wind"),
          (this.tele = { kind: "glint", a: l / 0.5 }),
          l > 0.5 &&
            ((this.tele = null),
            (this.hasBlade = !1),
            M.swing(),
            M.dash(),
            this.hazards.push({
              kind: "scythe",
              x: this.x + this.facing * 40,
              y: n - 50,
              vx: this.facing * 840,
              dir: this.facing,
              back: !1,
              rot: 0,
              delay: 0,
            }),
            r &&
              this.hazards.push({
                kind: "scythe",
                x: this.x + this.facing * 40,
                y: n - 150,
                vx: this.facing * 840,
                dir: this.facing,
                back: !1,
                rot: 0,
                delay: 0.42,
              }),
            this.set("throwWait")));
        break;
      case "throwWait":
        ((this.target = "thrown"),
          (!this.hazards.some((d) => d.kind === "scythe") || l > 3.2) &&
            ((this.hazards = this.hazards.filter((d) => d.kind !== "scythe")),
            (this.hasBlade = !0),
            this.set("idle")));
        break;
      case "eruptPrep":
        if (
          ((this.target = "raise"),
          (this.tele = { kind: "glint", a: l / 0.45 }),
          l > 0.45)
        ) {
          ((this.tele = null),
            this.set("erupt"),
            e.shake(9),
            M.crack(),
            e.ring(this.x, n - 10, 120, "#ffb3d0"));
          for (let d = 1; d <= 8; d++)
            for (const x of [-1, 1]) {
              const g = this.x + x * (d * 104 - 20);
              g > B.x0 * b + 20 &&
                g < (B.x1 + 1) * b - 20 &&
                this.hazards.push({
                  kind: "thorn",
                  x: g,
                  delay: (d - 1) * 0.14,
                  t: 0,
                  fired: !1,
                });
            }
        }
        break;
      case "erupt":
        ((this.target = "stab"), l > 1.9 && this.set("idle"));
        break;
      case "diveUp": {
        this.target = "raise";
        const d = Math.min(1, l / 0.2);
        ((this.y = n - 280 * Math.sin((d * Math.PI) / 2)),
          f(),
          d >= 1 &&
            ((this.tx = G(a.cx, this.ax0, this.ax1)),
            (this.facing = this.tx >= this.x ? 1 : -1),
            (this.sx = this.x),
            (this.sy = this.y),
            this.set("diveAim")));
        break;
      }
      case "diveAim":
        if (
          ((this.target = "prep"),
          (this.tele = {
            kind: "line",
            x0: this.x,
            y0: this.y - 60,
            x1: this.tx,
            y1: n - 20,
            a: l / 0.3,
          }),
          l > 0.3)
        ) {
          ((this.tele = null),
            this.set("dive"),
            (e.hitstop = Math.max(e.hitstop, 0.04)),
            M.dash(),
            M.swing());
          const d = Math.atan2(n - this.sy, Math.abs(this.tx - this.sx));
          e.part({
            kind: "bslash",
            x: this.x,
            y: this.y - 60,
            life: 0.3,
            max: 0.3,
            data: { flip: this.facing, rot: d, scale: 3, follow: !0, pink: !0 },
          });
        }
        break;
      case "dive": {
        ((this.target = "dash"), (m = !1));
        const d = Math.min(1, l / 0.16);
        ((this.x = D(this.sx, this.tx, d)), (this.y = D(this.sy, n, d)), f());
        const x = this.box();
        (!a.dead &&
          X(a, { x: x.x - 30, y: x.y, w: x.w + 60, h: x.h }) &&
          a.hurt(e, 2, this.x),
          d >= 1 &&
            ((this.y = n),
            e.shake(10),
            e.ring(this.x, n - 10, 130, "#ffb3d0"),
            e.burst(this.x, n, 12, {
              color: "#1c3a3d",
              speed: 320,
              life: 0.8,
              size: 6,
              grav: 1e3,
              kind: "debris",
              up: 0.5,
            }),
            M.crack(),
            this.n > 0
              ? (this.n--, this.beginDash(e, 0.36))
              : ((this.recDur = 0.5), this.set("recover"))));
        break;
      }
    }
    (m && !a.dead && X(a, this.box()) && a.hurt(e, 1, this.x),
      r &&
        Math.random() < s * 14 &&
        e.part({
          kind: "leaf",
          x: B.x0 * b + Math.random() * (B.x1 - B.x0 + 1) * b,
          y: n - 440,
          vx: (Math.random() - 0.5) * 60,
          vy: 60 + Math.random() * 60,
          life: 4,
          max: 4,
          size: 5,
          color: Math.random() < 0.6 ? "#ff9ac0" : "#ffd0e0",
          vr: 3,
          rot: Math.random() * 6,
        }));
  }
  updateHazards(e, s) {
    const i = e.player,
      o = this.floor,
      a = B.x0 * b,
      r = (B.x1 + 1) * b;
    for (const l of this.hazards) {
      let n = null;
      if (l.kind === "wave")
        ((l.t += s),
          (l.x += l.dir * l.v * s),
          (l.x < a + 10 || l.x > r - 10) && (l.dead = !0),
          (n = { x: l.x - 18, y: o - 52, w: 36, h: 52 }),
          Math.random() < s * 50 &&
            e.burst(l.x, o - 4, 1, {
              color: "#dff",
              speed: 90,
              life: 0.4,
              size: 2.5,
              up: 0.2,
            }));
      else if (l.kind === "scythe") {
        if (l.delay > 0) {
          ((l.delay -= s), (l.x = this.x + this.facing * 40));
          continue;
        }
        ((l.vx -= l.dir * 640 * s),
          (l.x += l.vx * s),
          (l.rot += l.dir * 24 * s),
          Math.sign(l.vx) !== l.dir && (l.back = !0),
          (l.x < a + 30 || l.x > r - 30) &&
            ((l.x = G(l.x, a + 30, r - 30)),
            l.back || (l.vx = -l.dir * 200),
            (l.back = !0)),
          l.back && Math.abs(l.x - this.x) < 50 && (l.dead = !0),
          (n = { x: l.x - 28, y: l.y - 28, w: 56, h: 56 }));
      } else if (l.kind === "thorn") {
        l.t += s;
        const f = l.t - l.delay;
        (f >= 0.55 &&
          !l.fired &&
          ((l.fired = !0),
          M.pop(),
          e.shake(3),
          e.burst(l.x, o, 6, {
            color: "#ffb3d0",
            speed: 260,
            life: 0.5,
            size: 4,
            kind: "leaf",
            up: 0.2,
          })),
          f >= 0.55 &&
            f < 0.9 &&
            (n = { x: l.x - 20, y: o - 160, w: 40, h: 160 }),
          f > 1.3 && (l.dead = !0));
      }
      n && !i.dead && X(i, n) && i.hurt(e, 2, l.x);
    }
    this.hazards = this.hazards.filter((l) => !l.dead);
  }
}
const J = "#070b10";
function q(t, e, s, i, o, a = 0) {
  (t.beginPath(), t.ellipse(e, s, Math.max(0.1, i), Math.max(0.1, o), a, 0, P));
}
function z(t, e, s = 2) {
  ((t.fillStyle = e),
    t.fill(),
    s && ((t.lineWidth = s), (t.strokeStyle = J), t.stroke()));
}
function wt(t, e, s, i, o, a, r) {
  ((t.lineCap = "round"),
    (t.strokeStyle = J),
    (t.lineWidth = a + 3.4),
    t.beginPath(),
    t.moveTo(e, s),
    t.lineTo(i, o),
    t.stroke(),
    (t.strokeStyle = r),
    (t.lineWidth = a),
    t.stroke());
}
function R(t, e, s, i, o, a) {
  const r = t.createRadialGradient(e, s, 0, e, s, i);
  (r.addColorStop(0, `rgba(${o},${a})`), r.addColorStop(1, `rgba(${o},0)`));
  const l = t.globalCompositeOperation;
  ((t.globalCompositeOperation = "lighter"),
    (t.fillStyle = r),
    t.fillRect(e - i, s - i, i * 2, i * 2),
    (t.globalCompositeOperation = l));
}
/* ==== HK-HERO ==== */
/* 苔灯守夜人：墨绿兜帽 + 斗篷 + 腰间苔灯 + 石首木槌（原创角色，替换原马里奥绘制） */
function hkDrawWarden(t, e) {
  const white = !!e.white;
  const C = (c) => (white ? "#ffffff" : c);
  const CL = C("#7a4632"), CLD = C("#542d1e"), CLL = C("#9c5c3e");
  const TRIM = C("#e8c884"), INNER = C("#0b0806"), EYE = C("#d8fff0");
  const BOOT = C("#3a2418"), WOOD = C("#8a6038"), STONE = C("#6c7a8e");
  const MOSS = C("#57ab7d"), LAMP = C("#ffe1a8"), GOLD = C("#d8b06a");
  const LEATHER = C("#6b4a2a");

  let sxx = 1, syy = 1;
  if (e.land > 0) {
    const O = e.land / 0.12;
    ((sxx = 1 + 0.2 * O), (syy = 1 - 0.2 * O));
  } else if (e.anim === "jump") ((sxx = 0.95), (syy = 1.06));
  else if (e.anim === "dash") ((sxx = 1.12), (syy = 0.9));

  t.save();
  t.translate(e.x, e.y);
  t.scale(e.facing * sxx * 0.94, syy * 0.94);
  t.lineJoin = "round";
  t.lineCap = "round";

  const u = e.phase, p = e.anim;
  let y = 0, k = 0;
  let v = [5, 0], w = [-5, 0], c = [9, -17], h = [-9, -17];
  p === "idle"
    ? (y = Math.sin(e.t * 2.6) * 0.8)
    : p === "run"
      ? ((y = -Math.abs(Math.sin(u)) * 2),
        (k = 0.1),
        (v = [Math.sin(u) * 9, -Math.max(0, Math.cos(u)) * 6]),
        (w = [Math.sin(u + Math.PI) * 9, -Math.max(0, Math.cos(u + Math.PI)) * 6]),
        (c = [5 - Math.sin(u) * 9, -19 - Math.abs(Math.sin(u)) * 2]),
        (h = [-6 + Math.sin(u) * 9, -19 - Math.abs(Math.sin(u)) * 2]))
      : p === "jump"
        ? ((k = -0.06), (v = [6, -8]), (w = [-6, -2]), (c = [10, -37]), (h = [-11, -18]))
        : p === "fall"
          ? ((k = 0.05), (v = [8, -3]), (w = [-8, -5]), (c = [12, -31]), (h = [-12, -29]))
          : p === "dash"
            ? ((k = 0.42), (v = [-11, -4]), (w = [-4, -1]), (c = [12, -24]), (h = [-13, -22]))
            : p === "wall"
              ? ((k = -0.12), (v = [-7, -9]), (w = [-8, -1]), (c = [-10, -34]), (h = [-10, -22]))
              : p === "dead" && ((k = -1.3), (v = [8, -3]), (w = [-8, -5]), (c = [12, -31]), (h = [-12, -29]));

  (t.translate(0, -16), t.rotate(k), t.translate(0, 16));

  const T = [5, -27 + y], S = [-6, -27 + y];
  let H = 0;
  if (e.atk) {
    const O = Zt(G(e.atk.t / 0.11, 0, 1));
    let Q = -2.3, dt = 0.95;
    e.atk.dir === "up"
      ? ((Q = 0.3), (dt = -2.5))
      : e.atk.dir === "down"
        ? ((Q = -0.9), (dt = 2.3))
        : e.atk.combo === 2 && ((Q = 1.2), (dt = -1.4));
    const St = D(Q, dt, O);
    ((c = [T[0] + Math.cos(St) * 11, T[1] + Math.sin(St) * 11]), (H = St));
  }

  // 石首木槌（槌柄木色、槌头石色带苔痕）
  const maul = (x, y2, rot) => {
    t.save();
    t.translate(x, y2);
    t.rotate(rot);
    t.beginPath();
    t.roundRect(-2.4, -2.2, 21, 4.4, 2);
    z(t, WOOD, 1.6);
    t.beginPath();
    t.roundRect(13.8, -7.4, 10, 14.8, 2.6);
    z(t, STONE, 1.8);
    t.beginPath();
    t.roundRect(14.6, -7, 8.4, 3.4, 1.6);
    t.fillStyle = MOSS;
    t.fill();
    t.beginPath();
    t.moveTo(13.4, -5.4);
    t.lineTo(13.4, 5.4);
    t.strokeStyle = LEATHER;
    t.lineWidth = 1.8;
    t.stroke();
    t.restore();
  };

  // 斗篷尾（随移动飘）
  const flap = Math.sin(e.t * 5 + u) * 1.6 + (p === "dash" ? 4 : 0);
  t.beginPath();
  t.moveTo(-7, -28 + y);
  t.quadraticCurveTo(-15.5 - flap, -22 + y, -12.5 - flap * 0.6, -9 + y);
  t.quadraticCurveTo(-9.5, -18 + y, -3.5, -24 + y);
  t.closePath();
  z(t, CLL, 1.6);

  // 后手 / 后腿
  wt(t, -4, -28 + y, h[0], h[1], 5.6, CLD);
  q(t, h[0], h[1], 3.4, 3.4);
  z(t, C("#22423c"), 1.2);
  if (!e.atk) maul(h[0] + 1, h[1] - 3, -2.42 + Math.sin(e.t * 2.4) * 0.04);
  wt(t, -3.2, -12 + y, w[0], w[1], 5.6, CLD);
  q(t, w[0] + 1.6, w[1] - 1, 4.6, 2.8, -0.12);
  z(t, BOOT, 1.4);

  // 斗篷身体（肩宽下摆更宽）
  t.beginPath();
  t.moveTo(-8.2, -30 + y);
  t.quadraticCurveTo(-12.4, -20 + y, -11, -8.5 + y);
  t.quadraticCurveTo(0, -5.4 + y, 11, -8.5 + y);
  t.quadraticCurveTo(12.4, -20 + y, 8.2, -30 + y);
  t.closePath();
  z(t, CL, 1.9);
  // 下摆苔边 + 前襟
  t.beginPath();
  t.moveTo(-10.8, -9.8 + y);
  t.quadraticCurveTo(0, -6.6 + y, 10.8, -9.8 + y);
  t.strokeStyle = TRIM;
  t.lineWidth = 1.5;
  t.stroke();
  t.beginPath();
  t.moveTo(2.6, -29 + y);
  t.quadraticCurveTo(4.8, -19 + y, 2.4, -9.4 + y);
  t.strokeStyle = C("rgba(157,240,194,0.32)");
  t.lineWidth = 1.3;
  t.stroke();

  // 腰带 + 苔灯
  t.beginPath();
  t.moveTo(-9.8, -17.5 + y);
  t.quadraticCurveTo(0, -15.6 + y, 10, -17.5 + y);
  t.strokeStyle = LEATHER;
  t.lineWidth = 3.2;
  t.stroke();
  const swing = Math.sin(e.t * 2.2 + (p === "run" ? u : 0)) * 1.6;
  const lx = -10.4 + swing, ly = -10.4 + y;
  t.beginPath();
  t.moveTo(-8.6, -18 + y);
  t.lineTo(lx, ly - 4);
  t.strokeStyle = GOLD;
  t.lineWidth = 1;
  t.stroke();
  if (!white) {
    const gl = t.createRadialGradient(lx, ly, 0, lx, ly, 8);
    gl.addColorStop(0, "rgba(255,206,140,0.5)");
    gl.addColorStop(1, "rgba(255,170,80,0)");
    t.fillStyle = gl;
    t.beginPath();
    t.arc(lx, ly, 8, 0, P);
    t.fill();
  }
  t.beginPath();
  t.roundRect(lx - 2.6, ly - 3.4, 5.2, 6.6, 2.2);
  z(t, C("#2a2118"), 1.1);
  q(t, lx, ly - 0.4, 1.5, 2.1);
  t.fillStyle = LAMP;
  t.fill();
  t.beginPath();
  t.moveTo(lx - 3.2, ly - 4.2);
  t.lineTo(lx + 3.2, ly - 4.2);
  t.strokeStyle = GOLD;
  t.lineWidth = 1.3;
  t.stroke();

  // 前腿
  wt(t, 3.2, -12 + y, v[0], v[1], 5.6, C("#1d6357"));
  q(t, v[0] + 1.6, v[1] - 1, 4.8, 2.9, -0.12);
  z(t, BOOT, 1.4);

  // 披肩（把头和身体分开）
  t.beginPath();
  t.moveTo(-9.4, -29.5 + y);
  t.quadraticCurveTo(0, -25.6 + y, 9.6, -29.6 + y);
  t.quadraticCurveTo(1, -23.4 + y, -9.4, -29.5 + y);
  t.closePath();
  z(t, CLL, 1.6);
  // 围颈
  t.beginPath();
  t.moveTo(-5.6, -30.6 + y);
  t.quadraticCurveTo(1, -28.4 + y, 6.2, -30.4 + y);
  t.strokeStyle = TRIM;
  t.lineWidth = 1.6;
  t.stroke();

  // 兜帽
  t.beginPath();
  t.moveTo(-8.6, -30.5 + y);
  t.quadraticCurveTo(-10.6, -42 + y, -2.4, -49 + y);
  t.quadraticCurveTo(6.4, -48.4 + y, 8.6, -38 + y);
  t.quadraticCurveTo(9.4, -32.6 + y, 7.2, -30.6 + y);
  t.quadraticCurveTo(0, -28 + y, -8.6, -30.5 + y);
  t.closePath();
  z(t, CL, 1.9);
  // 帽檐苔线
  t.beginPath();
  t.moveTo(-8.2, -31.8 + y);
  t.quadraticCurveTo(0, -29.2 + y, 7.8, -31.6 + y);
  t.strokeStyle = TRIM;
  t.lineWidth = 1.2;
  t.stroke();
  // 帽尖折痕
  t.beginPath();
  t.moveTo(-2.4, -47.6 + y);
  t.quadraticCurveTo(2.6, -43 + y, 3.4, -40.4 + y);
  t.strokeStyle = C("rgba(157,240,194,0.28)");
  t.lineWidth = 1.2;
  t.stroke();

  // 脸（兜帽内阴影 + 两点冷光）
  q(t, 2.6, -38.4 + y, 6.1, 6.4, -0.12);
  z(t, INNER, 1.2);
  if (p === "dead") {
    t.strokeStyle = TRIM;
    t.lineWidth = 1.5;
    t.beginPath();
    t.moveTo(3.4, -39.4 + y);
    t.lineTo(6.6, -36.4 + y);
    t.moveTo(6.6, -39.4 + y);
    t.lineTo(3.4, -36.4 + y);
    t.stroke();
  } else {
    if (!white) {
      t.shadowColor = "#b8ffe0";
      t.shadowBlur = 8;
    }
    q(t, 3.7, -39.2 + y, 1.7, 2.3, -0.15);
    t.fillStyle = EYE;
    t.fill();
    q(t, 6.9, -38.7 + y, 1.5, 2.1, -0.15);
    t.fill();
    t.shadowBlur = 0;
  }

  // 前手
  wt(t, 4, -28 + y, c[0], c[1], 5.8, CL);
  q(t, c[0], c[1], 3.6, 3.6);
  z(t, C("#22423c"), 1.2);
  if (e.atk) maul(c[0], c[1], H);

  t.restore();
}

function hkDrawHero(t, e) {
  const H = CURRENT_HERO;
  const S = H.sheets;
  const p = e.anim;
  let key = S.idle;
  let frame = 0;
  if (p === "run") {
    key = S.run;
    frame = Math.floor(e.phase * 1.1) % 8;
  } else if (p === "jump") {
    key = S.jump;
    frame = 0;
  } else if (p === "fall") {
    key = S.fall;
    frame = 1;
  } else if (p === "dash") {
    key = S.dash;
    frame = Math.floor(e.t * 24) % 4;
  } else if (p === "wall") {
    key = S.wall;
    frame = Math.floor(e.t * 5) % 2;
  } else if (p === "dead") {
    key = S.dead;
    frame = Math.floor(e.t * 9) % 6;
  } else {
    key = S.idle;
    frame = Math.floor(e.t * 4) % 4;
  }
  let rot = 0;
  if (e.atk && p !== "dead") {
    if (H.attackSheet) {
      key = H.attackSheet;
      frame = Math.min(4, Math.floor(e.atk.t * 34));
    } else {
      key = S.idle;
      frame = 1;
    }
    rot = (e.atk.combo === 2 ? -0.18 : 0.14) * e.facing;
  }
  let sx = 1, sy = 1;
  if (e.land > 0) {
    const O = e.land / 0.12;
    sx = 1 + 0.16 * O;
    sy = 1 - 0.16 * O;
  } else if (p === "jump") {
    sx = 0.94;
    sy = 1.06;
  } else if (p === "dash") {
    sx = 1.1;
    sy = 0.92;
  }
  drawFrame(t, key, frame, e.x, e.y + 1, {
    scale: H.scale,
    flip: e.facing < 0,
    sx,
    sy,
    rot,
    tint: e.white ? "#ffffff" : null,
  });
}

function Yt(t, e) {
  if (!isArtReady()) {
    hkDrawWarden(t, e);
    return;
  }
  hkDrawHero(t, e);
}

function Tt(t, e, s, i, o, a, r) {
  (t.save(), t.translate(e, s), t.scale(o, 1), t.rotate(i));
  const l = (r ? 1.3 : 1) * (0.75 + 0.35 * Zt(a));
  (t.scale(l, l),
    (t.globalAlpha = 1 - a * a),
    (t.shadowColor = r ? "#ffd27a" : "#c9f3ff"),
    (t.shadowBlur = 22));
  const n = t.createLinearGradient(20, 0, 70, 0);
  (n.addColorStop(0, "rgba(255,255,255,0)"),
    n.addColorStop(
      0.55,
      r ? "rgba(255,238,200,0.95)" : "rgba(235,250,255,0.95)",
    ),
    n.addColorStop(1, "#ffffff"),
    (t.fillStyle = n),
    t.beginPath(),
    t.moveTo(6, -44),
    t.quadraticCurveTo(108, 0, 6, 44),
    t.quadraticCurveTo(66 + a * 20, 0, 6, -44),
    t.fill(),
    t.restore());
}
function Pe(t, e, s, i, o, a) {
  if (isArtReady()) {
    const beast = CURRENT_THEME === "castle" || CURRENT_THEME === "crimson";
    drawFrame(t, beast ? "houndRun" : "opossum", Math.floor(o * (beast ? 12 : 9)) % 5, e, s, {
      scale: beast ? 0.95 : 1.25,
      flip: i > 0,
      tint: a ? "#ffffff" : null,
      grade: a ? null : "#7fcdb6",
      gradeStrength: 0.22,
    });
    return;
  }
  const r = (n) => (a ? "#fff" : n);
  (t.save(), t.translate(e, s), t.scale(i, 1), (t.lineJoin = "round"));
  for (let n = 0; n < 3; n++)
    (q(
      t,
      -10 + n * 10,
      -2.5 - Math.max(0, Math.sin(o * 9 + n * 2.1)) * 2.5,
      4,
      3,
    ),
      z(t, r("#0b1517"), 1.5));
  (q(t, 15, -9, 7.5, 7),
    z(t, r("#ece6d3")),
    q(t, 16, -10, 1.6, 2.6),
    (t.fillStyle = J),
    t.fill(),
    q(t, 20, -10, 1.4, 2.3),
    t.fill());
  const l = t.createLinearGradient(0, -28, 0, -3);
  if (
    (l.addColorStop(0, r("#4f9370")),
    l.addColorStop(1, r("#143630")),
    t.beginPath(),
    t.moveTo(-18, -4),
    t.bezierCurveTo(-20, -27, 12, -31, 14, -4),
    t.closePath(),
    z(t, l),
    !a)
  ) {
    ((t.strokeStyle = "rgba(8,30,26,0.8)"),
      (t.lineWidth = 1.6),
      t.beginPath(),
      t.moveTo(-12, -6),
      t.quadraticCurveTo(-8, -20, 0, -23),
      t.moveTo(-2, -5),
      t.quadraticCurveTo(0, -14, 8, -17),
      t.stroke(),
      (t.strokeStyle = "rgba(180,245,200,0.7)"),
      (t.lineWidth = 1.5),
      t.beginPath(),
      t.moveTo(-13, -19),
      t.quadraticCurveTo(-4, -27, 6, -22),
      t.stroke(),
      (t.fillStyle = "#dfe9d8"));
    for (const [n, f, m] of [
      [-10, -22, -0.5],
      [-1, -27, 0],
      [8, -22, 0.5],
    ])
      (t.save(),
        t.translate(n, f),
        t.rotate(m),
        t.beginPath(),
        t.moveTo(-2.6, 1),
        t.lineTo(0, -7),
        t.lineTo(2.6, 1),
        t.closePath(),
        t.fill(),
        (t.strokeStyle = J),
        (t.lineWidth = 1.2),
        t.stroke(),
        t.restore());
  }
  t.restore();
}
function We(t, e, s, i, o, a) {
  if (isArtReady()) {
    if (CURRENT_THEME === "crimson") {
      drawFrame(t, "fireskull", Math.floor(i * 10) % 6, e, s + 30, {
        scale: 0.62,
        flip: Math.cos(i * 2) < 0,
        tint: a ? "#ffffff" : null,
      });
    } else if (CURRENT_THEME === "castle") {
      drawFrame(t, "crowFly", Math.floor(i * 12) % 2, e, s + 18, {
        scale: 1,
        flip: Math.cos(i * 2) < 0,
        tint: a ? "#ffffff" : null,
        grade: a ? null : "#9fc4e0",
        gradeStrength: 0.2,
      });
    } else {
      drawFrame(t, "eagle", Math.floor(i * 9) % 4, e, s + 16, {
        scale: 1.15,
        flip: Math.cos(i * 2) < 0,
        tint: a ? "#ffffff" : null,
        grade: a ? null : "#7fcdb6",
        gradeStrength: 0.22,
      });
    }
    return;
  }
  const r = (f) => (a ? "#fff" : f);
  (t.save(),
    t.translate(e + (o > 0 ? Math.sin(i * 60) * 1.5 : 0), s),
    R(t, 0, 0, 46 + o * 30, "255,170,110", 0.28 + o * 0.35));
  const l = 1 + o * 0.22;
  (t.scale(l, l), (t.lineCap = "round"));
  for (let f = 0; f < 4; f++) {
    const m = -9 + f * 6;
    ((t.strokeStyle = r("rgba(240,214,190,0.85)")),
      (t.lineWidth = 2),
      t.beginPath(),
      t.moveTo(m, 6),
      t.quadraticCurveTo(
        m + Math.sin(i * 3 + f) * 4,
        14,
        m + Math.sin(i * 3 + f + 1) * 5,
        20 + (f % 2) * 5,
      ),
      t.stroke());
  }
  (q(t, 0, 5, 12, 5.5),
    z(t, r("#efe2cf")),
    q(t, -4, 6, 1.5, 2.3),
    (t.fillStyle = J),
    t.fill(),
    q(t, 4, 6, 1.5, 2.3),
    t.fill());
  const n = t.createLinearGradient(0, -18, 0, 5);
  if (
    (n.addColorStop(0, r("#d9714d")),
    n.addColorStop(1, r("#6a2a3c")),
    t.beginPath(),
    t.moveTo(-18, 3),
    t.bezierCurveTo(-20, -22, 20, -22, 18, 3),
    t.quadraticCurveTo(0, 8, -18, 3),
    t.closePath(),
    z(t, n),
    !a)
  ) {
    t.fillStyle = "#ffe6bd";
    for (const [f, m, d] of [
      [-9, -6, 3],
      [2, -11, 3.6],
      [11, -3, 2.4],
    ])
      (q(t, f, m, d, d * 0.85), t.fill());
  }
  t.restore();
}
function ze(t, e, s, i, o, a, r, l, n) {
  const f = (u) => (n ? "#fff" : u);
  (t.save(), (t.lineCap = "round"));
  for (const u of [-1, 1])
    (t.beginPath(),
      t.moveTo(e, s - 2),
      t.quadraticCurveTo(e + u * 14, s - 22, e + u * 30, s - 10),
      t.quadraticCurveTo(e + u * 14, s - 4, e, s - 2),
      z(t, "#2c6b4b"));
  const m = e + (i - e) * 0.15,
    d = s + (o - s) * 0.75;
  ((t.strokeStyle = J),
    (t.lineWidth = 10),
    t.beginPath(),
    t.moveTo(e, s),
    t.quadraticCurveTo(m, d, i, o),
    t.stroke(),
    (t.strokeStyle = "#2f7a52"),
    (t.lineWidth = 6.5),
    t.stroke(),
    (t.strokeStyle = "rgba(170,240,190,0.5)"),
    (t.lineWidth = 1.5),
    t.stroke(),
    t.translate(i, o),
    t.rotate(a));
  const x = 0.16 + r * 0.6,
    g = t.createRadialGradient(-4, -4, 2, 0, 0, 19);
  if (
    (g.addColorStop(0, f("#cf4a52")),
    g.addColorStop(1, f("#6e1d33")),
    q(t, 0, 0, 17, 17),
    z(t, g),
    !n)
  ) {
    t.fillStyle = "#f1e9d6";
    for (const [u, p, y] of [
      [-9, -7, 3.2],
      [-10, 6, 2.6],
      [-1, -12, 2.2],
      [-2, 11.5, 2.4],
    ])
      (q(t, u, p, y, y), t.fill());
    (t.beginPath(),
      t.moveTo(-5, 0),
      t.arc(0, 0, 17, -x, x),
      t.closePath(),
      (t.fillStyle = "#1a070d"),
      t.fill(),
      (t.strokeStyle = "#f3ecda"),
      (t.lineWidth = 3.4),
      (t.lineJoin = "round"),
      t.beginPath(),
      t.moveTo(Math.cos(-x) * 18, Math.sin(-x) * 18),
      t.lineTo(-5, 0),
      t.lineTo(Math.cos(x) * 18, Math.sin(x) * 18),
      t.stroke(),
      (t.fillStyle = "#fbf7ea"));
    for (const u of [-1, 1])
      for (let p = 0; p < 3; p++) {
        const y = 3 + p * 5,
          k = -5 + Math.cos(u * x) * y * 1.15,
          v = Math.sin(u * x) * y * 1.05;
        (t.beginPath(),
          t.moveTo(k - 1.5, v),
          t.lineTo(k + 1.5, v - u * (2.5 + r * 3.5)),
          t.lineTo(k + 3.5, v + u * 0.5),
          t.fill());
      }
  }
  t.restore();
}
function oe(t, e, s, i) {
  if (isArtReady()) {
    drawFrame(t, "gem", Math.floor(i * 2.5) % 5, e, s + 8, { scale: 1.15 });
    return;
  }
  R(t, e, s, 16, "255,215,110", 0.3);
  const o = Math.abs(Math.cos(i)) * 6.5 + 1.2,
    a = t.createLinearGradient(e, s - 8, e, s + 8);
  (a.addColorStop(0, "#fff0a8"),
    a.addColorStop(1, "#d6922a"),
    q(t, e, s, o, 8),
    (t.fillStyle = a),
    t.fill(),
    (t.lineWidth = 1.6),
    (t.strokeStyle = "#5e3d10"),
    t.stroke(),
    o > 4 &&
      ((t.strokeStyle = "rgba(120,80,20,0.7)"),
      (t.lineWidth = 1.2),
      t.beginPath(),
      t.moveTo(e, s - 4),
      t.lineTo(e, s + 4),
      t.stroke()));
}
function Be(t, e, s, i, o) {
  (t.save(), t.translate(e, s), (t.lineCap = "round"), (t.lineJoin = "round"));
  const a = "#0c1b1f",
    r = "#3f7f78",
    l = (d, x) => {
      ((t.strokeStyle = d),
        (t.lineWidth = x),
        t.beginPath(),
        t.moveTo(-34, -14),
        t.lineTo(22, -14),
        t.moveTo(-28, -14),
        t.lineTo(-30, 0),
        t.moveTo(16, -14),
        t.lineTo(18, 0),
        t.moveTo(-34, -14),
        t.bezierCurveTo(-40, -22, -38, -34, -30, -32),
        t.bezierCurveTo(-25, -30, -28, -24, -31, -26),
        t.moveTo(22, -14),
        t.bezierCurveTo(28, -22, 26, -30, 20, -28),
        t.stroke());
    };
  (l(a, 6), l(r, 1.5));
  const n = (d, x) => {
    ((t.strokeStyle = d),
      (t.lineWidth = x),
      t.beginPath(),
      t.moveTo(40, 0),
      t.lineTo(40, -92),
      t.bezierCurveTo(40, -116, 18, -116, 16, -98),
      t.moveTo(34, 0),
      t.lineTo(46, 0),
      t.stroke());
  };
  (n(a, 7), n(r, 1.5));
  const f = -84 + Math.sin(i * 1.4) * 1.2,
    m = o ? 1 : 0.55;
  (R(t, 16, f, 120, "200,255,170", 0.22 * m + Math.sin(i * 3) * 0.015),
    R(t, 16, f, 34, "235,255,200", 0.8 * m),
    t.beginPath(),
    t.moveTo(16, -98),
    t.lineTo(16, f - 12),
    (t.strokeStyle = a),
    (t.lineWidth = 2.5),
    t.stroke(),
    t.beginPath(),
    t.moveTo(8, f - 11),
    t.lineTo(24, f - 11),
    t.lineTo(27, f + 9),
    t.quadraticCurveTo(16, f + 15, 5, f + 9),
    t.closePath(),
    (t.fillStyle = o ? "#f1ffd2" : "#b9d6a6"),
    t.fill(),
    (t.strokeStyle = a),
    (t.lineWidth = 2.5),
    t.stroke(),
    t.beginPath(),
    t.moveTo(16, f - 11),
    t.lineTo(16, f + 12),
    t.stroke(),
    t.restore());
}
function qe(t, e, s, i) {
  (t.save(),
    t.translate(e, s),
    t.rotate(-0.05),
    R(t, 0, -22, 60, "150,240,215", 0.16 + Math.sin(i * 2) * 0.03),
    t.beginPath(),
    t.moveTo(-15, 2),
    t.lineTo(-17, -30),
    t.quadraticCurveTo(-16, -48, 0, -48),
    t.quadraticCurveTo(16, -48, 17, -30),
    t.lineTo(15, 2),
    t.closePath());
  const o = t.createLinearGradient(0, -48, 0, 0);
  (o.addColorStop(0, "#2a4f50"),
    o.addColorStop(1, "#0d2023"),
    (t.fillStyle = o),
    t.fill(),
    (t.strokeStyle = "#06100f"),
    (t.lineWidth = 2.5),
    t.stroke(),
    (t.strokeStyle = `rgba(175,250,225,${0.75 + Math.sin(i * 2) * 0.2})`),
    (t.shadowColor = "#9ff5da"),
    (t.shadowBlur = 8),
    (t.lineWidth = 1.6),
    (t.lineCap = "round"),
    t.beginPath(),
    t.arc(0, -34, 5, 0, P));
  for (let a = 0; a < 3; a++)
    (t.moveTo(-8, -22 + a * 6), t.lineTo(8 - (a === 2 ? 6 : 0), -22 + a * 6));
  (t.stroke(), t.restore());
}
function Re(t, e, s, i, o) {
  (t.save(), t.translate(e, s));
  const a = Math.sin(i * Math.PI * 2.5) * i;
  (t.scale(1 + a * 0.28, 1 - a * 0.42),
    R(t, 0, -22, 70, "255,150,120", 0.16 + i * 0.3),
    t.beginPath(),
    t.moveTo(-11, 0),
    t.quadraticCurveTo(-8, -12, -10, -20),
    t.lineTo(10, -20),
    t.quadraticCurveTo(8, -12, 11, 0),
    t.closePath(),
    z(t, "#d9cfb9"),
    q(t, -4, -10, 1.4, 2.4),
    (t.fillStyle = J),
    t.fill(),
    q(t, 4, -10, 1.4, 2.4),
    t.fill());
  const r = t.createLinearGradient(0, -42, 0, -16);
  (r.addColorStop(0, "#e2604f"),
    r.addColorStop(1, "#7d2539"),
    t.beginPath(),
    t.moveTo(-30, -17),
    t.bezierCurveTo(-32, -46, 32, -46, 30, -17),
    t.quadraticCurveTo(0, -11, -30, -17),
    t.closePath(),
    z(t, r, 2.4),
    (t.fillStyle = "#f4ead6"));
  for (const [l, n, f, m] of [
    [-17, -26, 5, 4],
    [0, -34, 7, 5],
    [17, -25, 4.5, 3.6],
  ])
    (q(t, l, n, f, m), t.fill());
  ((t.strokeStyle = "rgba(255,220,200,0.5)"),
    (t.lineWidth = 1.5),
    t.beginPath(),
    t.moveTo(-22, -34),
    t.quadraticCurveTo(-10, -42, 4, -42),
    t.stroke(),
    t.restore());
}
function Ae(t, e, s, i, o, a) {
  (t.save(), t.translate(e, s));
  const l = Math.sin(i * 1.6) * 2 + a * Math.sin(i * 50) * 6,
    n = -50;
  ((t.lineCap = "round"),
    (t.strokeStyle = J),
    (t.lineWidth = 7),
    t.beginPath(),
    t.moveTo(-10, 0),
    t.bezierCurveTo(-22, -22, 10, -26, l, n + 12),
    t.stroke(),
    (t.strokeStyle = "#2f7a52"),
    (t.lineWidth = 4),
    t.stroke());
  const f = 0.5 + 0.5 * Math.sin(i * (o ? 2 : 4));
  (R(
    t,
    l,
    n,
    o ? 60 : 80,
    o ? "255,225,150" : "140,255,215",
    o ? 0.25 : 0.3 + f * 0.2,
  ),
    t.beginPath(),
    t.moveTo(l, n + 14),
    t.bezierCurveTo(l - 17, n + 6, l - 13, n - 14, l, n - 17),
    t.bezierCurveTo(l + 13, n - 14, l + 17, n + 6, l, n + 14),
    t.closePath());
  const m = t.createRadialGradient(l - 3, n - 4, 1, l, n, 16);
  (o
    ? (m.addColorStop(0, "#fff6d0"), m.addColorStop(1, "#c89a3c"))
    : (m.addColorStop(0, "#eafff6"), m.addColorStop(1, "#3fb890")),
    z(t, m),
    t.restore());
}
function Ge(t, e, s, i) {
  (t.save(),
    t.translate(e, s),
    R(t, 0, -12, 34, "255,200,120", 0.16 + Math.sin(i * 2.2 + e) * 0.05));
  for (const [o, a, r, l] of [
    [-8, -9, 9, -0.3],
    [7, -8, 8, 0.3],
    [0, -17, 10, 0],
  ]) {
    const n = t.createRadialGradient(o - 2, a - 3, 1, o, a, r + 2);
    (n.addColorStop(0, "#ffe6ae"),
      n.addColorStop(0.5, "#9db06c"),
      n.addColorStop(1, "#2d5a45"),
      q(t, o, a, r * 0.8, r, l),
      z(t, n, 1.8));
  }
  t.restore();
}
function Le(t, e, s, i, o) {
  (t.save(),
    t.translate(e, s),
    i || R(t, 16, 16, 46, "255,215,120", 0.2 + Math.sin(o * 3) * 0.05));
  const a = t.createLinearGradient(0, 0, 0, 32);
  (i
    ? (a.addColorStop(0, "#2c3a3c"), a.addColorStop(1, "#131d1f"))
    : (a.addColorStop(0, "#b98a36"), a.addColorStop(1, "#5a3d14")),
    t.beginPath(),
    t.roundRect(1, 1, 30, 30, 5),
    z(t, a, 2.2),
    (t.strokeStyle = i ? "rgba(120,150,150,0.25)" : "rgba(255,235,170,0.55)"),
    (t.lineWidth = 1.2),
    t.beginPath(),
    t.roundRect(4, 4, 24, 24, 3),
    t.stroke(),
    (t.fillStyle = i ? "#0b1214" : "#3a270c"));
  for (const [r, l] of [
    [6.5, 6.5],
    [25.5, 6.5],
    [6.5, 25.5],
    [25.5, 25.5],
  ])
    (t.beginPath(), t.arc(r, l, 1.3, 0, P), t.fill());
  (i ||
    ((t.shadowColor = "#ffe9a0"),
    (t.shadowBlur = 10),
    (t.fillStyle = "#fff3c4"),
    (t.font = "bold 21px Georgia, serif"),
    (t.textAlign = "center"),
    (t.textBaseline = "middle"),
    t.fillText("?", 16, 17.5)),
    t.restore());
}
function $e(t, e, s, i, o, a, r, l) {
  (t.save(), t.translate(e + (r > 0 ? Math.sin(l * 90) * 3 * r : 0), s));
  const n = t.createLinearGradient(0, 0, i, 0);
  (n.addColorStop(0, "#12292b"),
    n.addColorStop(1, "#0a1b1e"),
    (t.fillStyle = n),
    t.beginPath(),
    t.roundRect(-3, -4, i + 6, o + 4, 6),
    t.fill(),
    (t.strokeStyle = "#3f8f7a"),
    (t.lineWidth = 1.5),
    t.beginPath(),
    t.moveTo(-2, o),
    t.lineTo(-2, 2),
    t.stroke(),
    (t.strokeStyle = "rgba(190,250,225,0.55)"),
    (t.shadowColor = "#9ff5da"),
    (t.shadowBlur = 6),
    (t.lineWidth = 1.4),
    (t.lineJoin = "round"));
  const f = [
      [8, 18, 22, 40, 14, 62, 30, 84],
      [44, 30, 30, 52, 46, 70, 36, 96],
      [20, 100, 34, 112, 22, 124],
      [50, 6, 40, 22, 52, 36],
    ],
    m = 2 + (3 - a);
  for (let d = 0; d < Math.min(m, f.length); d++) {
    const x = f[d];
    (t.beginPath(), t.moveTo(x[0], x[1]));
    for (let g = 2; g < x.length; g += 2) t.lineTo(x[g], x[g + 1]);
    t.stroke();
  }
  t.restore();
}
function Ie(t, e, s, i, o, a, r) {
  if (o <= 0) return;
  const l = (s - e) * o,
    n = a ? s - l : e,
    f = a ? s : e + l;
  (t.save(), (t.lineCap = "round"));
  for (let d = 0; d < 3; d++) {
    const x = () => {
      t.beginPath();
      for (let g = n; g <= f; g += 8) {
        const u = i + 5 + Math.sin(g * 0.07 + d * 2.1) * 3.2 + d * 1.2;
        g === n ? t.moveTo(g, u) : t.lineTo(g, u);
      }
    };
    ((t.strokeStyle = J),
      (t.lineWidth = 8),
      x(),
      t.stroke(),
      (t.strokeStyle = d === 1 ? "#3a8a5d" : "#2a6a4b"),
      (t.lineWidth = 5),
      t.stroke());
  }
  ((t.fillStyle = "#5cae7c"),
    t.fillRect(n, i, f - n, 2.5),
    (t.fillStyle = "#cdf7d2"),
    t.fillRect(n, i, f - n, 1));
  for (let d = Math.ceil(n / 26) * 26; d < f; d += 26) {
    const x = Math.sin(d * 12.9898) * 0.5 + 0.5;
    (t.beginPath(),
      t.ellipse(
        d,
        i + 12 + x * 4,
        7,
        3,
        0.6 + Math.sin(r * 2 + d) * 0.15,
        0,
        P,
      ),
      (t.fillStyle = "#3f9468"),
      t.fill(),
      (t.strokeStyle = J),
      (t.lineWidth = 1.2),
      t.stroke());
  }
  const m = a ? n : f;
  (o < 1 && R(t, m, i + 4, 40, "170,255,215", 0.6), t.restore());
}
function Oe(t, e, s, i, o, a, r) {
  const l = Math.sin(a * 1.6 + o) * 2.5 + r,
    n = o % 3;
  ((t.fillStyle = n < 1 ? "#3f9468" : n < 2 ? "#2f7a5c" : "#67bd86"),
    t.beginPath(),
    t.moveTo(e - 2, s + 1),
    t.quadraticCurveTo(e - 1 + l * 0.4, s - i * 0.6, e + l, s - i),
    t.quadraticCurveTo(e + 1.5 + l * 0.4, s - i * 0.5, e + 2, s + 1),
    t.fill());
}
function De(t, e, s, i, o, a) {
  const r = Math.max(3, Math.floor(i / 14));
  ((t.lineCap = "round"),
    (t.strokeStyle = "#0b2622"),
    (t.lineWidth = 2.6),
    t.beginPath(),
    t.moveTo(e, s));
  const l = [];
  for (let n = 1; n <= r; n++) {
    const f = n / r,
      m =
        e + Math.sin(a * 1.1 + o + n * 0.45) * f * 7 + Math.sin(o * 3 + n) * 2,
      d = s + f * i;
    (l.push([m, d]), t.lineTo(m, d));
  }
  t.stroke();
  for (let n = 0; n < l.length; n++) {
    const [f, m] = l[n],
      d = (n + Math.floor(o)) % 2 ? 1 : -1;
    ((t.fillStyle = n % 3 === 0 ? "#3f9468" : "#1f5a47"),
      t.beginPath(),
      t.ellipse(
        f + d * 5,
        m + 1,
        5.5,
        2.4,
        d * 0.5 + Math.sin(a + o + n) * 0.1,
        0,
        P,
      ),
      t.fill());
  }
  if (o % 4 < 1.4) {
    const [n, f] = l[l.length - 1];
    (R(t, n, f + 4, 22, "170,255,215", 0.45 + Math.sin(a * 2 + o) * 0.15),
      (t.fillStyle = "#e4fff2"),
      t.beginPath(),
      t.ellipse(n, f + 4, 3, 4.2, 0, 0, P),
      t.fill());
  }
}
function Fe(t, e, s, i, o, a) {
  const r = o % 5 < 1.2,
    l = r ? "255,190,120" : "140,255,220";
  (R(t, e, s - i, i * 3.2, l, 0.22 + Math.sin(a * 1.7 + o) * 0.06),
    (t.strokeStyle = "#cfe6d6"),
    (t.lineWidth = 2),
    (t.lineCap = "round"),
    t.beginPath(),
    t.moveTo(e, s),
    t.lineTo(e + Math.sin(o) * 2, s - i),
    t.stroke());
  const n = e + Math.sin(o) * 2;
  (t.beginPath(),
    t.moveTo(n - i * 0.75, s - i + 1),
    t.bezierCurveTo(
      n - i * 0.8,
      s - i * 1.9,
      n + i * 0.8,
      s - i * 1.9,
      n + i * 0.75,
      s - i + 1,
    ),
    t.closePath(),
    (t.fillStyle = r ? "#ffcf9a" : "#b6ffe6"),
    t.fill(),
    (t.strokeStyle = J),
    (t.lineWidth = 1.2),
    t.stroke());
}
function Ee(t, e, s, i, o, a) {
  t.lineCap = "round";
  const r = 5;
  for (let l = 0; l < r; l++) {
    const n =
        -Math.PI / 2 +
        (l / (r - 1) - 0.5) * 2 +
        Math.sin(a * 1.2 + o + l) * 0.05,
      f = e + Math.cos(n) * i,
      m = s + Math.sin(n) * i * 0.85 + i * 0.3,
      d = e + Math.cos(n) * i * 0.5,
      x = s + Math.sin(n) * i * 0.95;
    ((t.strokeStyle = l % 2 ? "#1f5a47" : "#2f7a5c"),
      (t.lineWidth = 2.6),
      t.beginPath(),
      t.moveTo(e, s + 1),
      t.quadraticCurveTo(d, x, f, m),
      t.stroke(),
      (t.lineWidth = 1.4));
    for (let g = 2; g < 7; g++) {
      const u = g / 7,
        p = (1 - u) * (1 - u) * e + 2 * (1 - u) * u * d + u * u * f,
        y = (1 - u) * (1 - u) * s + 2 * (1 - u) * u * x + u * u * m,
        k = i * 0.16 * (1.1 - u);
      (t.beginPath(),
        t.moveTo(p - k * Math.sin(n) - k * 0.2, y + k * 0.7),
        t.lineTo(p, y),
        t.lineTo(p + k * Math.sin(n) + k * 0.2, y + k * 0.7),
        t.stroke());
    }
  }
}
const ft = "#070b10";
function jt(t, e) {
  const s = e.tint,
    i = (p) => s ?? p,
    o = s ?? ft,
    a = e.phase === 2,
    r = e.pose,
    l = r.crouch;
  (t.save(),
    t.translate(e.x, e.y),
    t.scale(e.facing, 1),
    e.alpha !== void 0 && (t.globalAlpha *= e.alpha),
    (t.lineJoin = "round"),
    (t.lineCap = "round"),
    s || R(t, 0, -80, 220, a ? "255,110,170" : "130,255,205", a ? 0.24 : 0.14));
  const n = -6,
    f = -58 + l,
    m = (p, y, k, v, w) => {
      (t.beginPath(),
        t.moveTo(n + p, f),
        t.lineTo(y, k + l * 0.6),
        t.lineTo(v, -1),
        (t.strokeStyle = o),
        (t.lineWidth = 9),
        t.stroke(),
        (t.strokeStyle = i(w ? "#12302b" : "#24594a")),
        (t.lineWidth = 5),
        t.stroke());
    },
    d = Math.sin(e.legT * 9) * 7;
  if ((m(-10, -56, -96, -84 + d, !0), m(6, 44, -90, 66 - d, !0), r.wing > 0.05))
    for (let p = 0; p < 3; p++) {
      const y =
          -2.75 + p * 0.3 * r.wing + Math.sin(e.t * 34 + p) * 0.06 * r.wing,
        k = (160 - p * 24) * (0.35 + 0.65 * r.wing);
      (t.save(),
        t.translate(n - 2, f - 34),
        t.rotate(y),
        t.beginPath(),
        t.moveTo(0, 0),
        t.quadraticCurveTo(k * 0.5, -28, k, 0),
        t.quadraticCurveTo(k * 0.5, 18, 0, 0),
        (t.fillStyle =
          s ?? (a ? "rgba(255,150,195,0.42)" : "rgba(160,255,220,0.30)")),
        t.fill(),
        s ||
          ((t.strokeStyle = a
            ? "rgba(255,225,238,0.85)"
            : "rgba(225,255,242,0.65)"),
          (t.lineWidth = 1.5),
          t.stroke(),
          t.beginPath(),
          t.moveTo(4, 0),
          t.lineTo(k * 0.9, 0),
          t.stroke()),
        t.restore());
    }
  if (
    (t.beginPath(),
    t.moveTo(n + 6, f - 8),
    t.bezierCurveTo(-44, f - 44, -100, f - 46, -134, f - 14),
    t.bezierCurveTo(-98, f + 6, -46, f + 18, n + 4, f + 10),
    t.closePath(),
    s)
  )
    t.fillStyle = s;
  else {
    const p = t.createLinearGradient(-134, 0, 0, 0);
    (p.addColorStop(0, "#12302b"),
      p.addColorStop(1, "#4f9370"),
      (t.fillStyle = p));
  }
  if ((t.fill(), (t.strokeStyle = o), (t.lineWidth = 2.5), t.stroke(), !s)) {
    t.lineWidth = 1.6;
    for (let p = 1; p <= 4; p++) {
      const y = -18 - p * 24;
      ((t.strokeStyle = "rgba(6,26,22,0.75)"),
        t.beginPath(),
        t.moveTo(y, f - 34 + p * 4),
        t.quadraticCurveTo(y - 9, f - 10, y + 2, f + 12 - p * 2),
        t.stroke());
    }
    ((t.strokeStyle = "rgba(190,250,210,0.55)"),
      t.beginPath(),
      t.moveTo(-30, f - 30),
      t.quadraticCurveTo(-80, f - 44, -120, f - 22),
      t.stroke());
  }
  (m(-14, -40, -88, -54 - d, !1), m(2, 34, -84, 44 + d, !1));
  const x = (p, y, k, v, w, c) => {
    const h = p + Math.cos(k) * 46,
      T = y + Math.sin(k) * 46;
    if (
      (t.beginPath(),
      t.moveTo(p, y),
      t.lineTo(h, T),
      (t.strokeStyle = o),
      (t.lineWidth = 11),
      t.stroke(),
      (t.strokeStyle = i(w ? "#17382f" : "#2f7a52")),
      (t.lineWidth = 6.5),
      t.stroke(),
      t.beginPath(),
      t.arc(h, T, 5, 0, P),
      (t.fillStyle = i("#ece6d3")),
      t.fill(),
      (t.strokeStyle = o),
      (t.lineWidth = 2),
      t.stroke(),
      !!c)
    ) {
      if (
        (t.save(),
        t.translate(h, T),
        t.rotate(v),
        t.beginPath(),
        t.moveTo(-8, -6),
        t.quadraticCurveTo(62, -36, 136, 2),
        t.quadraticCurveTo(64, -9, -4, 10),
        t.closePath(),
        s)
      )
        t.fillStyle = s;
      else {
        w || ((t.shadowColor = a ? "#ff8fc0" : "#b8ffe0"), (t.shadowBlur = 18));
        const S = t.createLinearGradient(0, 0, 136, 0);
        (S.addColorStop(0, w ? "#7f9f94" : a ? "#ffc4d8" : "#cfe8da"),
          S.addColorStop(1, w ? "#c4d4c8" : "#ffffff"),
          (t.fillStyle = S));
      }
      (t.fill(),
        (t.shadowBlur = 0),
        (t.strokeStyle = o),
        (t.lineWidth = 2),
        t.stroke(),
        t.restore());
    }
  };
  if (
    (t.save(),
    t.translate(n, f),
    t.rotate(r.lean),
    x(-3, -56, r.b1, r.b2, !0, !0),
    t.beginPath(),
    t.moveTo(-11, 6),
    t.quadraticCurveTo(-16, -36, -7, -78),
    t.lineTo(8, -78),
    t.quadraticCurveTo(17, -36, 12, 6),
    t.closePath(),
    s)
  )
    t.fillStyle = s;
  else {
    const p = t.createLinearGradient(0, -78, 0, 6);
    (p.addColorStop(0, "#5aa37c"),
      p.addColorStop(1, "#17382f"),
      (t.fillStyle = p));
  }
  if ((t.fill(), (t.strokeStyle = o), (t.lineWidth = 2.5), t.stroke(), !s)) {
    ((t.strokeStyle = "rgba(236,230,211,0.55)"), (t.lineWidth = 1.6));
    for (let p = 0; p < 4; p++)
      (t.beginPath(),
        t.moveTo(-2, -64 + p * 15),
        t.quadraticCurveTo(6, -60 + p * 15, 11, -66 + p * 15),
        t.stroke());
  }
  const g = 3,
    u = -94;
  for (let p = 0; p < 2; p++)
    (t.beginPath(),
      t.moveTo(g - 4 + p * 6, u - 12),
      t.quadraticCurveTo(
        g - 30 - p * 10,
        u - 74,
        g - 78 - p * 14,
        u - 44 + Math.sin(e.t * 2 + p) * 6,
      ),
      (t.strokeStyle = o),
      (t.lineWidth = 3.6),
      t.stroke(),
      (t.strokeStyle = i("#2f7a52")),
      (t.lineWidth = 1.8),
      t.stroke());
  for (let p = 0; p < 5; p++) {
    const y = -2.55 + p * 0.44,
      k = 20 + (p % 2 ? 12 : 4),
      v = g + Math.cos(y) * 11,
      w = u - 8 + Math.sin(y) * 11,
      c = g + Math.cos(y) * (11 + k),
      h = u - 8 + Math.sin(y) * (11 + k);
    if (
      (t.beginPath(),
      t.moveTo(v - Math.sin(y) * 5, w + Math.cos(y) * 5),
      t.lineTo(c, h),
      t.lineTo(v + Math.sin(y) * 5, w - Math.cos(y) * 5),
      t.closePath(),
      (t.fillStyle = i("#2c6b4b")),
      t.fill(),
      (t.strokeStyle = o),
      (t.lineWidth = 2),
      t.stroke(),
      !s)
    )
      if (a) {
        (R(t, c, h, 26, "255,120,175", 0.6), (t.fillStyle = "#ff9ac0"));
        for (let T = 0; T < 5; T++) {
          const S = (T / 5) * P + e.t * 0.8;
          (t.beginPath(),
            t.arc(c + Math.cos(S) * 5, h + Math.sin(S) * 5, 4.2, 0, P),
            t.fill());
        }
        ((t.fillStyle = "#fff2c8"),
          t.beginPath(),
          t.arc(c, h, 3, 0, P),
          t.fill());
      } else
        ((t.fillStyle = "#b8e6c4"),
          t.beginPath(),
          t.arc(c, h, 3.2, 0, P),
          t.fill(),
          t.stroke());
  }
  if (
    (t.beginPath(),
    t.moveTo(g - 19, u - 12),
    t.quadraticCurveTo(g, u - 22, g + 21, u - 9),
    t.quadraticCurveTo(g + 19, u + 8, g + 10, u + 21),
    t.quadraticCurveTo(g - 6, u + 10, g - 19, u - 12),
    t.closePath(),
    (t.fillStyle = i("#ece6d3")),
    t.fill(),
    (t.strokeStyle = o),
    (t.lineWidth = 2.5),
    t.stroke(),
    !s)
  )
    for (const [p, y, k] of [
      [g - 6, u - 3, 0.5],
      [g + 11, u - 2, -0.35],
    ])
      (a && R(t, p, y, 22, "255,80,150", 0.8),
        t.beginPath(),
        t.ellipse(p, y, 6.5, 3.2, k, 0, P),
        (t.fillStyle = a ? "#ff4f8f" : "#0b1020"),
        t.fill(),
        (t.fillStyle = a ? "#fff" : "#9ff5da"),
        t.beginPath(),
        t.arc(p + 1.5, y - 0.6, 1.2, 0, P),
        t.fill());
  (x(4, -58, r.f1, r.f2, !1, e.hasBlade), t.restore(), t.restore());
}
function Ke(t, e, s, i, o) {
  const a = o ? "255,150,195" : "170,255,220";
  if ((t.save(), e.kind === "wave")) {
    (t.translate(e.x, s),
      t.scale(e.dir, 1),
      R(t, 0, -26, 70, a, 0.5),
      (t.shadowColor = `rgb(${a})`),
      (t.shadowBlur = 18));
    const r = t.createLinearGradient(0, 0, 0, -66);
    (r.addColorStop(0, "#ffffff"),
      r.addColorStop(1, `rgba(${a},0.2)`),
      (t.fillStyle = r));
    const l = 1 + Math.sin(i * 40) * 0.08;
    (t.beginPath(),
      t.moveTo(-24, 0),
      t.quadraticCurveTo(-6, -42 * l, 28, -68 * l),
      t.quadraticCurveTo(14, -26, 20, 0),
      t.closePath(),
      t.fill());
  } else if (e.kind === "scythe") {
    if (e.delay > 0) {
      t.restore();
      return;
    }
    (t.translate(e.x, e.y),
      R(t, 0, 0, 80, a, 0.55),
      (t.strokeStyle = `rgba(${a},0.45)`),
      (t.lineWidth = 3),
      t.beginPath(),
      t.arc(0, 0, 44, e.rot, e.rot + 2.2),
      t.stroke(),
      t.beginPath(),
      t.arc(0, 0, 44, e.rot + Math.PI, e.rot + Math.PI + 2.2),
      t.stroke(),
      t.rotate(e.rot),
      (t.shadowColor = `rgb(${a})`),
      (t.shadowBlur = 16));
    for (let r = 0; r < 2; r++)
      (t.rotate(Math.PI),
        t.beginPath(),
        t.moveTo(-6, -5),
        t.quadraticCurveTo(26, -42, 54, -6),
        t.quadraticCurveTo(26, -16, -2, 8),
        t.closePath(),
        (t.fillStyle = "#ffffff"),
        t.fill(),
        (t.strokeStyle = ft),
        (t.lineWidth = 1.5),
        t.stroke());
  } else if (e.kind === "thorn") {
    const r = e.t - e.delay;
    if (r < 0) {
      t.restore();
      return;
    }
    if ((t.translate(e.x, s), r < 0.55)) {
      const l = r / 0.55;
      (R(t, 0, -4, 50, "255,120,170", 0.3 + l * 0.5),
        (t.fillStyle = `rgba(255,170,205,${0.35 + 0.5 * l * (0.6 + 0.4 * Math.sin(i * 40))})`),
        t.beginPath(),
        t.ellipse(0, -1, 26, 5, 0, 0, P),
        t.fill());
      const n = t.createLinearGradient(0, 0, 0, -170);
      (n.addColorStop(0, `rgba(255,150,195,${0.4 * l})`),
        n.addColorStop(1, "rgba(255,150,195,0)"),
        (t.fillStyle = n),
        t.fillRect(-12, -170, 24, 170));
    } else {
      const l =
        r < 0.9
          ? Math.min(1, (r - 0.55) / 0.07)
          : Math.max(0, 1 - (r - 0.9) / 0.4);
      R(t, 0, -80 * l, 110, "255,120,170", 0.45 * l);
      for (const [n, f, m] of [
        [-14, 112, 9],
        [14, 96, 8],
        [0, 166, 12],
      ]) {
        const d = t.createLinearGradient(0, 0, 0, -f * l);
        (d.addColorStop(0, "#12302b"),
          d.addColorStop(0.6, "#3a8562"),
          d.addColorStop(1, "#ffd0e0"),
          (t.fillStyle = d),
          t.beginPath(),
          t.moveTo(n - m, 0),
          t.quadraticCurveTo(
            n - m * 0.4,
            -f * l * 0.6,
            n + (n ? Math.sign(n) * 5 : 0),
            -f * l,
          ),
          t.quadraticCurveTo(n + m * 0.6, -f * l * 0.5, n + m, 0),
          t.closePath(),
          t.fill(),
          (t.strokeStyle = ft),
          (t.lineWidth = 2),
          t.stroke());
      }
    }
  }
  t.restore();
}
function Ve(t, e, s, i, o) {
  const a = i ? "255,150,195" : "200,255,235",
    r = Math.min(1, e.a);
  if ((t.save(), (t.lineCap = "round"), e.kind === "line")) {
    const l = r > 0.8 ? 0.6 + 0.4 * Math.sin(o * 90) : 1;
    ((t.shadowColor = `rgb(${a})`),
      (t.shadowBlur = 14),
      (t.strokeStyle = `rgba(${a},${0.15 + r * 0.75 * l})`),
      (t.lineWidth = 1 + r * r * 5),
      t.beginPath(),
      t.moveTo(e.x0, e.y0),
      t.lineTo(e.x1, e.y1),
      t.stroke(),
      (t.strokeStyle = `rgba(255,255,255,${r * l})`),
      (t.lineWidth = 1.2),
      t.stroke(),
      Gt(t, e.x0 + s.facing * 30, e.y0 - 30, 10 + r * 26, r, o));
  } else if (e.kind === "beam") {
    const l = t.createLinearGradient(0, s.y, 0, s.floor);
    (l.addColorStop(0, `rgba(${a},0)`),
      l.addColorStop(1, `rgba(${a},${0.5 * r})`),
      (t.fillStyle = l),
      t.fillRect(
        e.x - 30 * (1.2 - r * 0.6),
        s.y,
        60 * (1.2 - r * 0.6),
        s.floor - s.y,
      ),
      (t.fillStyle = `rgba(${a},${0.3 + 0.6 * r})`),
      t.beginPath(),
      t.ellipse(e.x, s.floor - 1, 90 * (1.3 - r * 0.5), 7, 0, 0, P),
      t.fill(),
      Gt(t, s.x + s.facing * 20, s.y - 190, 10 + r * 24, r, o));
  } else
    e.kind === "glint" &&
      Gt(t, s.x - s.facing * 46, s.y - 176, 12 + r * 34, r, o);
  t.restore();
}
function Gt(t, e, s, i, o, a) {
  (t.save(),
    t.translate(e, s),
    t.rotate(a * 3),
    (t.globalAlpha = Math.min(1, o * 1.4)),
    (t.shadowColor = "#fff"),
    (t.shadowBlur = 16),
    (t.fillStyle = "#fff"),
    t.beginPath());
  for (let r = 0; r < 8; r++) {
    const l = r % 2 ? i * 0.14 : i,
      n = (r / 8) * P;
    r === 0
      ? t.moveTo(Math.cos(n) * l, Math.sin(n) * l)
      : t.lineTo(Math.cos(n) * l, Math.sin(n) * l);
  }
  (t.closePath(), t.fill(), t.restore());
}
function He(t, e, s, i, o, a) {
  if (o < 0.02) return;
  const r = (i - s) * o;
  (t.save(),
    t.beginPath(),
    t.rect(e - 14, s - 4, 60, r + 4),
    t.clip(),
    R(t, e + 16, s + r / 2, 90, "150,255,210", 0.12),
    (t.lineCap = "round"));
  for (let l = 0; l < 4; l++) {
    const n = e + 3 + l * 8.5,
      f = () => {
        t.beginPath();
        for (let m = s - 4; m <= i + 4; m += 8) {
          const d = n + Math.sin(m * 0.06 + l * 1.9) * 5;
          m === s - 4 ? t.moveTo(d, m) : t.lineTo(d, m);
        }
      };
    ((t.strokeStyle = ft),
      (t.lineWidth = 10),
      f(),
      t.stroke(),
      (t.strokeStyle = l % 2 ? "#2a6a4b" : "#3a8a5d"),
      (t.lineWidth = 6.5),
      t.stroke());
  }
  for (let l = s + 10; l < i; l += 22) {
    const n = Math.sin(l * 1.7) > 0 ? 1 : -1,
      f = e + 16 + n * 14;
    ((t.fillStyle = "#dfe9d8"),
      (t.strokeStyle = ft),
      (t.lineWidth = 1.4),
      t.beginPath(),
      t.moveTo(f, l - 4),
      t.lineTo(f + n * 12, l + Math.sin(a * 2 + l) * 1.5),
      t.lineTo(f, l + 4),
      t.closePath(),
      t.fill(),
      t.stroke());
  }
  t.restore();
}
function ae(t, e, s, i, o = 12) {
  (t.save(),
    t.translate(e, s),
    R(t, 0, 0, o * 3, "170,255,215", 0.45),
    t.rotate(i),
    t.beginPath(),
    t.ellipse(0, 0, o, o * 0.8, 0, 0, P));
  const a = t.createRadialGradient(-3, -3, 1, 0, 0, o);
  (a.addColorStop(0, "#7fe0a0"),
    a.addColorStop(1, "#1f6a48"),
    (t.fillStyle = a),
    t.fill(),
    (t.strokeStyle = "#f4efe2"),
    (t.lineWidth = 2.6),
    t.stroke(),
    (t.strokeStyle = ft),
    (t.lineWidth = 1),
    t.beginPath(),
    t.ellipse(0, 0, o + 1.6, o * 0.8 + 1.6, 0, 0, P),
    t.stroke(),
    (t.strokeStyle = "rgba(8,40,26,0.8)"),
    (t.lineWidth = 1.4),
    t.beginPath(),
    t.moveTo(-o * 0.5, -o * 0.3),
    t.lineTo(0, -o * 0.55),
    t.lineTo(o * 0.5, -o * 0.3),
    t.lineTo(o * 0.5, o * 0.3),
    t.lineTo(0, o * 0.55),
    t.lineTo(-o * 0.5, o * 0.3),
    t.closePath(),
    t.stroke(),
    t.restore());
}
function le(t, e, s, i = 12) {
  (t.save(),
    t.translate(e, s),
    R(t, 0, 0, i * 3, "190,140,255", 0.5),
    t.beginPath(),
    t.roundRect(-i * 0.3, 0, i * 0.6, i * 0.8, 2),
    (t.fillStyle = "#e6dcc6"),
    t.fill(),
    (t.strokeStyle = ft),
    (t.lineWidth = 1.6),
    t.stroke(),
    t.beginPath(),
    t.moveTo(-i, i * 0.1),
    t.bezierCurveTo(-i * 1.05, -i * 1.2, i * 1.05, -i * 1.2, i, i * 0.1),
    t.quadraticCurveTo(0, i * 0.4, -i, i * 0.1),
    t.closePath());
  const o = t.createLinearGradient(0, -i, 0, i * 0.3);
  (o.addColorStop(0, "#b58cff"),
    o.addColorStop(1, "#5a2f8f"),
    (t.fillStyle = o),
    t.fill(),
    t.stroke(),
    (t.fillStyle = "#c9f7c0"));
  for (const [a, r, l] of [
    [-i * 0.45, -i * 0.2, i * 0.2],
    [i * 0.1, -i * 0.55, i * 0.24],
    [i * 0.55, -i * 0.1, i * 0.16],
  ])
    (t.beginPath(), t.arc(a, r, l, 0, P), t.fill());
  t.restore();
}
function Xe(t, e, s, i = 12) {
  (t.save(),
    t.translate(e, s),
    R(t, 0, 0, i * 3, "255,170,90", 0.5),
    t.beginPath(),
    t.arc(0, 0, i * 0.85, 0, P),
    (t.fillStyle = "#fff3c8"),
    t.fill(),
    (t.strokeStyle = "#ff8a3a"),
    (t.lineWidth = 3),
    t.stroke(),
    (t.fillStyle = "#ff8a3a"),
    t.beginPath(),
    t.arc(0, 0, i * 0.32, 0, P),
    t.fill(),
    t.restore());
}
function re(t, e, s, i, o, a) {
  e === "shell"
    ? ae(t, s, i, a * 3, o)
    : e === "spore"
      ? le(t, s, i, o)
      : Xe(t, s, i, o);
}
function Ye(t, e, s, i, o, a) {
  (t.save(),
    t.translate(e, s),
    t.beginPath(),
    t.moveTo(-20, 0),
    t.lineTo(-14, -22),
    t.lineTo(14, -22),
    t.lineTo(20, 0),
    t.closePath());
  const r = t.createLinearGradient(0, -26, 0, 0);
  if (
    (r.addColorStop(0, "#2a4f50"),
    r.addColorStop(1, "#0d2023"),
    (t.fillStyle = r),
    t.fill(),
    (t.strokeStyle = "#06100f"),
    (t.lineWidth = 2.5),
    t.stroke(),
    t.beginPath(),
    t.roundRect(-20, -28, 40, 7, 2),
    t.fill(),
    t.stroke(),
    (t.strokeStyle = "rgba(175,250,225,0.6)"),
    (t.lineWidth = 1.2),
    t.beginPath(),
    t.moveTo(-15, -27),
    t.lineTo(15, -27),
    t.stroke(),
    t.restore(),
    !o)
  ) {
    const l = s - 54 + Math.sin(a * 2.2) * 4;
    (R(t, e, l, 70, "255,240,190", 0.25), re(t, i, e, l, 14, a));
  }
}
function je(t, e, s, i) {
  const o = s + Math.sin(i * 2) * 6;
  (R(t, e, o, 150, "150,255,210", 0.35),
    R(t, e, o, 50, "230,255,240", 0.8),
    t.save(),
    t.translate(e, o),
    t.rotate(Math.sin(i * 1.2) * 0.15),
    (t.shadowColor = "#b8ffe0"),
    (t.shadowBlur = 20),
    t.beginPath(),
    t.moveTo(0, -24),
    t.bezierCurveTo(20, -10, 20, 12, 0, 26),
    t.bezierCurveTo(-20, 12, -20, -10, 0, -24),
    t.closePath());
  const a = t.createRadialGradient(-4, -6, 2, 0, 0, 26);
  (a.addColorStop(0, "#ffffff"),
    a.addColorStop(0.5, "#8ff0c0"),
    a.addColorStop(1, "#1f7a52"),
    (t.fillStyle = a),
    t.fill(),
    (t.shadowBlur = 0),
    (t.strokeStyle = "#06301f"),
    (t.lineWidth = 2),
    t.stroke(),
    (t.strokeStyle = "rgba(255,255,255,0.8)"),
    (t.lineWidth = 1.5),
    t.beginPath(),
    t.moveTo(0, -18),
    t.quadraticCurveTo(7, 0, 0, 20),
    t.stroke(),
    t.restore());
  for (let r = 0; r < 3; r++) {
    const l = i * 1.6 + (r * P) / 3;
    R(t, e + Math.cos(l) * 34, o + Math.sin(l) * 12, 10, "230,255,240", 0.9);
  }
}
function Ue(t, e, s) {
  const i = Math.min(1, e.life / 0.6) * Math.min(1, (e.max - e.life) / 0.25);
  t.save();
  for (let o = 0; o < 7; o++) {
    const a = o * 0.9 + s * 0.4,
      r = e.r * 0.45 * (o % 3 === 0 ? 0.2 : 1),
      l = e.x + Math.cos(a) * r,
      n = e.y + Math.sin(a * 1.3) * r * 0.55,
      f = e.r * (0.5 + 0.15 * Math.sin(s * 2 + o)),
      m = t.createRadialGradient(l, n, 0, l, n, f);
    (m.addColorStop(
      0,
      o % 2 ? `rgba(170,120,255,${0.22 * i})` : `rgba(130,230,150,${0.18 * i})`,
    ),
      m.addColorStop(1, "rgba(120,90,200,0)"),
      (t.fillStyle = m),
      t.fillRect(l - f, n - f, f * 2, f * 2));
  }
  t.restore();
}
const U = "'KaiTi','STKaiti','Noto Serif SC','SimSun',serif",
  lt = "'Microsoft YaHei','PingFang SC','Noto Sans SC',sans-serif";
function Ne(t) {
  const e = t.ctx,
    { VW: s, VH: i, time: o } = t,
    a = t.player;
  (e.setTransform(1, 0, 0, 1, 0, 0),
    (e.fillStyle = "#000"),
    e.fillRect(0, 0, t.cv.width, t.cv.height),
    e.setTransform(t.scale, 0, 0, t.scale, t.ox, t.oy),
    e.save(),
    e.beginPath(),
    e.rect(0, 0, s, i),
    e.clip());
  const r = (h) => Math.round(h * t.scale) / t.scale,
    l = r(G(t.cam.x + t.cam.sx, 0, V * b - s)),
    n = r(G(t.cam.y + t.cam.sy, 0, N * b - i)),
    f = l - 80,
    m = l + s + 80,
    d = n - 260,
    x = n + i + 80,
    g = (h, T) => h > f && h < m && T > d && T < x,
    u = [];
  (we(e, t.bg, l, n, s, i, o, N * b - i),
    e.save(),
    e.translate(-l, -n),
    (e.globalAlpha = 0.9),
    e.drawImage(t.terrain.ao, l / 4, n / 4, s / 4, i / 4, l, n, s, i),
    (e.globalAlpha = 1));
  for (const h of t.props) g(h.x, h.y);
  t.goal && hkDrawGoal(e, t);
  for (const h of st)
    g(h.x, h.y) &&
      h.kind === "vine" &&
      (De(e, h.x, h.y, h.len, h.seed, o),
      h.seed % 4 < 1.4 && u.push([h.x, h.y + h.len, 70, 0.5]));
  e.drawImage(t.terrain.canvas, l, n, s, i, l, n, s, i);
  const p = et;
  if (
    (Ie(
      e,
      p.x0 * b,
      (p.x1 + 1) * b,
      p.row * b,
      t.bridge.g,
      t.bridge.fromRight,
      o,
    ),
    !t.wall.broken)
  ) {
    const h = t.wallBox();
    $e(e, h.x, h.y, h.w, h.h, t.wall.hp, t.wall.shake, o);
  }
  for (const h of ["R", "L"]) {
    const T = h === "R" ? B.gateR : B.gateL;
    He(e, T.x * b, T.y0 * b, (T.y1 + 1) * b, t.gateAnim[h], o);
  }
  for (const [h, T] of t.qblocks) {
    const S = h % V,
      H = Math.floor(h / V);
    if (!g(S * b, H * b)) continue;
    const j = T.bump > 0 ? -Math.sin((T.bump / 0.2) * Math.PI) * 9 : 0;
    (Le(e, S * b, H * b + j, T.left <= 0, o),
      T.left > 0 && u.push([S * b + 16, H * b + 16, 110, 0.6]));
  }
  for (const h of st)
    g(h.x, h.y) &&
      (h.kind === "fern"
        ? Ee(e, h.x, h.y, h.len, h.seed, o)
        : h.kind === "shroom" &&
          (Fe(e, h.x, h.y, h.len, h.seed, o),
          u.push([h.x, h.y - h.len, 85, 0.55])));
  for (const h of t.props)
    g(h.x, h.y) &&
      (h.type === "lamp"
        ? (Be(e, h.x, h.y, o, h.lit), u.push([h.x + 16, h.y - 84, 330, 0.95]))
        : h.type === "tablet"
          ? (qe(e, h.x, h.y, o), u.push([h.x, h.y - 26, 110, 0.6]))
          : h.type === "bounce"
            ? (Re(e, h.x, h.y, h.squash), u.push([h.x, h.y - 26, 130, 0.6]))
            : h.type === "bulb"
              ? (Ae(e, h.x, h.y, o, h.on, Math.max(0, h.hitT)),
                u.push([h.x, h.y - 50, 150, 0.8]))
              : h.type === "pod"
                ? (Ge(e, h.x, h.y, o), u.push([h.x, h.y - 12, 70, 0.5]))
                : h.type === "weapon"
                  ? (Ye(e, h.x, h.y, h.weapon, h.taken, o),
                    h.taken || u.push([h.x, h.y - 54, 190, 0.9]))
                  : h.type === "core" &&
                    (je(e, h.x, h.y, o), u.push([h.x, h.y, 320, 1])));
  for (const h of t.coins) {
    if (!g(h.x, h.y)) continue;
    const T = h.fixed ? h.y + Math.sin(o * 2.4 + h.ph) * 3 : h.y;
    (oe(e, h.x, T, o * 4 + h.ph), u.push([h.x, T, 40, 0.35]));
  }
  for (const h of t.enemies) {
    const T = h.x + h.w / 2;
    if (!g(T, h.y)) continue;
    const S = h.flash > 0;
    h.type === "crawler"
      ? Pe(e, T, h.y + h.h, h.dir, h.t, S)
      : h.type === "floater"
        ? (We(e, T, h.y + h.h / 2, h.t, h.charge, S),
          u.push([T, h.y + h.h / 2, 130, 0.6]))
        : h.type === "piranha" &&
          ze(e, h.bx, h.by, h.px, h.py, h.ang, h.open, h.t, S);
  }
  const y = t.boss;
  if (y && y.isBrute) {
    if (!y.gone) hkDrawBrute(e, t, y);
  } else if (!y.gone && g(y.x, y.y)) {
    const h = y.phase === 2;
    for (const S of y.hazards)
      (Ke(e, S, y.floor, o, h),
        S.kind !== "thorn" &&
          u.push([S.x, S.kind === "wave" ? y.floor - 30 : S.y, 170, 0.8]));
    for (const S of y.ghosts)
      jt(e, {
        x: S.x,
        y: S.y,
        facing: S.facing,
        pose: S.pose,
        phase: y.phase,
        t: o,
        legT: 0,
        hasBlade: !0,
        tint: h ? "#ff9ac0" : "#c8ffe4",
        alpha: (S.life / 0.28) * 0.32,
      });
    const T = y.dissolve > 0 ? Math.max(0, 1 - y.dissolve / 2.4) : 1;
    (jt(e, {
      x: y.x,
      y: y.y,
      facing: y.facing,
      pose: y.pose,
      phase: y.phase,
      t: o,
      legT: y.legT,
      hasBlade: y.hasBlade,
      tint: y.flash > 0 ? "#ffffff" : void 0,
      alpha: T,
    }),
      y.tele && Ve(e, y.tele, y, h, o),
      u.push([y.x, y.y - 90, 420, 0.9 * T]));
  }
  for (const h of t.parts)
    h.kind === "ghost" &&
      ((e.globalAlpha = (h.life / h.max) * 0.35),
      Yt(e, {
        x: h.x,
        y: h.y,
        facing: h.data.facing,
        anim: "dash",
        t: 0,
        phase: h.data.phase,
        atk: null,
        land: 0,
        white: !0,
      }),
      (e.globalAlpha = 1));
  ((a.inv > 0 && !a.dead && Math.floor(o * 18) % 2 === 0) ||
    Yt(e, {
      x: a.cx,
      y: a.feet,
      facing: a.facing,
      anim: a.anim(),
      t: o,
      phase: a.runPhase,
      atk: a.atk,
      land: a.landT,
      white: a.flashT > 0,
    }),
    u.push([a.cx, a.cy - 6, 360, 1]));
  for (const h of t.clouds) (Ue(e, h, o), u.push([h.x, h.y, 200, 0.5]));
  for (const h of t.shots)
    h.kind === "shell"
      ? (ae(e, h.x, h.y, h.rot), u.push([h.x, h.y, 130, 0.7]))
      : h.kind === "puff"
        ? (le(e, h.x, h.y, 9), u.push([h.x, h.y, 110, 0.6]))
        : h.friendly
          ? (R(e, h.x, h.y, 30, "255,160,70", 0.7),
            (e.fillStyle = "#fff3c8"),
            e.beginPath(),
            e.arc(h.x, h.y, 5.5, 0, P),
            e.fill(),
            (e.strokeStyle = "#ff8a3a"),
            (e.lineWidth = 2.5),
            e.stroke(),
            u.push([h.x, h.y, 150, 0.8]))
          : (R(e, h.x, h.y, 26, "255,190,130", 0.6),
            (e.fillStyle = "#ffe9cf"),
            e.beginPath(),
            e.arc(h.x, h.y, 5 + Math.sin(o * 20) * 0.8, 0, P),
            e.fill(),
            (e.strokeStyle = "#b0563f"),
            (e.lineWidth = 2),
            e.stroke(),
            u.push([h.x, h.y, 90, 0.6]));
  for (const h of st) {
    if (h.kind !== "grass" || !g(h.x, h.y)) continue;
    let T = 0;
    const S = h.x - a.cx;
    (Math.abs(S) < 34 &&
      Math.abs(a.feet - h.y) < 26 &&
      (T = Math.sign(S || 1) * (34 - Math.abs(S)) * 0.4),
      Oe(e, h.x, h.y, h.len, h.seed, o, T));
  }
  if ((Je(e, t), t.wall.cover > 0)) {
    const h = rt;
    ((e.globalAlpha = t.wall.cover),
      (e.fillStyle = "#07161a"),
      e.beginPath(),
      e.roundRect(
        (h.wallX1 + 1) * b - 6,
        h.y0 * b,
        (h.x1 - h.wallX1) * b,
        (h.y1 - h.y0) * b,
        18,
      ),
      e.fill(),
      (e.globalAlpha = 1));
  }
  if (t.prompt && !t.dialog) {
    const h = t.prompt,
      T = 0.75 + Math.sin(o * 4) * 0.2;
    ((e.font = `22px ${U}`),
      (e.textAlign = "center"),
      (e.textBaseline = "middle"),
      (e.shadowColor = "#000"),
      (e.shadowBlur = 8),
      (e.fillStyle = `rgba(235,255,240,${T})`),
      e.fillText(h.text, h.x, h.y + Math.sin(o * 2) * 3),
      (e.shadowBlur = 0));
  }
  e.restore();
  const k = t.lightCtx,
    v = t.lightCv.width,
    w = t.lightCv.height;
  ((k.globalCompositeOperation = "source-over"), k.clearRect(0, 0, v, w));
  const c = t.bloom;
  ((k.fillStyle = `rgba(${Math.round(1 + 30 * c)},${Math.round(8 - 5 * c)},${Math.round(11 + 9 * c)},0.5)`),
    k.fillRect(0, 0, v, w),
    (k.globalCompositeOperation = "destination-out"));
  for (const [h, T, S, H] of u) {
    const j = (h - l) / 2,
      C = (T - n) / 2,
      O = S / 2;
    if (j < -O || j > v + O || C < -O || C > w + O) continue;
    const Q = k.createRadialGradient(j, C, 0, j, C, O);
    (Q.addColorStop(0, `rgba(0,0,0,${H})`),
      Q.addColorStop(0.5, `rgba(0,0,0,${H * 0.5})`),
      Q.addColorStop(1, "rgba(0,0,0,0)"),
      (k.fillStyle = Q),
      k.fillRect(j - O, C - O, O * 2, O * 2));
  }
  if (
    (e.drawImage(t.lightCv, 0, 0, s, i),
    Te(e, t.bg, l, n, s, i, o),
    t.hurtFlash > 0)
  ) {
    const h = t.hurtFlash / 0.35,
      T = e.createRadialGradient(
        s / 2,
        i / 2,
        i * 0.25,
        s / 2,
        i / 2,
        s * 0.65,
      );
    (T.addColorStop(0, "rgba(0,0,0,0)"),
      T.addColorStop(1, `rgba(140,10,20,${0.55 * h})`),
      (e.fillStyle = T),
      e.fillRect(0, 0, s, i));
  }
  if ((t.hud && Qe(e, t), t.trans)) {
    const h = t.trans.t / t.trans.dur;
    ((e.fillStyle = `rgba(0,0,0,${G(1 - Math.abs(h - 0.5) * 2, 0, 1) ** 0.6})`),
      e.fillRect(0, 0, s, i));
  }
  (t.started || _e(e, t), e.restore());
}
function Je(t, e) {
  const s = e.player;
  for (const i of e.parts) {
    const o = i.life / i.max;
    if (i.kind === "dot")
      ((t.globalAlpha = o),
        (t.fillStyle = i.color),
        t.beginPath(),
        t.arc(i.x, i.y, i.size * (0.4 + o * 0.6), 0, P),
        t.fill());
    else if (i.kind === "glow") {
      const a = Math.min(1, o * 2) * Math.min(1, (1 - o) * 8 + 0.2);
      ((t.globalAlpha = a), (t.globalCompositeOperation = "lighter"));
      const r = i.size * 3,
        l = t.createRadialGradient(i.x, i.y, 0, i.x, i.y, r);
      (l.addColorStop(0, i.color),
        l.addColorStop(0.3, i.color),
        l.addColorStop(1, "rgba(0,0,0,0)"),
        (t.fillStyle = l),
        t.fillRect(i.x - r, i.y - r, r * 2, r * 2),
        (t.globalCompositeOperation = "source-over"));
    } else if (i.kind === "leaf")
      ((t.globalAlpha = Math.min(1, o * 2)),
        (t.fillStyle = i.color),
        t.beginPath(),
        t.ellipse(i.x, i.y, i.size, i.size * 0.45, i.rot, 0, P),
        t.fill());
    else if (i.kind === "debris")
      ((t.globalAlpha = Math.min(1, o * 3)),
        t.save(),
        t.translate(i.x, i.y),
        t.rotate(i.rot),
        (t.fillStyle = i.color),
        (t.strokeStyle = "#3f8f7a"),
        (t.lineWidth = 1),
        t.beginPath(),
        t.moveTo(-i.size, -i.size * 0.6),
        t.lineTo(i.size * 0.8, -i.size * 0.8),
        t.lineTo(i.size, i.size * 0.5),
        t.lineTo(-i.size * 0.5, i.size * 0.9),
        t.closePath(),
        t.fill(),
        t.stroke(),
        t.restore());
    else if (i.kind === "ring")
      ((t.globalAlpha = o),
        (t.strokeStyle = i.color),
        (t.lineWidth = 3 * o + 0.5),
        t.beginPath(),
        t.arc(i.x, i.y, i.size * (1 - o * o) + 4, 0, P),
        t.stroke());
    else if (i.kind === "num") {
      const a = i.data,
        r = Math.min(1, (1 - o) / 0.12),
        l =
          (a.style === "big" ? 34 : a.style === "dot" ? 17 : 24) *
          (0.6 + 0.4 * r) *
          (a.style === "big" ? 1 + (1 - r) * 0.5 : 1);
      ((t.globalAlpha = Math.min(1, o * 3)),
        (t.font = `bold ${l}px Georgia, 'Times New Roman', serif`),
        (t.textAlign = "center"),
        (t.textBaseline = "middle"),
        (t.lineJoin = "round"),
        (t.lineWidth = a.style === "big" ? 6 : 4.5),
        (t.strokeStyle = "#06090d"),
        t.strokeText(a.text, i.x, i.y),
        (t.fillStyle =
          a.style === "big"
            ? "#ffd86a"
            : a.style === "dot"
              ? "#c9a6ff"
              : "#ffffff"),
        t.fillText(a.text, i.x, i.y));
    } else if (i.kind === "bslash") {
      const a = i.data,
        r = e.boss;
      (t.save(),
        t.translate(a.follow ? r.x : i.x, a.follow ? r.y - 60 : i.y),
        t.scale(a.scale, a.scale),
        Tt(t, 0, 0, a.rot, a.flip, 1 - o, !a.pink),
        t.restore());
    } else if (i.kind === "slash") {
      const a = i.data,
        r = 1 - o,
        l = a.combo === 3;
      a.dir === "up"
        ? Tt(t, s.cx, s.y + 6, -Math.PI / 2, 1, r, l)
        : a.dir === "down"
          ? Tt(t, s.cx, s.feet - 10, Math.PI / 2, 1, r, l)
          : Tt(
              t,
              s.cx + a.facing * 2,
              s.cy - 4,
              a.combo === 2 ? -0.25 : 0.2,
              a.facing,
              r,
              l,
            );
    }
    t.globalAlpha = 1;
  }
}
function Ut(t, e, s, i, o) {
  // 生命格：竖版小苔灯（亮 = 还有血）
  (t.save(),
    t.translate(e, s),
    i &&
      ((t.shadowColor = "rgba(255,196,120,0.85)"), (t.shadowBlur = 9 + o * 7)),
    (t.lineJoin = "round"),
    (t.lineCap = "round"),
    // 灯罩
    t.beginPath(),
    t.roundRect(-4.6, -6.6, 9.2, 15.4, 3),
    (t.fillStyle = i ? "rgba(255,190,110,0.55)" : "rgba(10,22,24,0.72)"),
    t.fill(),
    (t.strokeStyle = i ? "#e8c884" : "rgba(150,200,190,0.45)"),
    (t.lineWidth = 1.6),
    t.stroke(),
    // 顶盖 + 底托
    t.beginPath(),
    (t.moveTo(-6, -6.6), t.lineTo(6, -6.6), t.moveTo(-5.2, 8.8), t.lineTo(5.2, 8.8)),
    t.stroke(),
    // 灯芯
    t.beginPath(),
    (t.moveTo(0, -2.2),
      t.bezierCurveTo(2.6, -0.4, 2.6, 3.4, 0, 4.2),
      t.bezierCurveTo(-2.6, 3.4, -2.6, -0.4, 0, -2.2),
      t.closePath()),
    (t.fillStyle = i ? "#fff6dc" : "rgba(150,200,190,0.3)"),
    t.fill(),
    (t.shadowBlur = 0),
    t.restore());
}
function Nt(t, e, s) {
  const i = [];
  let o = "";
  for (const a of e)
    (t.measureText(o + a).width > s && o && (i.push(o), (o = "")), (o += a));
  return (o && i.push(o), i);
}
function Qe(t, e) {
  const { VW: s, VH: i, time: o } = e,
    a = e.player;
  (t.save(),
    t.translate(54, 56),
    (t.shadowColor = "rgba(255,120,110,0.6)"),
    (t.shadowBlur = 14),
    t.beginPath(),
    t.arc(0, 0, 24, 0, P),
    (t.fillStyle = "#3a2418"),
    t.fill(),
    (t.shadowBlur = 0),
    (t.lineWidth = 2.5),
    (t.strokeStyle = "#e8c884"),
    t.stroke(),
    t.beginPath(),
    t.arc(0, 0, 29, 0, P),
    (t.strokeStyle = "rgba(232,200,132,0.35)"),
    (t.lineWidth = 1),
    t.stroke(),
    // 苔灯纹章
    (t.strokeStyle = "#e8c884"),
    (t.lineWidth = 1.8),
    (t.lineJoin = "round"),
    (t.lineCap = "round"),
    t.beginPath(),
    t.roundRect(-8.4, -8, 16.8, 20, 5),
    (t.fillStyle = "rgba(255,190,110,0.12)"),
    t.fill(),
    t.stroke(),
    t.beginPath(),
    (t.moveTo(-10.6, -8), t.lineTo(10.6, -8)),
    t.stroke(),
    t.beginPath(),
    (t.moveTo(-9, 12), t.lineTo(9, 12)),
    t.stroke(),
    t.beginPath(),
    (t.moveTo(0, -3.6),
      t.bezierCurveTo(5.2, -0.6, 5.2, 5.8, 0, 7.4),
      t.bezierCurveTo(-5.2, 5.8, -5.2, -0.6, 0, -3.6),
      t.closePath()),
    (t.shadowColor = "#ffc478"),
    (t.shadowBlur = 16),
    (t.fillStyle = "#ffcf86"),
    t.fill(),
    (t.shadowBlur = 0),
    t.restore());
  const r = a.maxHp / 10;
  for (let d = 0; d < 10; d++) {
    const x = G((a.hp - d * r) / r, 0, 1),
      g = 108 + d * 32;
    (Ut(t, g, 48, !1, 0),
      x > 0 &&
        (t.save(),
        x < 1 && (t.beginPath(), t.rect(g - 16, 28, 32 * x, 36), t.clip()),
        Ut(
          t,
          g,
          48,
          !0,
          Math.ceil(a.hp / r) - 1 === d ? Math.sin(o * 4) * 0.5 + 0.5 : 0,
        ),
        t.restore()));
  }
  ((t.font = `15px ${lt}`),
    (t.textAlign = "left"),
    (t.textBaseline = "middle"),
    (t.shadowColor = "#000"),
    (t.shadowBlur = 6),
    (t.fillStyle = "rgba(243,234,216,0.9)"),
    t.fillText(`${Math.max(0, a.hp)} / ${a.maxHp}`, 108 + 10 * 32, 50),
    (t.shadowBlur = 0),
    oe(t, 104, 82, o * 3),
    (t.font = `22px ${U}`),
    (t.textAlign = "left"),
    (t.textBaseline = "middle"),
    (t.shadowColor = "#000"),
    (t.shadowBlur = 6),
    (t.fillStyle = "#f3ead8"),
    t.fillText(String(a.coins), 120, 83),
    (t.shadowBlur = 0));
  const l = a.subs[a.sub];
  (t.save(),
    t.translate(54, 122),
    t.beginPath(),
    t.arc(0, 0, 21, 0, P),
    (t.fillStyle = "rgba(4,14,17,0.75)"),
    t.fill(),
    (t.strokeStyle = "rgba(243,234,216,0.7)"),
    (t.lineWidth = 1.5),
    t.stroke(),
    re(t, l, 0, 0, 11, o),
    a.fireCd > 0 &&
      ((t.fillStyle = "rgba(0,0,0,0.5)"),
      t.beginPath(),
      t.moveTo(0, 0),
      t.arc(
        0,
        0,
        21,
        -Math.PI / 2,
        -Math.PI / 2 + P * G(a.fireCd / vt[l].cd, 0, 1),
      ),
      t.closePath(),
      t.fill()),
    t.restore(),
    (t.font = `15px ${lt}`),
    (t.textAlign = "left"),
    (t.shadowColor = "#000"),
    (t.shadowBlur = 6),
    (t.fillStyle = "rgba(235,245,238,0.9)"),
    t.fillText(
      `K · ${vt[l].name}${a.subs.length > 1 ? "　Q 切换" : ""}`,
      84,
      123,
    ),
    (t.shadowBlur = 0));
  for (let d = 0; d < 4; d++) {
    const x = s - 150 + d * 30;
    (t.save(),
      t.translate(x, 50),
      t.rotate(Math.PI / 4),
      t.beginPath(),
      t.rect(-8, -8, 16, 16),
      d < a.artifacts.length
        ? ((t.shadowColor = "#b8ffe0"),
          (t.shadowBlur = 12),
          (t.fillStyle = "#8ff0c0"),
          t.fill())
        : ((t.fillStyle = "rgba(4,14,17,0.6)"), t.fill()),
      (t.shadowBlur = 0),
      (t.strokeStyle = "rgba(243,234,216,0.7)"),
      (t.lineWidth = 1.4),
      t.stroke(),
      t.restore());
  }
  hkWeather(t, o, s, i, e.theme);
  const n = e.boss;
  if (n.active && !n.gone) {
    const d = Math.min(640, s - 240),
      x = (s - d) / 2,
      g = i - 64,
      u = n.phase === 2;
    (t.save(),
      (t.globalAlpha = 1 - e.letter),
      (t.textAlign = "center"),
      (t.textBaseline = "middle"),
      (t.font = `22px ${U}`),
      (t.shadowColor = "#000"),
      (t.shadowBlur = 8),
      (t.fillStyle = "#f3f0e2"),
      t.fillText(n.title || "藤 冠 巨 螳", s / 2, g - 18),
      (t.shadowBlur = 0),
      (t.fillStyle = "rgba(3,10,12,0.8)"),
      t.fillRect(x, g, d, 9));
    const p = t.createLinearGradient(x, 0, x + d, 0);
    (p.addColorStop(0, u ? "#ff5f9a" : "#8ff0c0"),
      p.addColorStop(1, u ? "#ffd0e0" : "#f3f0e2"),
      (t.fillStyle = p),
      t.fillRect(x, g, d * G(n.hp / n.maxHp, 0, 1), 9),
      (t.strokeStyle = "rgba(243,240,226,0.8)"),
      (t.lineWidth = 1.2),
      t.strokeRect(x - 0.5, g - 0.5, d + 1, 10),
      t.beginPath(),
      t.moveTo(x + d / 2, g - 3),
      t.lineTo(x + d / 2, g + 12),
      t.stroke(),
      t.restore());
  }
  if (
    (e.letter > 0.01 &&
      ((t.fillStyle = "#000"),
      t.fillRect(0, 0, s, 74 * e.letter),
      t.fillRect(0, i - 74 * e.letter, s, 74 * e.letter)),
    e.whiteFlash > 0 &&
      ((t.fillStyle = `rgba(255,255,255,${G(e.whiteFlash, 0, 0.9) * (window.__A11Y_FLASH__ ?? 1)})`),
      t.fillRect(0, 0, s, i)),
    e.say)
  ) {
    const d = e.say,
      x = Math.min(860, s - 120),
      g = (s - x) / 2,
      u = 150,
      p = 96,
      y = d.who === "守夜人";
    (t.save(),
      (t.fillStyle = "rgba(3,12,15,0.9)"),
      t.beginPath(),
      t.roundRect(g, p, x, u, 6),
      t.fill(),
      (t.strokeStyle = y ? "rgba(255,170,160,0.8)" : "rgba(200,240,225,0.75)"),
      (t.lineWidth = 1.5),
      t.stroke(),
      (t.textAlign = "left"),
      (t.textBaseline = "top"),
      (t.font = `22px ${U}`),
      (t.fillStyle = y ? "#ff9a8f" : n.phase === 2 ? "#ff9ac0" : "#a9f2d8"),
      t.fillText(d.who, g + 34, p + 22),
      (t.font = `25px ${U}`),
      (t.fillStyle = "#eef4ea"));
    const k = d.text.slice(0, Math.floor(d.t * 34));
    (Nt(t, d.text, x - 68).reduce((v, w, c) => {
      const h = k.slice(v, v + w.length);
      return (h && t.fillText(h, g + 34, p + 60 + c * 36), v + w.length);
    }, 0),
      k.length >= d.text.length &&
        ((t.fillStyle = `rgba(200,240,225,${0.5 + Math.sin(o * 5) * 0.4})`),
        t.beginPath(),
        t.moveTo(g + x - 40, p + u - 28),
        t.lineTo(g + x - 28, p + u - 28),
        t.lineTo(g + x - 34, p + u - 19),
        t.closePath(),
        t.fill()),
      t.restore());
  }
  const f = e.banner,
    m = f.big ? 4.2 : 3;
  if (f.t < m) {
    const d = G(Math.min(f.t / 0.7, (m - f.t) / 0.9), 0, 1),
      x = i * (f.big ? 0.3 : 0.24),
      g = f.big ? 76 : 46;
    (t.save(),
      (t.globalAlpha = d),
      (t.textAlign = "center"),
      (t.textBaseline = "middle"),
      (t.shadowColor = "rgba(0,0,0,0.9)"),
      (t.shadowBlur = 18),
      (t.fillStyle = "#f3f0e2"));
    // 长关卡名自动缩字号，避免压到右侧按键提示
    let fs = g;
    let lsp = g * 0.3;
    const measure = () => t.measureText(f.text).width + f.text.length * lsp;
    t.font = `${fs}px ${U}`;
    for (let guard = 0; guard < 14; guard++) {
      try {
        t.letterSpacing = `${lsp}px`;
      } catch {}
      if (measure() <= s * 0.78 || fs <= 20) break;
      fs -= 4;
      lsp = fs * 0.3;
      t.font = `${fs}px ${U}`;
    }
    t.fillText(f.text, s / 2 + fs * 0.15, x);
    try {
      t.letterSpacing = "6px";
    } catch {}
    ((t.font = `20px ${U}`),
      (t.fillStyle = "rgba(200,235,220,0.9)"),
      t.fillText(f.sub, s / 2 + 3, x + g * 0.82));
    try {
      t.letterSpacing = "0px";
    } catch {}
    const u = (f.big ? 250 : 170) * (0.6 + 0.4 * Math.min(1, f.t / 1.2));
    ((t.strokeStyle = "rgba(243,240,226,0.8)"), (t.lineWidth = 1.5));
    for (const p of [x - g * 0.72, x + g * 1.22])
      (t.beginPath(),
        t.moveTo(s / 2 - u, p),
        t.lineTo(s / 2 - 14, p),
        t.moveTo(s / 2 + 14, p),
        t.lineTo(s / 2 + u, p),
        t.stroke(),
        t.beginPath(),
        t.moveTo(s / 2, p - 6),
        t.lineTo(s / 2 + 7, p),
        t.lineTo(s / 2, p + 6),
        t.lineTo(s / 2 - 7, p),
        t.closePath(),
        t.stroke());
    t.restore();
  }
  if (
    (e.toast.t > 0 &&
      (t.save(),
      (t.globalAlpha = G(e.toast.t / 0.5, 0, 1)),
      (t.font = `24px ${U}`),
      (t.textAlign = "center"),
      (t.textBaseline = "middle"),
      (t.shadowColor = "#000"),
      (t.shadowBlur = 10),
      (t.fillStyle = "#e9fff2"),
      t.fillText(e.toast.text, s / 2, i - 120),
      t.restore()),
    e.started && e.showKeys && e.letter < 0.5)
  ) {
    const d = [
      ["A / D", "移动"],
      ["W / 空格", "跳跃 · 二段跳 · 蹬墙跳"],
      ["J", "锤击（↑ 上劈 / 空中 ↓ 下劈）"],
      ["K", "副武器"],
      ...(a.subs.length > 1 ? [["Q", "切换副武器"]] : []),
      ["L / I", "冲刺（无敌）"],
      ["↑", "歇息 · 阅读"],
      ["S / ↓", "穿下薄平台"],
      ["F", "全屏"],
      ["H", "隐藏按键提示"],
      ["U", "进「碎章工坊」自己造关卡"],
    ];
    (t.save(),
      (t.globalAlpha = (1 - e.letter * 2) * 0.85),
      (t.textBaseline = "middle"),
      (t.shadowColor = "#000"),
      (t.shadowBlur = 6),
      d.forEach(([x, g], u) => {
        const p = 88 + u * 22;
        const hot = x === "U";
        ((t.font = `bold 13px ${lt}`),
          (t.textAlign = "right"),
          (t.fillStyle = hot ? "#9df0c2" : "#ffe9a0"),
          t.fillText(x, s - 196, p),
          (t.font = `13px ${lt}`),
          (t.textAlign = "left"),
          (t.fillStyle = hot ? "#b8ffe0" : "#d6efe4"),
          t.fillText(g, s - 186, p));
      }),
      t.restore());
  } else
    e.started &&
      !e.showKeys &&
      e.letter < 0.5 &&
      (t.save(),
      (t.globalAlpha = 0.6),
      (t.font = `13px ${lt}`),
      (t.textAlign = "right"),
      (t.textBaseline = "middle"),
      (t.fillStyle = "#d6efe4"),
      (t.shadowColor = "#000"),
      (t.shadowBlur = 6),
      t.fillText("H 显示按键提示", s - 40, 88),
      t.restore());
  if (e.dialog) {
    const d = e.dialog,
      x = G(d.t / 0.25, 0, 1),
      g = Math.min(820, s - 120),
      u = (s - g) / 2,
      p = 170,
      y = i - p - 60 + (1 - x) * 16;
    (t.save(),
      (t.globalAlpha = x),
      (t.fillStyle = "rgba(3,12,15,0.86)"),
      t.beginPath(),
      t.roundRect(u, y, g, p, 6),
      t.fill(),
      (t.strokeStyle = "rgba(200,240,225,0.7)"),
      (t.lineWidth = 1.5),
      t.stroke(),
      (t.strokeStyle = "rgba(200,240,225,0.25)"),
      t.beginPath(),
      t.roundRect(u + 7, y + 7, g - 14, p - 14, 3),
      t.stroke(),
      (t.textAlign = "left"),
      (t.textBaseline = "top"),
      (t.fillStyle = "#a9f2d8"),
      (t.font = `22px ${U}`),
      t.fillText(d.title, u + 34, y + 26),
      (t.fillStyle = "#eef4ea"),
      (t.font = `24px ${U}`),
      Nt(t, d.text, g - 68).forEach((v, w) =>
        t.fillText(v, u + 34, y + 64 + w * 34),
      ),
      (t.textAlign = "right"),
      (t.font = `14px ${lt}`),
      (t.fillStyle = `rgba(200,240,225,${0.5 + Math.sin(o * 4) * 0.3})`),
      t.fillText("按 ↑ 关闭", u + g - 26, y + p - 30),
      t.restore());
  }
}
function _e(t, e) {
  const { VW: s, VH: i, time: o } = e;
  ((t.fillStyle = "rgba(0,6,8,0.62)"),
    t.fillRect(0, 0, s, i),
    t.save(),
    (t.textAlign = "center"),
    (t.textBaseline = "middle"),
    (t.shadowColor = "rgba(150,255,215,0.55)"),
    (t.shadowBlur = 30),
    (t.fillStyle = "#f3f0e2"),
    (t.font = `84px ${U}`),
    t.fillText("苍 穹 碎 章", s / 2, i * 0.3),
    (t.shadowBlur = 0),
    (t.font = `24px ${U}`),
    (t.fillStyle = "rgba(200,235,220,0.9)"),
    t.fillText("第一章 · 藤壳庭园", s / 2, i * 0.3 + 72),
    (t.strokeStyle = "rgba(243,240,226,0.6)"),
    (t.lineWidth = 1.2),
    t.beginPath(),
    t.moveTo(s / 2 - 260, i * 0.3 + 104),
    t.lineTo(s / 2 + 260, i * 0.3 + 104),
    t.stroke(),
    (t.font = `18px ${lt}`),
    (t.fillStyle = "rgba(225,240,232,0.85)"),
    (window.__TOUCH__ && window.__TOUCH__.enabled
      ? [
          "左下 ← →　移动　　右下：跳 / 锤 / 冲刺 / 副武器",
          "顶部「工坊」：自己画地图、放怪、设终点，造完直接玩",
        ]
      : [
          "A / D 或 ← / →　移动　　　W / 空格　跳跃（空中再按一次 = 二段跳）",
          "J / X　锤击三连（按住 ↑ 上劈，空中按住 ↓ 下劈并弹起）",
          "K / C　副武器　　Q　切换副武器　　L / I　冲刺（无敌）",
          "↑ / E　歇息、阅读　　S / ↓　穿下薄平台　　M　静音　　F　全屏",
          "U　进「碎章工坊」：自己画地图、放怪、设终点，造完直接玩",
        ]
    ).forEach((r, l) => t.fillText(r, s / 2, i * 0.54 + l * 30)),
    (t.font = `28px ${U}`),
    (t.fillStyle = `rgba(243,240,226,${0.55 + Math.sin(o * 3) * 0.35})`),
    t.fillText(
      window.__TOUCH__ && window.__TOUCH__.enabled
        ? "点一下屏幕开始"
        : "按任意键开始",
      s / 2,
      i * 0.86,
    ),
    (t.font = `17px ${lt}`),
    (t.fillStyle = "rgba(157,240,194,0.92)"),
    (t.shadowColor = "rgba(120,255,200,0.5)"),
    (t.shadowBlur = 12),
    t.fillText(
      window.__TOUCH__ && window.__TOUCH__.enabled
        ? "点顶部「工坊」—— 自己造关卡"
        : "按 U —— 进「碎章工坊」，自己造关卡",
      s / 2,
      i * 0.86 + 42,
    ),
    (t.font = `12px ${lt}`),
    (t.fillStyle = "rgba(200,230,220,0.45)"),
    t.fillText("角色 / 怪物 / 宝石素材：SunnyLand by ansimuz · CC0", s / 2, i - 26),
    (t.shadowBlur = 0),
    t.restore());
}
const at = {
  hammer: 10,
  finisher: 18,
  stomp: 12,
  fire: 8,
  shell: 12,
  spore: 4,
};

/* ==== HK-BRUTE-BOSS ==== */
/* 通用蛮力型 Boss：追击 → 蓄力 → 跳劈（落地冲击波）/ 冲锋，共三种体型与数值。
   素材：Legacy Collection（itch, ansimuz, 免费商用） */
const BRUTE_KINDS = {
  knight: { idle: "knightIdle", atk: "knightAttack", jump: "knightJump", scale: 2.5, boxW: 62, hp: 260, speed: 72, title: "灰 烬 骑 士", reach: 210, dmg: 2 },
  ogre: { idle: "ogreIdle", atk: "ogreAttack", jump: "ogreWalk", scale: 2.0, boxW: 86, hp: 320, speed: 60, title: "熔 心 食 人 魔", reach: 230, dmg: 2 },
  wolf: { idle: "wolfIdle", atk: "wolfRun", jump: "wolfRun", scale: 2.4, boxW: 96, hp: 220, speed: 104, title: "雪 岭 狼 王", reach: 190, dmg: 1 },
  skull: { idle: "fireskull", atk: "fireskull", jump: "fireskull", scale: 1.15, boxW: 88, hp: 190, speed: 48, title: "心 钟 残 焰", reach: 240, dmg: 1 },
};

class BruteBoss {
  constructor(kind, arena) {
    const K = (this.kindDef = BRUTE_KINDS[kind] || BRUTE_KINDS.knight);
    this.kind = kind;
    this.isBrute = true;
    this.title = K.title;
    this.maxHp = K.hp;
    this.hp = K.hp;
    this.phase = 1;
    this.floor = arena.floor * b;
    this.ax0 = arena.x0 * b + 60;
    this.ax1 = (arena.x1 + 1) * b - 60;
    this.x = (arena.x0 + 5) * b;
    this.y = this.floor;
    this.vx = 0;
    this.vy = 0;
    this.face = -1;
    this.state = "sleep";
    this.st = 0;
    this.cd = 1;
    this.count = 0;
    this.active = false;
    this.defeated = false;
    this.gone = true;
    this.dissolve = 0;
    this.flash = 0;
    this.t = 0;
    this.hitCd = 0;
  }
  box() {
    const K = this.kindDef;
    const w = K.boxW || 64;
    const h = 104;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }
  hit(g, dmg) {
    if (!this.active || this.defeated) return false;
    this.hp -= dmg;
    this.flash = 0.1;
    g.burst(this.x, this.y - 60, 10, { color: "#fff3c4", speed: 200, life: 0.4, size: 3 });
    g.shake(4);
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = "dying";
      this.st = 0;
      this.active = false;
      g.whiteFlash = 0.7;
      g.shake(18);
      g.burst(this.x, this.y - 60, 40, { color: "#ffe9a0", speed: 380, life: 1, size: 4 });
    }
    return true;
  }
  hurtPlayer(g, dmg) {
    const p = g.player;
    if (p.dead || p.inv > 0 || p.dashT > 0) return;
    p.hurt(g, dmg, this.x < p.cx ? 1 : -1);
  }
  update(g, dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dissolve > 0) this.dissolve += dt;
    const p = g.player;
    if (this.state === "sleep") {
      if (p.cx > this.x - 260 && Math.abs(p.feet - this.floor) < 120) {
        this.state = "chase";
        this.gone = false;
        this.active = true;
        g.banner = { text: this.title.replace(/ /g, ""), sub: "守 关 者", t: 0, big: true };
        g.shake(8);
      }
      return;
    }
    if (this.state === "dying") {
      if (this.st === 0) this.st = 0.001;
      this.st += dt;
      if (this.st > 1.1) {
        this.defeated = true;
        this.gone = true;
        this.active = false;
      }
      return;
    }
    if (this.state === "dead") return;
    const K = this.kindDef;
    const dx = p.cx - this.x;
    this.face = dx < 0 ? -1 : 1;
    this.cd -= dt;
    this.hitCd -= dt;
    if (this.state === "chase") {
      const spd = K.speed * (this.hp < this.maxHp * 0.4 ? 1.35 : 1);
      this.vx = Math.sign(dx) * spd;
      this.x += this.vx * dt;
      this.x = Math.max(this.ax0, Math.min(this.ax1, this.x));
      if (Math.abs(dx) < K.reach && this.cd <= 0) {
        this.count++;
        this.state = this.count % 3 === 0 ? "windCharge" : "windSlam";
        this.st = 0;
      }
      if (this.hitCd <= 0 && Math.abs(dx) < 46 && Math.abs(p.cy - this.y) < 80) {
        this.hurtPlayer(g, K.dmg);
        this.hitCd = 0.8;
      }
    } else if (this.state === "windSlam" || this.state === "windCharge") {
      this.st += dt;
      this.vx = 0;
      if (this.st > 0.42) {
        if (this.state === "windSlam") {
          this.state = "slam";
          this.vy = -520;
          this.vx = Math.sign(dx) * 150;
        } else {
          this.state = "charge";
          this.vx = Math.sign(dx) * 340;
        }
        this.st = 0;
      }
    } else if (this.state === "slam") {
      this.vy += 1800 * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      this.x = Math.max(this.ax0, Math.min(this.ax1, this.x));
      if (this.y >= this.floor) {
        this.y = this.floor;
        this.vy = 0;
        this.vx = 0;
        this.state = "recover";
        this.st = 0;
        g.shake(12);
        g.ring(this.x, this.floor - 10, 190, "#ffe9a0");
        g.burst(this.x, this.floor, 18, { color: "#e8d5a8", speed: 240, life: 0.5, size: 3 });
        if (Math.abs(p.cx - this.x) < 150 && Math.abs(p.feet - this.floor) < 40) this.hurtPlayer(g, K.dmg);
      }
    } else if (this.state === "charge") {
      this.st += dt;
      this.x += this.vx * dt;
      this.x = Math.max(this.ax0, Math.min(this.ax1, this.x));
      if (this.hitCd <= 0 && Math.abs(p.cx - this.x) < 50 && Math.abs(p.cy - this.y) < 90) {
        this.hurtPlayer(g, K.dmg);
        this.hitCd = 0.6;
      }
      if (this.st > 0.55) {
        this.state = "recover";
        this.st = 0;
      }
    } else if (this.state === "recover") {
      this.st += dt;
      this.vx = 0;
      if (this.st > 0.7) {
        this.state = "chase";
        this.cd = 1.4;
      }
    }
    if (this.y < this.floor && this.state !== "slam") this.y = this.floor;
  }
}

function hkDrawBrute(ctx, game, boss) {
  const K = boss.kindDef;
  if (!isArtReady()) return;
  let key = K.idle;
  let frame = Math.floor(boss.t * 6);
  let y = boss.y;
  if (boss.state === "windSlam" || boss.state === "windCharge") {
    key = K.atk;
    frame = Math.floor(boss.st * 20) % 4;
  } else if (boss.state === "slam") {
    key = K.jump;
    frame = 1;
  } else if (boss.state === "charge") {
    key = K.atk;
    frame = Math.floor(boss.t * 18) % 4;
  } else if (boss.state === "dying") {
    key = K.idle;
  }
  const alpha = boss.state === "dying" ? Math.max(0, 1 - boss.st / 1.1) : 1;
  ctx.save();
  if (boss.flash > 0) ctx.globalAlpha *= alpha;
  drawFrame(ctx, key, frame, boss.x, y + 2, {
    scale: K.scale,
    flip: boss.face > 0,
    tint: boss.flash > 0 ? "#ffffff" : null,
    alpha,
  });
  ctx.restore();
  if (boss.state === "dying") {
    ctx.save();
    ctx.globalAlpha = 0.5 * (1 - boss.st / 1.1);
    ctx.fillStyle = "#ffe9a0";
    ctx.beginPath();
    ctx.arc(boss.x, boss.y - 50, 30 + boss.st * 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}


/* ==== HK-WEATHER ==== */
/* 每种地形一套天气粒子：雪 / 火山灰烬 / 洞窟尘埃 / 城堡浮尘 / 林间萤火 */
function hkWeather(ctx, time, VW, VH, theme) {
  const mode = theme || "forest";
  const N = mode === "snow" ? 90 : mode === "crimson" ? 60 : mode === "cavern" ? 40 : 34;
  ctx.save();
  for (let i = 0; i < N; i++) {
    const s1 = (i * 127.1) % 97;
    const s2 = (i * 311.7) % 89;
    if (mode === "snow") {
      const x = ((s1 * 9 + time * 16 + Math.sin(time * 0.7 + i) * 14) % (VW + 60)) - 30;
      const y = ((s2 * 11 + time * (34 + (i % 6) * 9)) % (VH + 60)) - 30;
      ctx.globalAlpha = 0.28 + (i % 5) * 0.1;
      ctx.fillStyle = "#eafcff";
      ctx.fillRect(x, y, 2.2, 2.2);
    } else if (mode === "crimson") {
      const y = VH - ((s2 * 7 + time * (26 + (i % 5) * 12)) % (VH + 80));
      const x = ((s1 * 11 + Math.sin(time * 0.5 + i * 0.7) * 26) % VW);
      ctx.globalAlpha = 0.2 + (i % 4) * 0.12;
      ctx.fillStyle = i % 3 ? "#ff9a4a" : "#ffd08a";
      ctx.fillRect(x, y, 2.4, 2.4);
    } else if (mode === "cavern") {
      const x = (s1 * 13 + Math.sin(time * 0.3 + i) * 18) % VW;
      const y = (s2 * 17 + Math.cos(time * 0.22 + i * 0.6) * 12) % VH;
      ctx.globalAlpha = 0.1 + (i % 4) * 0.06;
      ctx.fillStyle = "#9df0c2";
      ctx.fillRect(x, y, 1.6, 1.6);
    } else if (mode === "castle") {
      const x = (s1 * 15 + time * 8) % VW;
      const y = (s2 * 19 + Math.sin(time * 0.4 + i) * 20) % VH;
      ctx.globalAlpha = 0.08 + (i % 3) * 0.05;
      ctx.fillStyle = "#cfe0ff";
      ctx.fillRect(x, y, 1.8, 1.8);
    } else {
      const x = (s1 * 17 + Math.sin(time * 0.6 + i) * 30) % VW;
      const y = (s2 * 23 + Math.cos(time * 0.5 + i * 1.3) * 24) % VH;
      const a = 0.12 + 0.1 * (0.5 + 0.5 * Math.sin(time * 2 + i));
      ctx.globalAlpha = a;
      ctx.fillStyle = "#c8ffe4";
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}


/* ==== HK-GRADE ==== */
/* 把「地形 / 背景」按主题调色（只染环境，不动角色与怪物） */
function hkGradeCanvas(cv, color, alpha, lighten) {
  if (!cv || cv.width <= 1) return;
  const cx = cv.getContext("2d");
  cx.save();
  if (lighten) {
    cx.globalCompositeOperation = "screen";
    cx.fillStyle = color;
    cx.globalAlpha = lighten;
    cx.fillRect(0, 0, cv.width, cv.height);
  }
  cx.globalCompositeOperation = "multiply";
  cx.globalAlpha = alpha;
  cx.fillStyle = color;
  cx.fillRect(0, 0, cv.width, cv.height);
  cx.restore();
}

function hkGradeWorld(g, theme) {
  const MAP = {
    forest: null,
    castle: { color: "#9fb6e0", alpha: 0.3 },
    crimson: { color: "#ffb070", alpha: 0.42 },
    snow: { color: "#cfe6ff", alpha: 0.34, lighten: 0.12 },
    cavern: { color: "#6f8fa8", alpha: 0.4 },
  };
  const m = MAP[theme];
  if (!m) return;
  if (g.terrain) {
    hkGradeCanvas(g.terrain.canvas, m.color, m.alpha, m.lighten);
    hkGradeCanvas(g.terrain.ao, m.color, m.alpha, 0);
  }
  if (g.bg && g.bg.layers) {
    for (const l of g.bg.layers) hkGradeCanvas(l.c, m.color, m.alpha * 0.9, m.lighten);
  }
}

class Ze {
  constructor(e, s) {
    ((this.VW = 1280),
      (this.VH = 720),
      (this.scale = 1),
      (this.ox = 0),
      (this.oy = 0),
      (this.player = new Se()),
      (this.boss = new Ce()),
      (this.enemies = []),
      (this.shots = []),
      (this.clouds = []),
      (this.coins = []),
      (this.props = []),
      (this.parts = []),
      (this.qblocks = new Map()),
      (this.bridge = { g: 0, active: !1, fromRight: !1 }),
      (this.wall = { hp: 3, shake: 0, broken: !1, cover: 1 }),
      (this.gateAnim = { R: 0, L: 1 }),
      (this.cam = { x: 0, y: 0, sx: 0, sy: 0, shake: 0, look: 0, lookT: 0 }),
      (this.camFocus = null),
      (this.arenaLock = !1),
      (this.time = 0),
      (this.hitstop = 0),
      (this.hurtFlash = 0),
      (this.whiteFlash = 0),
      (this.letter = 0),
      (this.bloom = 0),
      (this.started = !1),
      (this.showKeys = !0),
      (this.hud = !0),
      (this.trans = null),
      (this.cut = null),
      (this.say = null),
      (this.deadT = 0),
      (this.checkpoint = { x: 0, y: 0 }),
      (this.zone = ""),
      (this.banner = { text: "", sub: "", t: 99, big: !1 }),
      (this.toast = { text: "", t: 0 }),
      (this.dialog = null),
      (this.prompt = null),
      (this.fixed = !1),
      (this.cv = e),
      (this.ctx = e.getContext("2d")),
      ye(),
      (this.terrain = (s == null ? void 0 : s.terrain) ?? be()),
      (this.bg = (s == null ? void 0 : s.bg) ?? ce()),
      this.spawnAll(),
      this.resize(),
      addEventListener("resize", () => this.resize()),
      (A.onFirst = () => fe()),
      this.snapCamera());
  }
  get frozen() {
    return !!this.trans || !!this.dialog;
  }
  fixedSize(e, s, i = 720) {
    ((this.fixed = !0),
      (this.cv.width = e),
      (this.cv.height = s),
      (this.VH = i),
      (this.scale = s / i),
      (this.VW = e / this.scale),
      (this.ox = this.oy = 0),
      ([this.lightCv, this.lightCtx] = Y(this.VW / 2, this.VH / 2)));
  }
  resize() {
    if (this.fixed) return;
    const e = Math.min(devicePixelRatio || 1, 2),
      s = Math.round(innerWidth * e),
      i = Math.round(innerHeight * e);
    ((this.cv.width = s),
      (this.cv.height = i),
      (this.VH = 720),
      (this.VW = G((s / i) * 720, 960, 1760)),
      (this.scale = Math.min(s / this.VW, i / this.VH)),
      (this.ox = (s - this.VW * this.scale) / 2),
      (this.oy = (i - this.VH * this.scale) / 2),
      ([this.lightCv, this.lightCtx] = Y(this.VW / 2, this.VH / 2)));
  }
  spawnAll() {
    ((this.props = []), (this.coins = []));
    for (const e of mt)
      e.type === "player"
        ? (this.player.place(e.x, e.y), (this.checkpoint = { x: e.x, y: e.y }))
        : e.type === "coin"
          ? this.coins.push({
              x: e.x,
              y: e.y,
              vx: 0,
              vy: 0,
              fixed: !0,
              age: 1,
              ph: e.x * 0.02,
            })
          : ["lamp", "tablet", "bounce", "bulb", "pod", "weapon"].includes(
              e.type,
            ) &&
            this.props.push({
              ...e,
              squash: 0,
              on: !1,
              hitT: 0,
              lit: !1,
              dead: !1,
              taken: !1,
            });
    for (let e = 0; e < N; e++)
      for (let s = 0; s < V; s++)
        W(s, e) === ht && this.qblocks.set(e * V + s, { left: 5, bump: 0 });
    this.spawnEnemies();
  }
  spawnEnemies() {
    ((this.enemies = []), (this.shots = []), (this.clouds = []));
    for (const e of mt) {
      const s = {
        vx: 0,
        vy: 0,
        flash: 0,
        kb: 0,
        t: Math.random() * 10,
        dead: !1,
      };
      e.type === "crawler"
        ? this.enemies.push({
            ...s,
            type: "crawler",
            w: 34,
            h: 24,
            x: e.x - 17,
            y: e.y - 24,
            dir: -1,
            hp: 30,
            stomp: !0,
            loot: 3,
          })
        : e.type === "floater"
          ? this.enemies.push({
              ...s,
              type: "floater",
              w: 32,
              h: 28,
              x: e.x - 16,
              y: e.y - 14,
              hx: e.x,
              hy: e.y,
              hp: 20,
              cd: 1 + Math.random() * 2,
              charge: 0,
              stomp: !0,
              loot: 4,
            })
          : e.type === "piranha" &&
            this.enemies.push({
              ...s,
              type: "piranha",
              w: 32,
              h: 32,
              x: e.x - 16,
              y: e.y - 70,
              bx: e.x,
              by: e.y,
              px: e.x,
              py: e.y - 54,
              state: "idle",
              st: 0,
              cd: 0,
              sx: 0,
              sy: 0,
              tx: 0,
              ty: 0,
              open: 0,
              ang: -Math.PI / 2,
              hp: 40,
              stomp: !1,
              loot: 6,
            });
    }
  }
  part(e) {
    this.parts.length > 900 ||
      this.parts.push({
        kind: "dot",
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0.5,
        max: 0.5,
        size: 3,
        color: "#fff",
        grav: 0,
        rot: 0,
        vr: 0,
        ...e,
      });
  }
  burst(e, s, i, o = {}) {
    for (let a = 0; a < i; a++) {
      const r =
          o.up !== void 0
            ? -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * (1 + o.up)
            : Math.random() * P,
        l = (o.speed ?? 120) * (0.35 + Math.random() * 0.65),
        n = (o.life ?? 0.5) * (0.6 + Math.random() * 0.4);
      this.part({
        kind: o.kind ?? "dot",
        x: e,
        y: s,
        vx: Math.cos(r) * l,
        vy: Math.sin(r) * l,
        life: n,
        max: n,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.6),
        color: o.color ?? "#fff",
        grav: o.grav ?? 0,
        rot: Math.random() * P,
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }
  ring(e, s, i, o = "#fff") {
    this.part({
      kind: "ring",
      x: e,
      y: s,
      life: 0.3,
      max: 0.3,
      size: i,
      color: o,
    });
  }
  num(e, s, i, o = "hit") {
    this.part({
      kind: "num",
      x: e + (Math.random() - 0.5) * 16,
      y: s,
      vx: (Math.random() - 0.5) * 50,
      vy: o === "dot" ? -70 : -170,
      grav: o === "dot" ? 0 : 320,
      life: o === "big" ? 0.9 : 0.7,
      max: o === "big" ? 0.9 : 0.7,
      data: { text: String(i), style: o },
    });
  }
  shake(e) {
    // trauma 叠加（不是覆盖），越打越抖，封顶
    this.cam.shake = Math.min(22, Math.max(this.cam.shake, 0) + e * 0.75);
  }
  /** 每帧（含命中停顿）推进抖动：真实时间衰减 + 正弦叠加，避免逐帧随机噪点 */
  hkShakeTick(e) {
    const s = this.cam;
    if (s.shake <= 0) {
      s.sx = 0;
      s.sy = 0;
      return;
    }
    s.shake = Math.max(0, s.shake - e * 30);
    const amp = s.shake * (window.__A11Y_SHAKE__ ?? 1);
    const t = this.time * 62;
    s.sx = Math.sin(t * 1.7) * Math.sin(t * 0.31) * amp;
    s.sy = Math.sin(t * 2.3) * Math.sin(t * 0.23) * amp * 0.8;
    if (s.shake === 0) {
      s.sx = 0;
      s.sy = 0;
    }
  }
  addGhost() {
    const e = this.player;
    this.part({
      kind: "ghost",
      x: e.cx,
      y: e.feet,
      life: 0.25,
      max: 0.25,
      data: { facing: e.facing, phase: e.runPhase },
    });
  }
  addSlash(e) {
    this.part({ kind: "slash", life: 0.17, max: 0.17, data: e });
  }
  useSub(e, s, i, o) {
    if (e === "fire")
      (this.shots.push({
        friendly: !0,
        kind: "fire",
        x: s,
        y: i,
        vx: o * 520,
        vy: -60,
        r: 7,
        life: 1.8,
        bounces: 0,
      }),
        M.fire());
    else if (e === "shell") {
      if (this.shots.some((a) => a.kind === "shell")) return !1;
      (this.shots.push({
        friendly: !0,
        kind: "shell",
        x: s,
        y: i + 6,
        vx: o * 720,
        vy: 0,
        dir: o,
        back: !1,
        sp: 150,
        r: 12,
        life: 8,
        hit: new Set(),
        rot: 0,
      }),
        M.swing());
    } else
      e === "spore" &&
        (this.shots.push({
          friendly: !0,
          kind: "puff",
          x: s,
          y: i,
          vx: o * 330,
          vy: -330,
          r: 9,
          life: 1.5,
        }),
        M.spit());
    return !0;
  }
  dropCoins(e, s, i) {
    for (let o = 0; o < i; o++)
      this.coins.push({
        x: e,
        y: s,
        vx: (Math.random() - 0.5) * 320,
        vy: -260 - Math.random() * 240,
        fixed: !1,
        age: 0,
        ph: Math.random() * 6,
      });
  }
  hitQ(e, s) {
    const i = this.qblocks.get(s * V + e);
    !i ||
      i.left <= 0 ||
      i.bump > 0.05 ||
      (i.left--,
      (i.bump = 0.2),
      M.block(),
      this.coins.push({
        x: (e + 0.5) * b,
        y: s * b - 10,
        vx: (Math.random() - 0.5) * 120,
        vy: -430,
        fixed: !1,
        age: 0,
        ph: 0,
      }),
      this.burst((e + 0.5) * b, s * b, 6, {
        color: "#ffe9a0",
        speed: 120,
        life: 0.4,
        size: 2.5,
        up: 0.2,
      }),
      i.left <= 0 && pt(e, s, se));
  }
  hazard() {
    if (this.trans || this.player.dead) return;
    const e = this.player;
    if (
      ((e.hp -= 1),
      this.shake(8),
      (this.hurtFlash = 0.35),
      M.hurt(),
      this.burst(e.cx, e.cy, 14, {
        color: "#fff",
        speed: 220,
        life: 0.45,
        size: 3,
      }),
      e.hp <= 0)
    ) {
      this.die();
      return;
    }
    ((e.inv = 1.6),
      (e.atk = null),
      (e.dashT = 0),
      (this.trans = {
        t: 0,
        dur: 0.7,
        done: !1,
        action: () => {
          ((e.x = e.safeX), (e.y = e.safeY), (e.vx = e.vy = 0));
        },
      }));
  }
  die() {
    const e = this.player;
    e.dead ||
      ((e.dead = !0),
      (e.hp = 0),
      (e.vy = -420),
      (e.atk = null),
      (e.dashT = 0),
      (this.deadT = 1.1),
      (this.hitstop = 0.25),
      this.shake(14),
      this.burst(e.cx, e.cy, 30, {
        color: "#fff",
        speed: 320,
        life: 0.8,
        size: 3.5,
      }),
      this.ring(e.cx, e.cy, 140));
  }
  respawn() {
    const e = this.player;
    ((e.dead = !1),
      (e.hp = e.maxHp),
      (e.inv = 1),
      e.place(this.checkpoint.x, this.checkpoint.y),
      this.spawnEnemies(),
      this.boss.defeated ||
        (this.boss.reset(),
        xt(B.gateR, !1),
        (this.arenaLock = !1),
        (this.bloom = 0)),
      (this.cut = null),
      (this.say = null),
      (this.camFocus = null),
      (this.toast = { text: "在苔灯旁醒来 · 没有任何损失", t: 3 }));
  }
  hitEnemy(e, s, i, o = "hit") {
    if (e.dead) return;
    ((e.hp -= s), (e.flash = 0.13));
    const a = e.x + e.w / 2,
      r = e.y + e.h / 2;
    (this.num(
      a,
      e.y - 8,
      s,
      o === "dot" ? "dot" : s >= at.finisher ? "big" : "hit",
    ),
      o !== "dot" &&
        (e.type === "crawler"
          ? ((e.vx = i * 190), (e.vy = -150), (e.kb = 0.22))
          : e.type === "floater"
            ? ((e.vx += i * 330), (e.vy += o === "stomp" ? 260 : -90))
            : e.type === "piranha" && (e.px += i * 10),
        this.burst(a, r, 8, { color: "#fff", speed: 260, life: 0.3, size: 3 }),
        this.burst(a, r, 5, {
          color: "#7fd6a0",
          speed: 160,
          life: 0.6,
          size: 4,
          grav: 600,
          kind: "leaf",
        }),
        this.ring(a, r, 46),
        o === "stomp" ? M.stomp() : M.hit()),
      e.hp <= 0 &&
        ((e.dead = !0),
        M.kill(),
        (this.hitstop = Math.max(this.hitstop, 0.09)),
        this.shake(7),
        this.burst(a, r, 16, {
          color: "#ffe9c4",
          speed: 280,
          life: 0.7,
          size: 4,
          kind: "glow",
        }),
        this.burst(a, r, 12, {
          color: "#3f9468",
          speed: 220,
          life: 0.9,
          size: 5,
          grav: 700,
          kind: "leaf",
        }),
        this.ring(a, r, 90, "#ffe9c4"),
        this.dropCoins(a, r, e.loot)));
  }
  strike(e, s, i, o, a = "hit") {
    s = s * (this.player.dmgMul || 1);
    let r = !1;
    for (const n of this.enemies)
      n.dead ||
        (o != null && o.has(n)) ||
        !X(e, n) ||
        (o == null || o.add(n),
        this.hitEnemy(
          n,
          s,
          i || Math.sign(n.x + n.w / 2 - (e.x + e.w / 2)) || 1,
          a,
        ),
        (r = !0));
    const l = this.boss;
    return (
      l.active &&
        !(o != null && o.has(l)) &&
        X(e, l.box()) &&
        l.hit(this, s, i, a === "dot") &&
        (o == null || o.add(l), (r = !0)),
      r
    );
  }
  strikeProps(e, s) {
    let i = !1;
    for (const o of this.props)
      if (!(o.dead || (s != null && s.has(o)))) {
        if (
          o.type === "pod" &&
          X(e, { x: o.x - 14, y: o.y - 28, w: 28, h: 28 })
        )
          (s == null || s.add(o), this.breakPod(o), (i = !0));
        else if (
          o.type === "bulb" &&
          X(e, { x: o.x - 16, y: o.y - 70, w: 32, h: 40 })
        ) {
          if (o.on && !s) continue;
          (s == null || s.add(o), o.on || (i = !0), this.activateBulb(o));
        }
      }
    return i;
  }
  activateBulb(e) {
    if (
      ((e.hitT = 0.4),
      this.burst(e.x, e.y - 50, 10, {
        color: "#b8ffe0",
        speed: 160,
        life: 0.6,
        size: 3,
        kind: "glow",
      }),
      !this.bridge.active)
    ) {
      ((this.bridge.active = !0), (this.bridge.fromRight = e.side > 0));
      for (const s of this.props) s.type === "bulb" && (s.on = !0);
      (M.grow(), (this.toast = { text: "藤蔓苏醒，向对岸伸展", t: 2.6 }));
    }
  }
  breakPod(e) {
    ((e.dead = !0),
      M.pop(),
      this.burst(e.x, e.y - 12, 14, {
        color: "#ffe6ae",
        speed: 200,
        life: 0.7,
        size: 3.5,
        kind: "glow",
      }),
      this.burst(e.x, e.y - 12, 6, {
        color: "#6f9a6a",
        speed: 180,
        life: 0.8,
        size: 5,
        grav: 700,
        kind: "leaf",
      }),
      this.dropCoins(e.x, e.y - 14, 2));
  }
  wallBox() {
    const e = rt;
    return {
      x: e.wallX0 * b,
      y: e.wallY0 * b,
      w: (e.wallX1 - e.wallX0 + 1) * b,
      h: (e.wallY1 - e.wallY0 + 1) * b,
    };
  }
  hitWall() {
    const e = this.wall;
    if (e.broken) return;
    const s = this.wallBox();
    if (
      (e.hp--,
      (e.shake = 1),
      this.shake(5),
      this.burst(s.x, s.y + s.h / 2, 10, {
        color: "#1c3a3d",
        speed: 220,
        life: 0.8,
        size: 6,
        grav: 900,
        kind: "debris",
        up: 0.6,
      }),
      e.hp > 0)
    ) {
      M.crack();
      return;
    }
    e.broken = !0;
    const i = rt;
    for (let o = i.wallY0; o <= i.wallY1; o++)
      for (let a = i.wallX0; a <= i.wallX1; a++) pt(a, o, tt);
    (M.breakWall(), this.shake(14), (this.hitstop = 0.1));
    for (let o = 0; o < 4; o++)
      this.burst(s.x + s.w / 2, s.y + (o + 0.5) * (s.h / 4), 9, {
        color: "#1c3a3d",
        speed: 340,
        life: 1.1,
        size: 8,
        grav: 1e3,
        kind: "debris",
      });
    (this.burst(s.x + s.w / 2, s.y + s.h / 2, 20, {
      color: "#b8ffe0",
      speed: 240,
      life: 0.9,
      size: 3,
      kind: "glow",
    }),
      (this.toast = { text: "发现隐藏房间 · 根壁暗室", t: 3 }));
  }
  startCut(e) {
    ((this.cut = { steps: e, i: 0, t: 0 }),
      (this.say = null),
      (this.dialog = null),
      (this.player.vx = 0));
  }
  updateCut(e) {
    const s = this.cut,
      i = s.steps[s.i];
    if (!i) {
      ((this.cut = null), (this.say = null));
      return;
    }
    s.t === 0 && i.fn && i.fn();
    const o = () => {
      (s.i++, (s.t = 0), (this.say = null));
    };
    if (((s.t += e), i.say)) {
      this.say || (this.say = { who: i.say[0], text: i.say[1], t: 0 });
      const a = Math.floor(this.say.t * 34);
      this.say.t += e;
      const r = Math.floor(this.say.t * 34);
      (r !== a && r < i.say[1].length && r % 2 === 0 && M.block(),
        (A.pressed("jump") ||
          A.pressed("attack") ||
          A.pressed("up") ||
          A.pressed("interact") ||
          A.pressed("start")) &&
          (r < i.say[1].length ? (this.say.t = 999) : o()));
    } else s.t >= (i.wait ?? 0) && o();
  }
  startBossIntro() {
    const e = this.boss,
      s = this.player,
      i = () => (this.camFocus = { x: e.x, y: e.floor - 120 }),
      o = {
        fn: () => {
          (xt(B.gateR, !0),
            (this.arenaLock = !0),
            M.grow(),
            this.shake(5),
            (s.facing = -1));
        },
        wait: 0.7,
      },
      a = {
        fn: () => {
          ((e.target = "roar"),
            (e.facing = 1),
            this.shake(12),
            M.breakWall(),
            M.kill(),
            this.ring(e.x, e.floor - 90, 260, "#c8ffe4"),
            this.burst(e.x, e.floor - 80, 40, {
              color: "#7fd6a0",
              speed: 420,
              life: 1.2,
              size: 6,
              grav: 300,
              kind: "leaf",
            }),
            (this.banner = {
              text: "藤冠巨螳",
              sub: "守 园 者",
              t: 0,
              big: !0,
            }));
        },
        wait: e.introSeen ? 1.3 : 2.2,
      },
      r = {
        fn: () => {
          ((this.camFocus = null),
            (e.introSeen = !0),
            (e.active = !0),
            e.set("idle"));
        },
      };
    if (e.introSeen) {
      this.startCut([o, { fn: i, wait: 0.5 }, a, r]);
      return;
    }
    this.startCut([
      o,
      { fn: i, wait: 1.4 },
      { say: ["？？？", "……脚步声。不是主人的。"] },
      {
        say: [
          "？？？",
          "花开之前，谁也不许踏进修剪场。园丁答应过的事，从不落空。",
        ],
      },
      { say: ["守夜人", "……！（握紧了锤子）"] },
      { say: ["？？？", "提灯的守夜人……你身上的光是活的。是来取碎章的吧。"] },
      { say: ["？？？", "那就让我量一量——你够不够格，替主人看这座花园。"] },
      a,
      r,
    ]);
  }
  startPhase2() {
    const e = this.boss;
    (e.clear(),
      (this.hitstop = 0.35),
      this.shake(14),
      (this.whiteFlash = 0.6),
      M.kill(),
      this.startCut([
        { fn: () => (this.camFocus = { x: e.x, y: e.floor - 120 }), wait: 1.1 },
        { say: ["藤冠巨螳", "……钟声。碎钟在我心口响。"] },
        { say: ["藤冠巨螳", "主人……不会回来了，是吗？"] },
        { say: ["藤冠巨螳", "那就让这座花园——和我一起，最后盛开一次！"] },
        {
          fn: () => {
            ((e.phase = 2),
              (e.target = "roar"),
              (this.bloom = 0.001),
              this.shake(18),
              (this.whiteFlash = 0.9),
              M.breakWall(),
              M.rest(),
              this.ring(e.x, e.floor - 90, 320, "#ffb3d0"),
              this.ring(e.x, e.floor - 90, 180, "#fff"),
              this.burst(e.x, e.floor - 90, 70, {
                color: "#ff9ac0",
                speed: 520,
                life: 1.6,
                size: 6,
                grav: 200,
                kind: "leaf",
              }),
              this.burst(e.x, e.floor - 90, 30, {
                color: "#ffd0e0",
                speed: 380,
                life: 1.2,
                size: 4,
                kind: "glow",
              }),
              (this.banner = {
                text: "盛开",
                sub: "第 二 阶 段",
                t: 0,
                big: !0,
              }));
          },
          wait: 2,
        },
        {
          fn: () => {
            ((this.camFocus = null), e.set("idle"));
          },
        },
      ]));
  }
  startDefeat() {
    const e = this.boss,
      s = this.player;
    (e.clear(),
      (e.active = !1),
      (this.hitstop = 0.5),
      this.shake(20),
      (this.whiteFlash = 1.2),
      M.kill(),
      M.breakWall(),
      this.burst(e.x, e.floor - 80, 60, {
        color: "#fff",
        speed: 520,
        life: 1,
        size: 4,
      }),
      this.ring(e.x, e.floor - 80, 300, "#fff"),
      this.startCut([
        { fn: () => (this.camFocus = { x: e.x, y: e.floor - 120 }), wait: 1.8 },
        { say: ["藤冠巨螳", "……好利落的一锤。"] },
        {
          say: ["藤冠巨螳", "原来如此。花早就开过了，只是我一直没舍得抬头看。"],
        },
        {
          say: [
            "藤冠巨螳",
            "这片碎章，替我带到光照得到的地方去。若见到别的守关者——告诉它们，园丁没有失约。",
          ],
        },
        {
          fn: () => {
            ((e.dissolve = 0.001), M.rest());
          },
          wait: 2.6,
        },
        {
          fn: () => {
            ((e.gone = !0),
              (e.defeated = !0),
              (this.bloom = 0),
              this.props.push({
                type: "core",
                x: e.x,
                y: e.floor - 70,
                squash: 0,
                hitT: 0,
                dead: !1,
              }),
              xt(B.gateR, !1),
              xt(B.gateL, !1),
              (this.arenaLock = !1),
              (this.camFocus = null),
              M.grow(),
              (s.inv = 1));
          },
        },
      ]));
  }
  update(e) {
    if (
      ((this.time += e),
      A.pressed("mute") && de(),
      A.pressed("help") && this.started && (this.showKeys = !this.showKeys),
      !this.started)
    ) {
      (A.anyPressed() &&
        ((this.started = !0),
        (this.banner = {
          text: "藤壳庭园",
          sub: "苍穹碎章 · 第一境",
          t: 0,
          big: !0,
        }),
        (this.zone = "庭园入口")),
        A.endTick());
      return;
    }
    this.hkShakeTick(e);
    if (this.hitstop > 0) {
      this.hitstop -= e;
      return;
    }
    const s = this.player,
      i = this.boss;
    if (this.trans) {
      const a = this.trans;
      ((a.t += e),
        !a.done &&
          a.t >= a.dur / 2 &&
          (a.action(), (a.done = !0), this.snapCamera()),
        a.t >= a.dur && (this.trans = null));
    }
    if (
      (s.dead &&
        !this.trans &&
        ((this.deadT -= e),
        this.deadT <= 0 &&
          (this.trans = {
            t: 0,
            dur: 1.2,
            done: !1,
            action: () => this.respawn(),
          })),
      this.cut && this.updateCut(e),
      s.update(this, e),
      this.updateInteract(),
      this.resolveAttack(),
      this.updateProps(e),
      this.updateEnemies(e),
      i.update(this, e),
      this.updateShots(e),
      this.updateCoins(e),
      this.updateParts(e),
      this.updateCamera(e),
      !i.isBrute &&
        !i.defeated &&
        !i.active &&
        !this.cut &&
        !s.dead &&
        !this.trans &&
        s.onGround)
    ) {
      const a = B;
      s.cx > (a.x0 + 1) * b &&
        s.cx < (a.x1 - 1) * b &&
        Math.abs(s.feet - a.floor * b) < 4 &&
        this.startBossIntro();
    }
    const o = this.customLevel
      ? this.zone
      : pe(Math.floor(s.cx / b), Math.floor(s.cy / b));
    (o !== this.zone &&
      !this.cut &&
      !s.dead &&
      ((this.zone = o),
      (o === "巨螳修剪场" && !i.defeated) ||
        (this.banner = { text: o, sub: "藤壳庭园", t: 0, big: !1 })),
      (this.banner.t += e),
      this.toast.t > 0 && (this.toast.t -= e),
      this.hurtFlash > 0 && (this.hurtFlash -= e),
      this.whiteFlash > 0 && (this.whiteFlash -= e),
      this.dialog && (this.dialog.t += e),
      (this.letter = D(this.letter, this.cut ? 1 : 0, Math.min(1, 6 * e))),
      this.bloom > 0 && (this.bloom = Math.min(1, this.bloom + e)));
    for (const a of ["R", "L"]) {
      const r = a === "R" ? B.gateR : B.gateL,
        l = W(r.x, r.y0) === Dt ? 1 : 0;
      this.gateAnim[a] = D(this.gateAnim[a], l, Math.min(1, 5 * e));
    }
    /* ==== HK-BOSS-CLEAR ==== */
    if (!this.bossDisabled && this.boss.defeated && !this.cleared) {
      ((this.cleared = !0),
        (this.banner = {
          text: "已 通 关",
          sub: `通关时间 ${this.time.toFixed(1)} 秒`,
          t: 0,
          big: !0,
        }),
        (this.toast = { text: `通关时间 ${this.time.toFixed(1)} 秒`, t: 4.5 }),
        this.ring(this.player.cx, this.player.cy - 20, 260, "#ffe9a0"));
    }
    /* ==== HK-GOAL ==== */
    if (
      this.goal &&
      !this.cleared &&
      !s.dead &&
      Math.hypot(s.cx - this.goal.x, s.cy - this.goal.y) < 46
    ) {
      ((this.cleared = true),
        (this.banner = {
          text: "已 通 关",
          sub: `通关时间 ${this.time.toFixed(1)} 秒`,
          t: 0,
          big: !0,
        }),
        (this.toast = { text: `用时 ${this.time.toFixed(1)} 秒`, t: 3.2 }),
        this.ring(this.goal.x, this.goal.y - 20, 220, "#b8ffe0"),
        this.burst(this.goal.x, this.goal.y - 20, 26, {
          color: "#c8ffe4",
          speed: 220,
          life: 0.9,
          size: 3,
          kind: "glow",
        }),
        (this.whiteFlash = 0.3));
    }
    A.endTick();
  }
  updateInteract() {
    const e = this.player;
    if (((this.prompt = null), this.dialog)) {
      this.dialog.t > 0.2 &&
        (A.pressed("up") ||
          A.pressed("interact") ||
          A.pressed("jump") ||
          A.pressed("attack")) &&
        ((this.dialog = null), A.endTick());
      return;
    }
    if (e.dead || this.trans || this.cut) return;
    let s = null;
    for (const i of this.props) {
      if (
        i.type === "weapon" &&
        !i.taken &&
        Math.abs(e.cx - i.x) < 26 &&
        Math.abs(e.feet - i.y) < 50
      ) {
        ((i.taken = !0), e.subs.push(i.weapon), (e.sub = e.subs.length - 1));
        const a = vt[i.weapon];
        (M.rest(),
          this.burst(i.x, i.y - 50, 26, {
            color: "#fff3c4",
            speed: 220,
            life: 1,
            size: 3.5,
            kind: "glow",
          }),
          this.ring(i.x, i.y - 50, 110, "#fff3c4"),
          (this.dialog = {
            title: `获得新武器 · ${a.name}`,
            text: `${a.desc}。按 K 使用，按 Q 在已有的副武器之间切换。`,
            src: i,
            t: 0,
          }),
          (e.vx = 0));
        return;
      }
      if (i.type === "core" && Math.hypot(e.cx - i.x, e.cy - i.y) < 40) {
        ((i.dead = !0),
          e.artifacts.push("苍穹碎章 · 其一"),
          (e.hp = e.maxHp),
          M.rest(),
          (this.whiteFlash = 0.4),
          this.burst(i.x, i.y, 40, {
            color: "#c8ffe4",
            speed: 320,
            life: 1.2,
            size: 4,
            kind: "glow",
          }),
          this.ring(i.x, i.y, 200, "#c8ffe4"),
          (this.banner = {
            text: "苍穹碎章 · 其一",
            sub: "Boss 原件 · 1 / 4",
            t: 0,
            big: !0,
          }),
          (this.toast = {
            text: "修剪场西侧的藤门已开——弹蘑井直通庭园入口",
            t: 6,
          }));
        return;
      }
      if (i.type !== "lamp" && i.type !== "tablet") continue;
      const o = i.type === "lamp" ? i.x - 4 : i.x;
      Math.abs(e.cx - o) < 40 && Math.abs(e.feet - i.y) < 30 && (s = i);
    }
    !s ||
      !e.onGround ||
      ((this.prompt = {
        x: s.x,
        y: s.y - (s.type === "lamp" ? 130 : 70),
        text: s.type === "lamp" ? "↑ 歇息" : "↑ 阅读",
      }),
      (A.pressed("up") || A.pressed("interact")) &&
        (s.type === "lamp"
          ? ((s.lit = !0),
            (e.hp = e.maxHp),
            (this.checkpoint = { x: s.x - 6, y: s.y }),
            this.spawnEnemies(),
            M.rest(),
            (this.toast = { text: "已在苔灯旁歇息 · 生命回满", t: 3 }),
            this.burst(s.x + 16, s.y - 84, 24, {
              color: "#eaffc8",
              speed: 150,
              life: 1.2,
              size: 3,
              kind: "glow",
            }))
          : ((this.dialog = { title: s.title, text: s.text, src: s, t: 0 }),
            (e.vx = 0),
            M.read())));
  }
  resolveAttack() {
    const e = this.player,
      s = e.atk;
    if (!s || s.t > 0.1) return;
    const i = e.attackBox(),
      o = s.combo === 3 ? at.finisher : at.hammer,
      a = s.dir === "side" ? s.facing : 0;
    let r = !1,
      l = !1;
    this.strike(i, o, a, s.hit) && (r = l = !0);
    for (const x of this.shots)
      x.friendly ||
        x.dead ||
        (X(i, { x: x.x - x.r, y: x.y - x.r, w: x.r * 2, h: x.r * 2 }) &&
          ((x.dead = !0),
          this.burst(x.x, x.y, 8, {
            color: "#ffd9a8",
            speed: 160,
            life: 0.4,
            size: 3,
            kind: "glow",
          }),
          M.pop(),
          (r = l = !0)));
    this.strikeProps(i, s.hit) && (r = !0);
    for (const x of this.props)
      x.type === "bounce" &&
        s.dir === "down" &&
        !s.hit.has(x) &&
        X(i, { x: x.x - 28, y: x.y - 40, w: 56, h: 30 }) &&
        (s.hit.add(x), (l = !0));
    !this.wall.broken &&
      !s.hit.has(this.wall) &&
      X(i, this.wallBox()) &&
      (s.hit.add(this.wall), this.hitWall(), (r = !0));
    const n = Math.floor(i.x / b),
      f = Math.floor((i.x + i.w) / b),
      m = Math.floor(i.y / b),
      d = Math.floor((i.y + i.h) / b);
    for (let x = m; x <= d; x++)
      for (let g = n; g <= f; g++) {
        const u = W(g, x),
          p = "q" + (x * V + g);
        (u === ht && !s.hit.has(p) && (s.hit.add(p), this.hitQ(g, x), (r = !0)),
          u === ut &&
            s.dir === "down" &&
            !s.hit.has("thorn") &&
            (s.hit.add("thorn"),
            (l = !0),
            M.block(),
            this.burst((g + 0.5) * b, x * b + 8, 6, {
              color: "#dfe",
              speed: 200,
              life: 0.3,
              size: 2.5,
              up: 0.2,
            })));
      }
    (r || l) &&
      !s.connected &&
      ((s.connected = !0),
      (this.hitstop = Math.max(this.hitstop, s.combo === 3 ? 0.075 : 0.045)),
      this.shake(s.combo === 3 ? 6 : 3.5),
      s.dir === "down" && l
        ? ((e.vy = -600), (e.cutOK = !1), (e.airDash = !0))
        : s.dir === "side" && r
          ? (e.vx -= s.facing * 150)
          : s.dir === "up" && r && e.vy < 0 && (e.vy *= 0.4));
  }
  updateProps(e) {
    const s = this.player;
    for (const a of this.props)
      if (
        (a.squash > 0 && (a.squash = Math.max(0, a.squash - e * 1.6)),
        a.hitT > 0 && (a.hitT -= e),
        a.type === "bounce" &&
          !s.dead &&
          s.vy >= 0 &&
          a.squash < 0.7 &&
          !this.cut)
      ) {
        const r =
            s.vy > 0 &&
            X(
              { x: s.x, y: s.feet - 12, w: s.w, h: 12 },
              { x: a.x - 27, y: a.y - 40, w: 54, h: 16 },
            ),
          l =
            !a.landOnly &&
            s.onGround &&
            Math.abs(s.cx - a.x) < 22 &&
            Math.abs(s.feet - a.y) < 6;
        (r || l) &&
          ((s.vy = -1050),
          (s.cutOK = !1),
          (s.airDash = !0),
          (s.dashT = 0),
          (a.squash = 1),
          M.bounce(),
          this.burst(a.x, a.y - 36, 12, {
            color: "#ffd9c4",
            speed: 200,
            life: 0.6,
            size: 3,
            kind: "glow",
            up: 0.4,
          }),
          this.ring(a.x, a.y - 30, 70, "#ffd9c4"));
      }
    this.props = this.props.filter((a) => !a.dead);
    for (const a of this.qblocks.values()) a.bump > 0 && (a.bump -= e);
    const i = this.bridge;
    if (i.active && i.g < 1) {
      i.g = Math.min(1, i.g + e / 1.5);
      const a = et.x1 - et.x0 + 1,
        r = Math.floor(i.g * a + 0.001);
      for (let l = 0; l < r; l++) {
        const n = i.fromRight ? et.x1 - l : et.x0 + l;
        W(n, et.row) === ee &&
          (pt(n, et.row, ie),
          this.burst((n + 0.5) * b, et.row * b + 4, 4, {
            color: "#b8ffe0",
            speed: 90,
            life: 0.6,
            size: 2.5,
            kind: "glow",
          }));
      }
    }
    const o = this.wall;
    (o.shake > 0 && (o.shake = Math.max(0, o.shake - e * 4)),
      o.broken && o.cover > 0 && (o.cover = Math.max(0, o.cover - e * 1.2)));
  }
  updateEnemies(e) {
    const s = this.player,
      i = this.frozen || !!this.cut;
    for (const o of this.enemies) {
      if (((o.t += e), o.flash > 0 && (o.flash -= e), o.type === "crawler")) {
        // 野兽型地形：靠近时突进
        if (CURRENT_THEME !== "forest" && !s.dead) {
          o.lungeCd = (o.lungeCd ?? 1.4) - e;
          const lx = s.cx - (o.x + o.w / 2);
          if (o.lungeCd <= 0 && Math.abs(lx) < 250 && Math.abs(s.cy - (o.y + o.h / 2)) < 80) {
            ((o.vx = Math.sign(lx) * 210), (o.kb = 0.32), (o.lungeCd = 2.4));
            this.burst(o.x + o.w / 2, o.y + o.h, 5, { color: "#ffb07a", speed: 130, life: 0.3, size: 2 });
            M.spit();
          }
        }
        if (
          ((o.vy = Math.min(o.vy + It * e, 900)),
          o.kb > 0 ? (o.kb -= e) : (o.vx = o.dir * 46),
          $t(o, o.vx * e, o.vy * e),
          o.kb <= 0)
        ) {
          if (o.hitL) o.dir = 1;
          else if (o.hitR) o.dir = -1;
          else if (o.onGround) {
            const a = o.dir > 0 ? o.x + o.w + 2 : o.x - 2,
              r = W(Math.floor(a / b), Math.floor((o.y + o.h + 4) / b));
            !K(r) && !yt(r) && (o.dir = -o.dir);
          }
        }
        o.y > N * b && (o.dead = !0);
      } else if (o.type === "floater") {
        const a = o.x + o.w / 2,
          r = o.y + o.h / 2,
          l = s.cx - a,
          n = s.cy - r,
          f = Math.hypot(l, n);
        let m = o.hx + Math.sin(o.t * 0.7) * 44,
          d = o.hy + Math.sin(o.t * 1.3) * 16;
        if (
          (f < 330 &&
            !s.dead &&
            ((m += G(l, -70, 70)), (d += G(n - 70, -50, 50))),
          (o.diveCd = (o.diveCd ?? 1.8) - e),
          o.diveCd <= 0 && f < 230 && !s.dead && !i && ((o.dive = 0.55), (o.diveCd = 3.2)),
          o.dive > 0 && ((o.dive -= e), (o.vx += (l / Math.max(1, f)) * 320 * e), (o.vy += (n / Math.max(1, f)) * 320 * e)),
          (o.vx += ((m - a) * 5 - o.vx * 3) * e),
          (o.vy += ((d - r) * 5 - o.vy * 3) * e),
          (o.x += o.vx * e),
          (o.y += o.vy * e),
          o.charge > 0)
        ) {
          if (((o.charge += e / 0.6), o.charge >= 1)) {
            ((o.charge = 0), (o.cd = 2.8));
            const x = Math.max(1, f);
            (this.shots.push({
              friendly: !1,
              kind: "spore",
              x: a,
              y: r + 6,
              vx: (l / x) * 180,
              vy: (n / x) * 180,
              r: 7,
              life: 4,
            }),
              M.spit(),
              (o.vx -= (l / x) * 120),
              (o.vy -= (n / x) * 120));
          }
        } else
          ((o.cd -= e),
            o.cd <= 0 && f < 420 && !s.dead && !i && (o.charge = 0.01));
      } else if (o.type === "piranha") {
        ((o.st += e), o.cd > 0 && (o.cd -= e));
        const a = o.bx,
          r = o.by - 30,
          l = s.cx - a,
          n = s.cy - r,
          f = Math.max(1, Math.hypot(l, n)),
          m = o.bx + Math.sin(o.t * 1.1) * 8,
          d = o.by - 54 + Math.sin(o.t * 2.1) * 3,
          x = Math.atan2(n, l),
          g = (u, p) => {
            let y = u - o.ang;
            for (; y > Math.PI;) y -= P;
            for (; y < -Math.PI;) y += P;
            o.ang += y * Math.min(1, p * e);
          };
        if (o.state === "idle")
          ((o.px = D(o.px, m, Math.min(1, 6 * e))),
            (o.py = D(o.py, d, Math.min(1, 6 * e))),
            (o.open =
              Math.max(0, o.open - e * 3) +
              (Math.sin(o.t * 3) > 0.9 ? e * 5 : 0)),
            g(f < 420 ? x : -Math.PI / 2, 4),
            f < 215 &&
              o.cd <= 0 &&
              !s.dead &&
              !i &&
              ((o.state = "wind"), (o.st = 0)));
        else if (o.state === "wind") {
          if (
            (g(x, 10),
            (o.open = Math.min(1, o.open + e * 4)),
            (o.px = D(
              o.px,
              m - (l / f) * 16 + Math.sin(o.t * 70) * 2,
              Math.min(1, 10 * e),
            )),
            (o.py = D(o.py, d - (n / f) * 16, Math.min(1, 10 * e))),
            o.st > 0.6)
          ) {
            const u = Math.min(f + 14, 190);
            ((o.tx = a + (l / f) * u),
              (o.ty = Math.min(r + (n / f) * u, o.by - 14)),
              (o.sx = o.px),
              (o.sy = o.py),
              (o.state = "lunge"),
              (o.st = 0),
              M.swing());
          }
        } else if (o.state === "lunge") {
          const u = Math.min(1, o.st / 0.13);
          ((o.px = D(o.sx, o.tx, u)),
            (o.py = D(o.sy, o.ty, u)),
            u >= 1 && ((o.state = "hold"), (o.st = 0), (o.open = 0)));
        } else if (o.state === "hold")
          o.st > 0.25 && ((o.state = "back"), (o.st = 0));
        else if (o.state === "back") {
          const u = Math.min(1, o.st / 0.5);
          ((o.px = D(o.tx, m, u)),
            (o.py = D(o.ty, d, u)),
            u >= 1 && ((o.state = "idle"), (o.cd = 1.1)));
        }
        ((o.x = o.px - 16), (o.y = o.py - 16));
      }
      !o.dead &&
        !s.dead &&
        !i &&
        X(s, o) &&
        (o.stomp && s.vy > 80 && s.feet < o.y + o.h * 0.6 + 8
          ? (this.hitEnemy(o, at.stomp, 0, "stomp"),
            (s.vy = A.held("jump") ? -700 : -470),
            (s.cutOK = !1),
            (s.airDash = !0),
            (this.hitstop = Math.max(this.hitstop, 0.05)))
          : s.hurt(this, 1, o.x + o.w / 2));
    }
    this.enemies = this.enemies.filter((o) => !o.dead);
  }
  updateShots(e) {
    const s = this.player;
    for (const i of this.shots) {
      ((i.life -= e), i.life <= 0 && (i.dead = !0));
      const o = { x: i.x - i.r, y: i.y - i.r, w: i.r * 2, h: i.r * 2 };
      if (i.kind === "fire") {
        ((i.vy += 1500 * e),
          (i.x += i.vx * e),
          K(
            W(
              Math.floor((i.x + Math.sign(i.vx) * i.r) / b),
              Math.floor(i.y / b),
            ),
          ) && (i.dead = !0),
          (i.y += i.vy * e));
        const a = W(Math.floor(i.x / b), Math.floor((i.y + i.r) / b));
        (i.vy > 0 && (K(a) || yt(a))
          ? ((i.y = Math.floor((i.y + i.r) / b) * b - i.r),
            (i.vy = -340),
            ++i.bounces > 4 && (i.dead = !0))
          : i.vy < 0 &&
            K(W(Math.floor(i.x / b), Math.floor((i.y - i.r) / b))) &&
            (i.vy = 60),
          Math.random() < e * 60 &&
            this.part({
              kind: "glow",
              x: i.x,
              y: i.y,
              vx: -i.vx * 0.1,
              vy: -20,
              life: 0.25,
              max: 0.25,
              size: 5,
              color: "#ffb060",
            }),
          (this.strike(o, at.fire, Math.sign(i.vx), new Set()) ||
            this.strikeProps(o)) &&
            (i.dead = !0),
          i.dead &&
            this.burst(i.x, i.y, 8, {
              color: "#ffb060",
              speed: 180,
              life: 0.35,
              size: 4,
              kind: "glow",
            }));
      } else if (i.kind === "shell") {
        if (((i.rot += e * 26), i.back)) {
          const a = s.cx - i.x,
            r = s.cy - i.y,
            l = Math.max(1, Math.hypot(a, r));
          ((i.sp = Math.min(820, i.sp + 2200 * e)),
            (i.x += (a / l) * i.sp * e),
            (i.y += (r / l) * i.sp * e),
            (l < 28 || s.dead) &&
              ((i.dead = !0), (s.fireCd = Math.min(s.fireCd, 0.1)), M.block()));
        } else {
          ((i.vx -= i.dir * 800 * e), (i.x += i.vx * e));
          const a = K(
            W(Math.floor((i.x + i.dir * i.r) / b), Math.floor(i.y / b)),
          );
          (Math.sign(i.vx) !== i.dir || a) &&
            ((i.back = !0),
            i.hit.clear(),
            a &&
              (M.block(),
              this.burst(i.x, i.y, 5, {
                color: "#dfe",
                speed: 160,
                life: 0.3,
                size: 2.5,
              })));
        }
        (this.strike(o, at.shell, i.back ? -i.dir : i.dir, i.hit),
          this.strikeProps(o, i.hit),
          Math.random() < e * 40 &&
            this.part({
              kind: "glow",
              x: i.x,
              y: i.y,
              life: 0.25,
              max: 0.25,
              size: 4,
              color: "#b8ffe0",
            }));
      } else if (i.kind === "puff") {
        ((i.vy += 900 * e), (i.x += i.vx * e), (i.y += i.vy * e));
        const a = W(Math.floor(i.x / b), Math.floor((i.y + i.r) / b)),
          r =
            this.enemies.some((l) => !l.dead && X(o, l)) ||
            (this.boss.active && X(o, this.boss.box()));
        ((K(a) || (i.vy > 0 && yt(a)) || r) && (i.dead = !0),
          i.dead &&
            (this.clouds.push({
              x: i.x,
              y: i.y - 20,
              r: 84,
              life: 3.4,
              max: 3.4,
              tick: 0,
            }),
            M.pop(),
            this.burst(i.x, i.y, 12, {
              color: "#c9a6ff",
              speed: 160,
              life: 0.6,
              size: 4,
              kind: "glow",
            })));
      } else
        ((i.x += i.vx * e),
          (i.y += i.vy * e),
          K(W(Math.floor(i.x / b), Math.floor(i.y / b))) && (i.dead = !0),
          !i.dead &&
            !s.dead &&
            !this.frozen &&
            !this.cut &&
            X(s, { x: i.x - 5, y: i.y - 5, w: 10, h: 10 }) &&
            (s.inv <= 0 && s.dashT <= 0 && (i.dead = !0), s.hurt(this, 1, i.x)),
          i.dead &&
            this.burst(i.x, i.y, 8, {
              color: "#ffd9a8",
              speed: 120,
              life: 0.4,
              size: 3,
              kind: "glow",
            }));
    }
    this.shots = this.shots.filter((i) => !i.dead);
    for (const i of this.clouds)
      if (
        ((i.life -= e),
        (i.tick -= e),
        i.tick <= 0 &&
          ((i.tick = 0.4),
          this.strike(
            { x: i.x - i.r, y: i.y - i.r * 0.75, w: i.r * 2, h: i.r * 1.5 },
            at.spore,
            0,
            void 0,
            "dot",
          )),
        Math.random() < e * 30)
      ) {
        const o = Math.random() * P;
        this.part({
          kind: "glow",
          x: i.x + Math.cos(o) * i.r * Math.random(),
          y: i.y + Math.sin(o) * i.r * 0.7 * Math.random(),
          vy: -20,
          life: 0.8,
          max: 0.8,
          size: 4 + Math.random() * 4,
          color: Math.random() < 0.5 ? "#b58cff" : "#9df0b0",
        });
      }
    this.clouds = this.clouds.filter((i) => i.life > 0);
  }
  updateCoins(e) {
    const s = this.player;
    for (const i of this.coins) {
      i.age += e;
      const o = s.cx - i.x,
        a = s.cy - i.y,
        r = Math.hypot(o, a);
      if (!i.fixed)
        if (i.age > 0.45 && r < 130 && !s.dead)
          ((i.vx += (o / r) * 2600 * e),
            (i.vy += (a / r) * 2600 * e),
            (i.vx *= 1 - 4 * e),
            (i.vy *= 1 - 4 * e),
            (i.x += i.vx * e),
            (i.y += i.vy * e));
        else {
          ((i.vy = Math.min(i.vy + 1500 * e, 800)),
            (i.x += i.vx * e),
            K(
              W(
                Math.floor((i.x + Math.sign(i.vx) * 7) / b),
                Math.floor(i.y / b),
              ),
            ) && ((i.x -= i.vx * e), (i.vx *= -0.5)),
            (i.y += i.vy * e));
          const l = Math.floor((i.y + 8) / b),
            n = W(Math.floor(i.x / b), l);
          i.vy > 0 && (K(n) || yt(n))
            ? ((i.y = l * b - 8),
              (i.vy = i.vy > 120 ? -i.vy * 0.45 : 0),
              (i.vx *= 0.75))
            : i.vy < 0 &&
              K(W(Math.floor(i.x / b), Math.floor((i.y - 8) / b))) &&
              (i.vy = 0);
        }
      i.age > 0.3 &&
        r < 26 &&
        !s.dead &&
        ((i.dead = !0),
        s.coins++,
        M.coin(),
        this.burst(i.x, i.y, 5, {
          color: "#ffe58a",
          speed: 90,
          life: 0.35,
          size: 2.5,
          kind: "glow",
        }));
    }
    this.coins = this.coins.filter((i) => !i.dead);
  }
  updateParts(e) {
    for (const s of this.parts)
      ((s.life -= e),
        (s.vy += s.grav * e),
        (s.x += s.vx * e),
        (s.y += s.vy * e),
        (s.rot += s.vr * e),
        (s.kind === "dot" || s.kind === "glow") &&
          ((s.vx *= 1 - 2.5 * e), (s.vy *= 1 - 2.5 * e)));
    if (
      ((this.parts = this.parts.filter((s) => s.life > 0)),
      Math.random() < e * 5)
    ) {
      const s = this.player;
      this.part({
        kind: "glow",
        x: s.cx + (Math.random() - 0.5) * this.VW,
        y: s.cy + (Math.random() - 0.3) * this.VH * 0.8,
        vx: (Math.random() - 0.5) * 16,
        vy: -8 - Math.random() * 16,
        life: 4,
        max: 4,
        size: 2 + Math.random() * 2,
        color: "#c8ffe4",
      });
    }
  }
  camTarget() {
    const e = this.player,
      s = V * b - this.VW,
      i = N * b - this.VH;
    if (this.camFocus) {
      const r = this.arenaLock
        ? B.floor * b - this.VH * 0.76
        : this.camFocus.y - this.VH / 2;
      let l = this.camFocus.x - this.VW / 2;
      if (this.arenaLock) {
        const n = B.x0 * b - 70,
          f = (B.x1 + 1) * b + 70 - this.VW;
        l = f < n ? (n + f) / 2 : G(l, n, f);
      }
      return { x: G(l, 0, s), y: G(r, 0, i) };
    }
    let o = e.cx + e.facing * 70 - this.VW / 2,
      a = e.cy - 60 + this.cam.look - this.VH / 2;
    if (this.arenaLock) {
      const r = B,
        l = r.x0 * b - 70,
        n = (r.x1 + 1) * b + 70 - this.VW,
        f = this.boss.gone ? e.cx : e.cx * 0.6 + this.boss.x * 0.4;
      ((o = n < l ? (l + n) / 2 : G(f - this.VW / 2, l, n)),
        (a = r.floor * b - this.VH * 0.76));
    }
    return { x: G(o, 0, s), y: G(a, 0, i) };
  }
  snapCamera() {
    this.cam.look = 0;
    const e = this.camTarget();
    ((this.cam.x = e.x), (this.cam.y = e.y));
  }
  updateCamera(e) {
    const s = this.cam,
      i = this.player,
      o =
        i.onGround && Math.abs(i.vx) < 5 && !this.frozen && !this.cut
          ? A.held("up")
            ? -1
            : A.held("down")
              ? 1
              : 0
          : 0;
    ((s.lookT = o !== 0 ? s.lookT + e : 0),
      (s.look = D(s.look, s.lookT > 0.5 ? o * 150 : 0, Math.min(1, 5 * e))));
    const a = this.camTarget(),
      r = this.camFocus || this.cut ? 0.55 : 1;
    ((s.x = D(s.x, a.x, 1 - Math.exp(-5.5 * r * e))),
      (s.y = D(s.y, a.y, 1 - Math.exp(-7 * r * e))),
      (s.look = s.look));
  }
  render() {
    Ne(this);
  }
}

/* ==== HK-LEVEL-API ==== */
/*
 * 运行时数据模型（逆向结论）
 *   Ft : Uint8Array(V*N) 瓦片网格，行优先；V=176 列，N=70 行，格 32px
 *   mt : 关卡实体表 [{type, x, y, ...}]，type ∈ player/coin/lamp/tablet/bounce/bulb/pod/weapon/crawler/floater/piranha/core
 *   st : 装饰表 [{kind, x, y, len, seed}]（vine/fern/shroom）
 *   B  : Boss 竞技场 {x0,x1,floor,gateR,gateL}；Ce 的出生点/边界都从它算出来
 *   et : 崩落吊桥 {x0,x1,row,g,active,fromRight}
 * 瓦片 id：0 空气 / 1 岩壁 / 2 砖檐(可踩穿、可打碎) / 3 尖刺 / 4 隐形墙 / 5 脆桥 / 6 木箱 / 7 问号块 / 8 已敲问号 / 9 机关门
 */
const HK_TILE_LABEL = {
  0: "空气",
  1: "岩壁",
  2: "砖檐",
  3: "尖刺",
  4: "隐形墙",
  5: "脆桥",
  6: "木箱",
  7: "问号块",
  8: "已敲问号",
  9: "机关门",
};

let HK_CAMPAIGN = null;
let CURRENT_HERO = getHero("fox");
let CURRENT_THEME = "forest";

function hkRunsOf(grid) {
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

function hkGridFromRuns(runs, size) {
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

function hkExportLevel(meta = {}) {
  const spawns = mt.map((e) => {
    const o = { t: e.type, x: Math.round(e.x), y: Math.round(e.y) };
    if (e.weapon) o.w = e.weapon;
    if (e.title) o.title = e.title;
    if (e.text) o.text = e.text;
    if (e.landOnly) o.landOnly = 1;
    if (e.type === "coin") o.y = Math.round(e.y - 14); // coin 导出时还原到格子中心
    return o;
  });
  const decor = st.map((d) => ({
    k: d.kind,
    x: Math.round(d.x),
    y: Math.round(d.y),
    len: d.len,
    seed: d.seed,
  }));
  const player = mt.find((e) => e.type === "player");
  return {
    v: 1,
    name: meta.name || "未命名庭院",
    author: meta.author || "",
    note: meta.note || "",
    w: V,
    h: N,
    tile: b,
    theme: meta.theme | 0,
    rules: {
      boss: meta.rules?.boss ? 1 : 0,
      dash: meta.rules?.dash === 0 ? 0 : 1,
      time: meta.rules?.time | 0,
    },
    arena: meta.arena
      ? {
          x0: meta.arena.x0 | 0,
          x1: meta.arena.x1 | 0,
          floor: meta.arena.floor | 0,
        }
      : null,
    goal: Ot.goal
      ? { x: Math.round(Ot.goal.x), y: Math.round(Ot.goal.y) }
      : null,
    start: player
      ? { x: Math.round(player.x), y: Math.round(player.y) }
      : { x: 7.5 * b, y: 36 * b },
    runs: hkRunsOf(Ft),
    spawns: spawns.filter((s) => s.t !== "player"),
    decor,
  };
}

function hkRebuildWorld(spec) {
  const g = Ot;
  // ---- 竞技场几何（必须在 new Ce() 之前写好） ----
  if (spec.arena) {
    B.x0 = spec.arena.x0;
    B.x1 = spec.arena.x1;
    B.floor = spec.arena.floor;
  }
  B.gateR = { x: B.x1 + 1, y0: B.floor - 7, y1: B.floor - 1 };
  B.gateL = { x: B.x0 - 1, y0: B.floor - 5, y1: B.floor - 1 };
  // 崩桥/藤墙是战役专属机关，自定义关卡里默认关掉
  et.row = -9999;
  et.g = 0;
  et.active = false;
  g.bridge = { g: 0, active: false, fromRight: false };
  g.wall = { hp: 3, shake: 0, broken: true, cover: 0 };
  g.qblocks = new Map();
  for (let e = 0; e < N; e++)
    for (let s = 0; s < V; s++)
      W(s, e) === ht && g.qblocks.set(e * V + s, { left: 5, bump: 0 });
  // ---- 烘焙地形 ----
  g.terrain = be();
  // ---- 实体 ----
  g.spawnAll();
  // ---- Boss ----
  g.boss = spec.bossKind ? new BruteBoss(spec.bossKind, B) : new Ce();
  g.bossDisabled = !(spec.rules && spec.rules.boss);
  if (g.bossDisabled) {
    g.boss.defeated = true;
    g.boss.gone = true;
    g.boss.active = false;
  }
  // ---- 玩家状态 ----
  const p = g.player;
  p.maxHp = CURRENT_HERO.hp;
  p.hp = p.maxHp;
  p.dmgMul = CURRENT_HERO.dmgMul;
  p.dashCdMul = CURRENT_HERO.dashCdMul;
  p.heroId = CURRENT_HERO.id;
  p.coins = 0;
  p.artifacts = [];
  p.subs = ["fire"];
  p.sub = 0;
  p.dead = false;
  p.noDash = !(spec.rules && spec.rules.dash !== 0);
  p.inv = 1.2;
  p.atk = null;
  p.dashT = 0;
  p.vx = p.vy = 0;
  p.in = [];
  // ---- 全局状态 ----
  g.customLevel = true;
  g.started = true;
  g.time = 0;
  g.hitstop = 0;
  g.hurtFlash = 0;
  g.whiteFlash = 0;
  g.bloom = 0;
  g.deadT = 0;
  g.cut = null;
  g.say = null;
  g.dialog = null;
  g.trans = null;
  g.parts = [];
  g.shots = [];
  g.clouds = [];
  g.camFocus = null;
  g.arenaLock = false;
  g.gateAnim = { R: 0, L: 1 };
  g.checkpoint = { x: g.player.cx, y: g.player.feet };
  g.zone = spec.name || "自定义庭院";
  g.levelTitle = spec.name || "自定义庭院";
  g.goal = spec.goal ? { x: spec.goal.x, y: spec.goal.y } : null;
  g.cleared = false;
  g.banner = {
    text: spec.name || "自定义庭院",
    sub: spec.author ? "by " + spec.author : "UGC 关卡",
    t: 0,
    big: true,
  };
  g.toast = { text: "", t: 0 };
  hkGradeWorld(g, spec.theme || "forest");
  g.snapCamera();
}

function hkApplyLevel(spec) {
  if (!spec || spec.v !== 1) throw new Error("bad level spec");
  CURRENT_THEME = spec.theme || "forest";
  Ot.theme = CURRENT_THEME;
  Ft.fill(0);
  const grid = hkGridFromRuns(spec.runs || [], Ft.length);
  Ft.set(grid);
  mt.length = 0;
  for (const s of spec.spawns || []) {
    const o = { type: s.t, x: s.x, y: s.y };
    if (s.w) o.weapon = s.w;
    if (s.title) o.title = s.title;
    if (s.text) o.text = s.text;
    if (s.landOnly) o.landOnly = true;
    if (o.type === "coin") o.y = s.y + 14;
    mt.push(o);
  }
  st.length = 0;
  for (const d of spec.decor || [])
    st.push({ kind: d.k, x: d.x, y: d.y, len: d.len, seed: d.seed });
  const p = spec.start || { x: 7.5 * b, y: 36 * b };
  mt.push({ type: "player", x: p.x, y: p.y });
  hkRebuildWorld(spec);
  return true;
}

/** 编辑器直接改真实网格 */
function hkGroundY(tx, ty) {
  for (let y = Math.max(0, ty | 0); y < N; y++) if (K(W(tx, y))) return y;
  return -1;
}
function hkDefaultStart() {
  for (let x = 4; x < V; x++) {
    const y = hkGroundY(x, 0);
    if (y > 0) return { x: x * b + b / 2, y: y * b };
  }
  return { x: 4 * b, y: (N - 6) * b };
}

const HK = {
  version: "1.0.0",
  game: () => Ot,
  meta: () => ({
    w: V,
    h: N,
    tile: b,
    labels: HK_TILE_LABEL,
    entities: [
      "crawler",
      "floater",
      "piranha",
      "coin",
      "lamp",
      "tablet",
      "bounce",
      "bulb",
      "pod",
      "weapon",
    ],
  }),
  getTile: (x, y) => W(x, y),
  setTile: (x, y, v) => pt(x, y, v),
  grid: () => Ft,
  groundY: hkGroundY,
  defaultStart: hkDefaultStart,
  exportLevel: hkExportLevel,
  applyLevel: hkApplyLevel,
  rebuild: hkRebuildWorld,
  terrainCanvas: () => Ot.terrain && Ot.terrain.canvas,
  /** 只重烘地形贴图（编辑器实时预览用，不动实体） */
  rebuildTerrainOnly() {
    Ot.terrain = be();
    return Ot.terrain;
  },
  captureCampaign() {
    HK_CAMPAIGN = {
      grid: Ft.slice(),
      spawns: mt.map((e) => ({ ...e })),
      decor: st.map((d) => ({ ...d })),
      arena: { x0: B.x0, x1: B.x1, floor: B.floor },
      bridge: { ...et },
      gates: { ...rt },
      wall: { ...Ot.wall },
    };
    return true;
  },
  restoreCampaign() {
    if (!HK_CAMPAIGN) return false;
    Ft.set(HK_CAMPAIGN.grid);
    mt.length = 0;
    for (const e of HK_CAMPAIGN.spawns) mt.push({ ...e });
    st.length = 0;
    for (const d of HK_CAMPAIGN.decor) st.push({ ...d });
    Object.assign(B, HK_CAMPAIGN.arena);
    Object.assign(et, HK_CAMPAIGN.bridge);
    Object.assign(rt, HK_CAMPAIGN.gates);
    Ot.terrain = be();
    Ot.wall = { ...HK_CAMPAIGN.wall };
    Ot.bridge = { g: HK_CAMPAIGN.bridge.g, active: false, fromRight: false };
    Ot.qblocks = new Map();
    Ot.spawnAll();
    Ot.boss = new Ce();
    const p = Ot.player;
    p.hp = p.maxHp;
    p.coins = 0;
    p.artifacts = [];
    p.subs = ["fire"];
    p.sub = 0;
    p.dead = false;
    p.inv = 1.2;
    p.atk = null;
    p.vx = p.vy = 0;
    Ot.customLevel = false;
    Ot.bossDisabled = false;
    Ot.goal = null;
    Ot.cleared = false;
    Ot.levelTitle = "";
    Ot.started = true;
    Ot.time = 0;
    Ot.cut = null;
    Ot.say = null;
    Ot.dialog = null;
    Ot.trans = null;
    Ot.parts = [];
    Ot.shots = [];
    Ot.clouds = [];
    Ot.camFocus = null;
    Ot.arenaLock = false;
    Ot.gateAnim = { R: 0, L: 1 };
    Ot.zone = "庭园入口";
    Ot.banner = { text: "藤壳庭园", sub: "苍穹碎章 · 第一境", t: 0, big: true };
    Ot.toast = { text: "", t: 0 };
    Ot.snapCamera();
    return true;
  },
  /** 无尽模式用：往当前关卡里追加一只怪并重建敌人 */
  addSpawn(type, x, y) {
    mt.push({ type, x, y });
    Ot.spawnEnemies();
    return Ot.enemies.length;
  },
  setHero(id) {
    CURRENT_HERO = getHero(id);
    const g = Ot;
    if (g && g.player) {
      const p = g.player;
      p.maxHp = CURRENT_HERO.hp;
      p.hp = Math.min(p.hp, p.maxHp);
      p.dmgMul = CURRENT_HERO.dmgMul;
      p.dashCdMul = CURRENT_HERO.dashCdMul;
      p.heroId = CURRENT_HERO.id;
    }
    return CURRENT_HERO;
  },
  heroId: () => CURRENT_HERO.id,
  pause(v) {
    window.__HK_PAUSED__ = !!v;
    if (!v) {
      kt.clear();
      bt.clear();
    }
  },
  isPaused: () => !!window.__HK_PAUSED__,
  restart() {
    const g = Ot;
    g.player.dead = false;
    g.player.hp = g.player.maxHp;
    g.player.inv = 1.2;
    g.player.place(g.checkpoint.x, g.checkpoint.y);
    g.spawnEnemies();
    g.coins = g.coins.filter((c) => c.fixed);
    g.parts = [];
    g.shots = [];
    g.boss = new Ce();
    if (g.bossDisabled) {
      g.boss.defeated = true;
      g.boss.gone = true;
    }
    g.snapCamera();
  },
};

function hkDrawGoal(ctx, g) {
  const o = g.goal;
  if (!o) return;
  const t = g.time;
  const pulse = 0.72 + Math.sin(t * 2.4) * 0.12;
  ctx.save();
  ctx.translate(o.x, o.y);
  // 光柱
  const beam = ctx.createLinearGradient(0, -190, 0, 6);
  beam.addColorStop(0, "rgba(120,255,200,0)");
  beam.addColorStop(0.55, `rgba(140,255,205,${0.1 * pulse})`);
  beam.addColorStop(1, `rgba(200,255,230,${0.26 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-5, -190);
  ctx.lineTo(5, -190);
  ctx.lineTo(16, 0);
  ctx.closePath();
  ctx.fill();
  // 地面光环
  const halo = ctx.createRadialGradient(0, -2, 2, 0, -2, 92 * pulse);
  halo.addColorStop(0, `rgba(190,255,225,${0.5 * pulse})`);
  halo.addColorStop(0.5, `rgba(90,230,170,${0.18 * pulse})`);
  halo.addColorStop(1, "rgba(60,180,140,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, -2, 92 * pulse, 26 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  // 悬浮的森之核
  const fy = -58 + Math.sin(t * 2) * 7;
  ctx.shadowColor = "#b8ffe0";
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.moveTo(0, fy - 24);
  ctx.bezierCurveTo(17, fy - 10, 17, fy + 12, 0, fy + 26);
  ctx.bezierCurveTo(-17, fy + 12, -17, fy - 10, 0, fy - 24);
  ctx.closePath();
  const grad = ctx.createRadialGradient(-4, fy - 6, 2, 0, fy, 26);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.45, "#9ff5c8");
  grad.addColorStop(1, "#1f7a52");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(6,48,31,.9)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, fy - 17);
  ctx.quadraticCurveTo(6, fy, 0, fy + 19);
  ctx.stroke();
  // 环绕粒子
  for (let i = 0; i < 4; i++) {
    const a = t * 1.5 + (i * Math.PI) / 2;
    const r = 30 + Math.sin(t * 3 + i) * 6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, fy + Math.sin(a) * r * 0.5, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(220,255,235,.9)";
    ctx.fill();
  }
  // 通关后收束
  if (g.cleared) ctx.globalAlpha = 0.35;
  ctx.restore();
}

window.HK = HK;
console.log("[HK] level api ready", V, "x", N);

const ne = document.getElementById("game"),
  Ot = new Ze(ne);
window.game = Ot;
// 记住原版战役的完整世界状态：工坊里改完关卡可以原样回来
HK.captureCampaign();
addEventListener("keydown", (t) => {
  t.code !== "KeyF" ||
    t.repeat ||
    (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen().catch(() => {}));
});
ne.addEventListener("dblclick", () => {
  document.fullscreenElement ||
    document.documentElement.requestFullscreen().catch(() => {});
});
const Lt = 1 / 120;
let Jt = performance.now(),
  Mt = 0;
function he(t) {
  // [HK] 编辑器暂停：保持时间基准不变，跳过 update/render
  if (window.__HK_PAUSED__) {
    Jt = t;
    Mt = 0;
    requestAnimationFrame(he);
    return;
  }
  let e = (t - Jt) / 1e3;
  ((Jt = t), e > 0.1 && (e = 0.1), (Mt += e));
  let s = 0;
  for (; Mt >= Lt && s < 14;) (Ot.update(Lt), (Mt -= Lt), s++);
  (s === 14 && (Mt = 0), Ot.render(), requestAnimationFrame(he));
}
requestAnimationFrame(he);
