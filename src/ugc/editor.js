// 关卡编辑器：直接编辑运行中世界的真实瓦片网格（HK.setTile），
// 实体/出生点/竞技场由编辑器自己的数据表管理，试玩与保存时组装成关卡 spec。
import { TILE_INFO, ENTITY_INFO, ENTITY_MAP, gridFromRuns } from './model.js';

const TILE_BY_ID = Object.fromEntries(TILE_INFO.map((t) => [t.id, t]));
const solidIds = new Set([1, 4, 7, 8, 9]);
const breakableIds = new Set([2, 6]);

export class LevelEditor {
  constructor(canvas, { onStatus = () => {}, onDirty = () => {} } = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.onStatus = onStatus;
    this.onDirty = onDirty;

    this.open_ = false;
    this.meta = { name: '我的庭院', author: '', note: '', theme: 0, rules: { boss: 0, dash: 1, time: 0 } };
    this.spawns = [];
    this.decor = [];
    this.start = { x: 6 * 32 + 16, y: 62 * 32 };
    this.arena = null;
    this.goal = null;

    this.cam = { x: 0, y: 0, z: 0.6 };
    this.tool = 'brush';
    this.tile = 1;
    this.entity = 'crawler';
    this.tabletText = '旅人到此一游。';
    this.weapon = 'shell';
    this.showGrid = true;
    this.showArt = true;
    this.showEntities = true;

    this.dirty = false;
    this.changedCells = new Set();
    this.undoStack = [];
    this.redoStack = [];

    this.hover = { tx: -1, ty: -1, sx: 0, sy: 0 };
    this.paint = null; // {mode:'brush'|'rect'|'erase', cells:Map, rect:null}
    this.panning = null;
    this.spaceDown = false;
    this.pointers = new Map();     // pointerId -> {sx,sy}
    this.gesture = null;           // 双指缩放/平移
    this.longPress = null;         // 长按计时器
    this.tapInfo = { t: 0, x: 0, y: 0 }; // 双击检测
    this._raf = 0;
    this._bakeTimer = 0;

    this._bind();
    this._loop();
  }

  get world() {
    return window.HK.game();
  }

  get mapMeta() {
    return window.HK.meta();
  }

  /* ---------------- 生命周期 ---------------- */

  open(spec, meta = {}) {
    const HK = window.HK;
    HK.pause(true);
    this.open_ = true;
    this.meta = {
      name: spec.name || meta.name || '我的庭院',
      author: spec.author || meta.author || '',
      note: spec.note || meta.note || '',
      theme: spec.theme | 0,
      rules: { boss: spec.rules?.boss ? 1 : 0, dash: spec.rules?.dash === 0 ? 0 : 1, time: spec.rules?.time | 0 },
      id: meta.id || spec.id || '',
    };
    this.spawns = (spec.spawns || []).map((s) => ({ ...s }));
    this.decor = (spec.decor || []).map((d) => ({ ...d }));
    this.start = spec.start ? { ...spec.start } : HK.defaultStart();
    this.arena = spec.arena ? { ...spec.arena } : null;
    this.goal = spec.goal ? { ...spec.goal } : null;
    this.undoStack = [];
    this.redoStack = [];
    this.dirty = false;
    this.changedCells.clear();
    // 把地形灌进真实网格（顺带重建世界，拿到烘焙底图）
    HK.applyLevel({ ...spec, spawns: this.spawns, start: this.start });
    this.rebake();
    this.resize();
    this.cam.z = 0.42;
    this.centerOn(this.start.x / 32, this.start.y / 32);
    this.markDirty(false);
    this.onStatus(`已载入《${this.meta.name}》  ${this.mapMeta.w}×${this.mapMeta.h}`);
  }

  close() {
    this.open_ = false;
    cancelAnimationFrame(this._raf);
    clearTimeout(this._bakeTimer);
  }

  /** 组装 spec（合并真实网格 + 编辑器数据） */
  buildSpec() {
    const HK = window.HK;
    const { w, h, tile } = this.mapMeta;
    const grid = HK.grid();
    const runs = [];
    let prev = grid[0];
    let n = 1;
    for (let i = 1; i < grid.length; i++) {
      if (grid[i] === prev) n++;
      else {
        runs.push(prev, n);
        prev = grid[i];
        n = 1;
      }
    }
    runs.push(prev, n);
    return {
      v: 1,
      name: this.meta.name,
      author: this.meta.author,
      note: this.meta.note,
      w,
      h,
      tile,
      theme: this.meta.theme | 0,
      rules: { ...this.meta.rules },
      arena: this.arena ? { ...this.arena } : null,
      goal: this.goal ? { ...this.goal } : null,
      start: { x: Math.round(this.start.x), y: Math.round(this.start.y) },
      runs,
      spawns: this.spawns.map((s) => ({ ...s })),
      decor: this.decor.map((d) => ({ ...d })),
    };
  }

  setMeta(patch) {
    this.meta = { ...this.meta, ...patch, rules: { ...this.meta.rules, ...(patch.rules || {}) } };
    this.markDirty(true);
  }

  stats() {
    const HK = window.HK;
    const grid = HK.grid();
    let solid = 0;
    let spike = 0;
    for (const v of grid) {
      if (v === 1) solid++;
      else if (v === 3) spike++;
    }
    return {
      solid,
      spike,
      coins: this.spawns.filter((s) => s.t === 'coin').length,
      enemies: this.spawns.filter((s) => ['crawler', 'floater', 'piranha'].includes(s.t)).length,
      spawns: this.spawns.length,
    };
  }

  markDirty(v) {
    this.dirty = v;
    this.onDirty(v);
  }

  /* ---------------- 烘焙（实景预览） ---------------- */

  /** 把当前网格重新烘焙成游戏里的地形贴图 */
  rebake() {
    if (!this.open_) return;
    clearTimeout(this._bakeTimer);
    this._bakeTimer = setTimeout(() => {
      const t0 = performance.now();
      const HK = window.HK;
      try {
        // 只重烘地形：把世界网格原样喂回 be()，不动实体
        HK.rebuildTerrainOnly?.();
      } catch (e) {
        console.warn(e);
      }
      this.bakeMs = Math.round(performance.now() - t0);
      this.changedCells.clear();
      this.onStatus(`实景烘焙 ${this.bakeMs}ms`);
    }, 220);
  }

  /* ---------------- 视图 ---------------- */

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = this.cv.getBoundingClientRect();
    this.cv.width = Math.max(1, Math.round(r.width * dpr));
    this.cv.height = Math.max(1, Math.round(r.height * dpr));
    this.dpr = dpr;
  }

  fit() {
    const { w, h } = this.mapMeta;
    const r = this.cv.getBoundingClientRect();
    const z = Math.min(r.width / (w * 32), r.height / (h * 32)) * 0.98;
    this.cam.z = Math.min(1.4, Math.max(0.12, z));
    this.cam.x = (w * 32 - r.width / this.cam.z) / 2;
    this.cam.y = (h * 32 - r.height / this.cam.z) / 2;
  }

  centerOn(tx, ty) {
    const r = this.cv.getBoundingClientRect();
    this.cam.x = tx * 32 - r.width / this.cam.z / 2;
    this.cam.y = ty * 32 - r.height / this.cam.z / 2;
    this.clampCam();
  }

  clampCam() {
    const { w, h } = this.mapMeta;
    const r = this.cv.getBoundingClientRect();
    const vw = r.width / this.cam.z;
    const vh = r.height / this.cam.z;
    this.cam.x = Math.max(-vw * 0.1, Math.min(w * 32 - vw * 0.9, this.cam.x));
    this.cam.y = Math.max(-vh * 0.1, Math.min(h * 32 - vh * 0.9, this.cam.y));
  }

  screenToWorld(sx, sy) {
    return { x: this.cam.x + sx / this.cam.z, y: this.cam.y + sy / this.cam.z };
  }

  screenToTile(sx, sy) {
    const w = this.screenToWorld(sx, sy);
    return { tx: Math.floor(w.x / 32), ty: Math.floor(w.y / 32) };
  }

  /* ---------------- 输入 ---------------- */

  _bind() {
    const cv = this.cv;
    this._onPointerDown = (e) => this.pointerDown(e);
    this._onPointerMove = (e) => this.pointerMove(e);
    this._onPointerUp = (e) => this.pointerUp(e);
    this._onWheel = (e) => this.wheel(e);
    this._onContext = (e) => e.preventDefault();
    this._onKeyDown = (e) => {
      if (e.code === 'Space') this.spaceDown = true;
      if (!this.open_) return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        e.shiftKey ? this.redo() : this.undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        this.redo();
      }
      if (e.code === 'KeyG') this.showGrid = !this.showGrid;
    };
    this._onKeyUp = (e) => {
      if (e.code === 'Space') this.spaceDown = false;
    };
    cv.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    cv.addEventListener('wheel', this._onWheel, { passive: false });
    cv.addEventListener('contextmenu', this._onContext);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this._onResize = () => {
      if (!this.open_) return;
      this.resize();
    };
    window.addEventListener('resize', this._onResize);
  }

  localPoint(e) {
    const r = this.cv.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  }

  pointerDown(e) {
    if (!this.open_) return;
    const { sx, sy } = this.localPoint(e);
    const { tx, ty } = this.screenToTile(sx, sy);
    this.hover = { tx, ty, sx, sy };
    this.pointers.set(e.pointerId, { sx, sy });

    // 双指：进入缩放/平移手势
    if (this.pointers.size === 2) {
      this.cancelLongPress();
      if (this.paint) {
        const p = this.paint;
        this.paint = null;
        if (p.mode === 'rect' && p.rect) this.commitCells(this.applyRect(p.rect, p.value));
        else this.commitCells(p.cells);
      }
      this.panning = null;
      const [a, b] = [...this.pointers.values()];
      this.gesture = {
        d0: Math.hypot(a.sx - b.sx, a.sy - b.sy) || 1,
        mid0: { x: (a.sx + b.sx) / 2, y: (a.sy + b.sy) / 2 },
        cam0: { ...this.cam },
      };
      return;
    }
    // 三指及以上先忽略，避免误触
    if (this.pointers.size > 2) return;

    // 触屏长按 = 右键（擦除 / 删实体）
    if (e.pointerType === 'touch') {
      this.longPress = setTimeout(() => {
        this.longPress = null;
        if (this.paint) {
          const p = this.paint;
          this.paint = null;
          this.commitCells(p.cells);
        }
        if (this.tool === 'entity' || this.tool === 'goal') this.removeEntityAt(tx, ty);
        else this.eraseAt(tx, ty);
      }, 520);
    }

    // 双击缩放
    const now = performance.now();
    if (e.pointerType === 'touch') {
      if (now - this.tapInfo.t < 320 && Math.hypot(sx - this.tapInfo.x, sy - this.tapInfo.y) < 40) {
        this.tapInfo.t = 0;
        this.zoomAt(sx, sy, this.cam.z > 1.2 ? 0.4 / this.cam.z : 1.8);
        return;
      }
      this.tapInfo = { t: now, x: sx, y: sy };
    }
    if (e.button === 1 || this.spaceDown || this.tool === 'pan') {
      this.panning = { sx, sy, cx: this.cam.x, cy: this.cam.y };
      this.cv.setPointerCapture?.(e.pointerId);
      return;
    }
    if (e.button === 2) {
      if (this.tool === 'entity') {
        this.removeEntityAt(tx, ty);
        return;
      }
      this.beginPaint('erase');
      return;
    }
    if (e.altKey) {
      this.pickTile(tx, ty);
      return;
    }
    if (this.tool === 'entity') {
      this.placeEntity(tx, ty);
      return;
    }
    if (this.tool === 'start') {
      this.setStartAt(tx, ty);
      return;
    }
    if (this.tool === 'arena') {
      this.beginPaint('arena');
      return;
    }
    if (this.tool === 'goal') {
      const gy = findGround(tx, ty);
      this.goal = { x: tx * 32 + 16, y: (gy >= 0 ? gy : ty + 1) * 32 };
      this.markDirty(true);
      this.onStatus('终点 → ' + tx + ',' + ty);
      return;
    }
    if (this.tool === 'fill') {
      this.floodFill(tx, ty, this.tile);
      return;
    }
    this.beginPaint(this.tool === 'rect' ? 'rect' : 'brush');
  }

  pointerMove(e) {
    if (!this.open_) return;
    const { sx, sy } = this.localPoint(e);
    const { tx, ty } = this.screenToTile(sx, sy);
    const prev = { sx: this.hover.sx, sy: this.hover.sy };
    this.hover = { tx, ty, sx, sy };
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { sx, sy });

    // 双指：以两指中点为锚点缩放，同时跟着中点平移
    if (this.gesture && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.sx - b.sx, a.sy - b.sy) || 1;
      const mid = { x: (a.sx + b.sx) / 2, y: (a.sy + b.sy) / 2 };
      const g = this.gesture;
      const z = Math.max(0.12, Math.min(3, (g.cam0.z * d) / g.d0));
      const wx = g.cam0.x + g.mid0.x / g.cam0.z;
      const wy = g.cam0.y + g.mid0.y / g.cam0.z;
      this.cam.z = z;
      this.cam.x = wx - mid.x / z;
      this.cam.y = wy - mid.y / z;
      this.clampCam();
      return;
    }
    if (this.longPress && Math.hypot(sx - prev.sx, sy - prev.sy) > 24) this.cancelLongPress();
    if (this.panning) {
      this.cam.x = this.panning.cx - (sx - this.panning.sx) / this.cam.z;
      this.cam.y = this.panning.cy - (sy - this.panning.sy) / this.cam.z;
      this.clampCam();
      return;
    }
    if (this.paint) this.paintTo(tx, ty);
  }

  pointerUp(e) {
    if (!this.open_) return;
    this.cancelLongPress();
    if (e && e.pointerId != null) this.pointers.delete(e.pointerId);
    if (this.gesture) {
      if (this.pointers.size < 2) this.gesture = null;
      return;
    }
    this.panning = null;
    if (!this.paint) return;
    const p = this.paint;
    this.paint = null;
    if (p.mode === 'arena') {
      if (p.rect && p.rect.x1 - p.rect.x0 >= 2) {
        this.arena = {
          x0: Math.min(p.rect.x0, p.rect.x1),
          x1: Math.max(p.rect.x0, p.rect.x1),
          floor: Math.max(p.rect.y0, p.rect.y1),
        };
        this.onStatus(`Boss 竞技场：x ${this.arena.x0}~${this.arena.x1}，地面行 ${this.arena.floor}`);
        this.markDirty(true);
      }
      return;
    }
    if (p.mode === 'rect' && p.rect) {
      this.commitCells(this.applyRect(p.rect, p.value));
      return;
    }
    this.commitCells(p.cells);
  }

  cancelLongPress() {
    if (this.longPress) {
      clearTimeout(this.longPress);
      this.longPress = null;
    }
  }

  /** 单格擦除（带撤销） */
  eraseAt(tx, ty) {
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return;
    const before = HK.getTile(tx, ty);
    if (!before) return;
    HK.setTile(tx, ty, 0);
    this.undoStack.push({ type: 'cells', cells: [{ i: ty * w + tx, x: tx, y: ty, before, after: 0 }] });
    this.redoStack = [];
    this.markDirty(true);
    this.rebake();
    this.onStatus('擦掉一格');
  }

  /** 以屏幕点为中心缩放（双击 / 按钮用） */
  zoomAt(sx, sy, factor) {
    const before = this.screenToWorld(sx, sy);
    this.cam.z = Math.max(0.12, Math.min(3, this.cam.z * factor));
    const after = this.screenToWorld(sx, sy);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
    this.clampCam();
  }

  /** 按屏幕比例缩放（工具栏 + / − 用） */
  zoomBy(factor) {
    const r = this.cv.getBoundingClientRect();
    this.zoomAt(r.width / 2, r.height / 2, factor);
  }

  wheel(e) {
    if (!this.open_) return;
    e.preventDefault();
    const { sx, sy } = this.localPoint(e);
    const before = this.screenToWorld(sx, sy);
    const factor = e.deltaY > 0 ? 0.88 : 1.12;
    this.cam.z = Math.max(0.12, Math.min(3, this.cam.z * factor));
    const after = this.screenToWorld(sx, sy);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
  }

  /* ---------------- 绘制笔触 ---------------- */

  beginPaint(mode) {
    this.paint = { mode, cells: new Map(), rect: null, value: mode === 'erase' ? 0 : this.tile };
    this.paintTo(this.hover.tx, this.hover.ty);
  }

  paintTo(tx, ty) {
    const p = this.paint;
    if (!p) return;
    if (p.mode === 'rect' || p.mode === 'arena') {
      p.rect = {
        x0: p.start?.x0 ?? this.hover.tx,
        y0: p.start?.y0 ?? this.hover.ty,
        x1: tx,
        y1: ty,
      };
      if (!p.start) p.start = { x0: this.hover.tx, y0: this.hover.ty };
      return;
    }
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    const last = p.last;
    const line = last ? bresenham(last.x, last.y, tx, ty) : [[tx, ty]];
    for (const [x, y] of line) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (!p.cells.has(i)) p.cells.set(i, { i, x, y, before: HK.getTile(x, y) });
      const cur = p.cells.get(i);
      cur.after = p.value;
      HK.setTile(x, y, p.value);
      this.changedCells.add(i);
    }
    p.last = { x: tx, y: ty };
  }

  applyRect(rect, value) {
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    const x0 = Math.max(0, Math.min(rect.x0, rect.x1));
    const x1 = Math.min(w - 1, Math.max(rect.x0, rect.x1));
    const y0 = Math.max(0, Math.min(rect.y0, rect.y1));
    const y1 = Math.min(h - 1, Math.max(rect.y0, rect.y1));
    const cells = new Map();
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        const before = HK.getTile(x, y);
        HK.setTile(x, y, value);
        cells.set(i, { i, x, y, before, after: value });
        this.changedCells.add(i);
      }
    return cells;
  }

  commitCells(cells) {
    if (!cells || cells.size === 0) return;
    const arr = [...cells.values()].filter((c) => c.before !== c.after);
    if (!arr.length) return;
    this.undoStack.push({ type: 'cells', cells: arr });
    if (this.undoStack.length > 120) this.undoStack.shift();
    this.redoStack = [];
    this.markDirty(true);
    this.rebake();
  }

  floodFill(tx, ty, value) {
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    const target = HK.getTile(tx, ty);
    if (target === value) return;
    const cells = new Map();
    const stack = [[tx, ty]];
    const seen = new Set();
    while (stack.length && cells.size < 20000) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (seen.has(i)) continue;
      seen.add(i);
      if (HK.getTile(x, y) !== target) continue;
      cells.set(i, { i, x, y, before: target, after: value });
      HK.setTile(x, y, value);
      this.changedCells.add(i);
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    this.undoStack.push({ type: 'cells', cells: [...cells.values()] });
    this.redoStack = [];
    this.markDirty(true);
    this.rebake();
    this.onStatus(`油漆桶：填了 ${cells.size} 格`);
  }

  pickTile(tx, ty) {
    const v = window.HK.getTile(tx, ty);
    this.tile = v;
    this.tool = 'brush';
    this.onStatus(`取样瓦片 ${v} ${TILE_BY_ID[v]?.name || ''}`);
  }

  /* ---------------- 实体 / 出生点 / 竞技场 ---------------- */

  placeEntity(tx, ty) {
    const { w, h } = this.mapMeta;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return;
    const HK = window.HK;
    const info = ENTITY_MAP[this.entity];
    let y;
    if (this.entity === 'coin' || this.entity === 'floater' || this.entity === 'piranha') y = ty * 32 + 16;
    else {
      // 落到下方第一个实心格顶部
      const gy = findGround(tx, ty);
      y = gy >= 0 ? gy * 32 : ty * 32 + 32;
    }
    const s = { t: this.entity, x: tx * 32 + 16, y };
    if (this.entity === 'weapon') s.w = this.weapon || 'shell';
    if (this.entity === 'tablet') {
      s.title = '旅人碑';
      s.text = this.tabletText || (this.meta.author ? `${this.meta.author} 到此一游。` : '这里什么也没写。');
    }
    this.spawns.push(s);
    this.undoStack.push({ type: 'spawnAdd', spawn: s });
    this.redoStack = [];
    this.markDirty(true);
    this.onStatus(`放置 ${info?.name || this.entity} @ ${tx},${ty}`);
  }

  removeEntityAt(tx, ty) {
    const wx = tx * 32 + 16;
    const wy = ty * 32 + 16;
    let best = -1;
    let bestD = 1e9;
    this.spawns.forEach((s, i) => {
      const d = Math.hypot(s.x - wx, s.y - wy);
      if (d < bestD && d < 40) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) {
      const [spawn] = this.spawns.splice(best, 1);
      this.undoStack.push({ type: 'spawnRemove', spawn, index: best });
      this.redoStack = [];
      this.markDirty(true);
      this.onStatus(`删除 ${ENTITY_MAP[spawn.t]?.name || spawn.t}`);
    }
  }

  setStartAt(tx, ty) {
    const gy = findGround(tx, ty);
    this.start = { x: tx * 32 + 16, y: (gy >= 0 ? gy : ty + 1) * 32 };
    this.markDirty(true);
    this.onStatus(`出生点 → ${tx},${ty}`);
  }

  /* ---------------- 撤销 / 重做 ---------------- */

  undo() {
    const op = this.undoStack.pop();
    if (!op) return;
    this.applyInverse(op);
    this.redoStack.push(op);
    this.markDirty(true);
    this.rebake();
    this.onStatus('撤销');
  }

  redo() {
    const op = this.redoStack.pop();
    if (!op) return;
    this.reapply(op);
    this.undoStack.push(op);
    this.markDirty(true);
    this.rebake();
    this.onStatus('重做');
  }

  applyInverse(op) {
    const HK = window.HK;
    if (op.type === 'cells') for (const c of op.cells) HK.setTile(c.x, c.y, c.before);
    else if (op.type === 'spawnAdd') {
      const i = this.spawns.indexOf(op.spawn);
      if (i >= 0) this.spawns.splice(i, 1);
    } else if (op.type === 'spawnRemove') this.spawns.splice(op.index, 0, op.spawn);
  }

  reapply(op) {
    const HK = window.HK;
    if (op.type === 'cells') for (const c of op.cells) HK.setTile(c.x, c.y, c.after);
    else if (op.type === 'spawnAdd') this.spawns.push(op.spawn);
    else if (op.type === 'spawnRemove') {
      const i = this.spawns.indexOf(op.spawn);
      if (i >= 0) this.spawns.splice(i, 1);
    }
  }

  clearTiles() {
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    const cells = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const before = HK.getTile(x, y);
        if (before !== 0) {
          cells.push({ i: y * w + x, x, y, before, after: 0 });
          HK.setTile(x, y, 0);
        }
      }
    this.undoStack.push({ type: 'cells', cells });
    this.redoStack = [];
    this.markDirty(true);
    this.rebake();
    this.onStatus('已清空地形');
  }

  stampGround(row = 62) {
    const HK = window.HK;
    const { w, h } = this.mapMeta;
    const cells = [];
    for (let x = 0; x < w; x++)
      for (let y = row; y < h; y++) {
        const before = HK.getTile(x, y);
        if (before !== 1) {
          cells.push({ i: y * w + x, x, y, before, after: 1 });
          HK.setTile(x, y, 1);
        }
      }
    this.undoStack.push({ type: 'cells', cells });
    this.redoStack = [];
    this.markDirty(true);
    this.rebake();
    this.onStatus(`铺了一层地面（第 ${row} 行起）`);
  }

  /* ---------------- 渲染 ---------------- */

  _loop() {
    const tick = () => {
      if (this.open_) this.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  render() {
    const c = this.ctx;
    const dpr = this.dpr || 1;
    const cw = this.cv.width;
    const ch = this.cv.height;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const VW = cw / dpr;
    const VH = ch / dpr;
    c.clearRect(0, 0, VW, VH);
    const bgGrad = c.createLinearGradient(0, 0, 0, VH);
    bgGrad.addColorStop(0, '#0a2226');
    bgGrad.addColorStop(0.55, '#061517');
    bgGrad.addColorStop(1, '#030b0c');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, VW, VH);

    const z = this.cam.z;
    const { w, h } = this.mapMeta;

    // 1) 实景烘焙底图
    const art = window.HK.terrainCanvas();
    if (this.showArt && art && art.width > 1) {
      c.imageSmoothingEnabled = z < 0.99;
      c.drawImage(art, this.cam.x, this.cam.y, VW / z, VH / z, 0, 0, VW, VH);
      // 一层辉光，把地形从背景里「点亮」一点（游戏里是灯光层干的活）
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.28;
      c.drawImage(art, this.cam.x, this.cam.y, VW / z, VH / z, 0, 0, VW, VH);
      c.restore();
    }

    // 2) 扁平瓦片（没有底图时全画；有底图时只画刚改过的格子）
    const grid = window.HK.grid();
    const showAllFlat = !this.showArt || !art || art.width <= 1;
    const x0 = Math.max(0, Math.floor(this.cam.x / 32));
    const y0 = Math.max(0, Math.floor(this.cam.y / 32));
    const x1 = Math.min(w - 1, Math.ceil((this.cam.x + VW / z) / 32));
    const y1 = Math.min(h - 1, Math.ceil((this.cam.y + VH / z) / 32));
    const ts = 32 * z;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        const v = grid[i];
        const sx = (x * 32 - this.cam.x) * z;
        const sy = (y * 32 - this.cam.y) * z;
        {
          const info = TILE_BY_ID[v];
          if (v && info) {
            // 有实景底图时用半透明覆盖（保证读得清），没有底图就实色
            const base = showAllFlat ? 1 : this.changedCells.has(i) ? 0.92 : 0.42;
            c.globalAlpha = info.ghost ? base * 0.5 : base;
            c.fillStyle = info.color;
            c.fillRect(sx, sy, ts + 0.5, ts + 0.5);
            if (info.top) {
              c.fillStyle = info.top;
              c.fillRect(sx, sy, ts + 0.5, Math.max(1, ts * 0.16));
            }
            if (v === 7) {
              c.fillStyle = 'rgba(20,20,10,.65)';
              c.font = `${Math.max(8, ts * 0.6)}px serif`;
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText('?', sx + ts / 2, sy + ts * 0.55);
            }
            c.globalAlpha = 1;
          } else if (this.changedCells.has(i)) {
            c.fillStyle = 'rgba(255,90,90,.18)';
            c.fillRect(sx, sy, ts + 0.5, ts + 0.5);
          }
        }
      }
    }

    // 3) 网格
    if (this.showGrid && z > 0.22) {
      c.strokeStyle = 'rgba(140,220,200,.10)';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = x0; x <= x1 + 1; x++) {
        const sx = Math.round((x * 32 - this.cam.x) * z) + 0.5;
        c.moveTo(sx, 0);
        c.lineTo(sx, VH);
      }
      for (let y = y0; y <= y1 + 1; y++) {
        const sy = Math.round((y * 32 - this.cam.y) * z) + 0.5;
        c.moveTo(0, sy);
        c.lineTo(VW, sy);
      }
      c.stroke();
    }

    // 4) 竞技场
    if (this.arena) {
      const { x0: ax0, x1: ax1, floor } = this.arena;
      const sx = (ax0 * 32 - this.cam.x) * z;
      const sy = ((floor - 16) * 32 - this.cam.y) * z;
      const sw = ((ax1 - ax0 + 1) * 32) * z;
      const sh = (16 * 32) * z;
      c.fillStyle = 'rgba(255,110,170,.07)';
      c.fillRect(sx, sy, sw, sh);
      c.strokeStyle = 'rgba(255,110,170,.8)';
      c.setLineDash([6, 5]);
      c.lineWidth = 1.5;
      c.strokeRect(sx, sy, sw, sh);
      c.setLineDash([]);
      c.fillStyle = 'rgba(255,150,195,.95)';
      c.font = '12px system-ui';
      c.fillText('BOSS 竞技场', sx + 6, sy + 16);
    }

    // 5) 实体
    if (this.showEntities) {
      for (const s of this.spawns) {
        const info = ENTITY_MAP[s.t];
        const px = (s.x - this.cam.x) * z;
        const py = (s.y - this.cam.y) * z;
        if (px < -40 || py < -40 || px > VW + 40 || py > VH + 40) continue;
        c.beginPath();
        c.arc(px, py, Math.max(3, 9 * z), 0, Math.PI * 2);
        c.fillStyle = info?.color || '#fff';
        c.globalAlpha = 0.92;
        c.fill();
        c.globalAlpha = 1;
        if (z > 0.45) {
          c.fillStyle = '#04100e';
          c.font = `bold ${Math.max(8, 11 * z)}px system-ui`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText((info?.name || s.t).slice(0, 1), px, py + 0.5);
        }
      }
    }

    // 6) 终点
    if (this.goal) {
      const px = (this.goal.x - this.cam.x) * z;
      const py = (this.goal.y - this.cam.y) * z;
      c.save();
      const halo = c.createRadialGradient(px, py - 16 * z, 2, px, py - 16 * z, 46 * z);
      halo.addColorStop(0, 'rgba(190,255,225,.55)');
      halo.addColorStop(1, 'rgba(80,200,160,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.ellipse(px, py - 16 * z, 46 * z, 16 * z, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b8ffe0';
      c.strokeStyle = '#0a3b2a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px, py - 58 * z);
      c.bezierCurveTo(px + 12 * z, py - 40 * z, px + 12 * z, py - 16 * z, px, py - 4 * z);
      c.bezierCurveTo(px - 12 * z, py - 16 * z, px - 12 * z, py - 40 * z, px, py - 58 * z);
      c.closePath();
      c.fill();
      c.stroke();
      if (z > 0.5) {
        c.fillStyle = '#b8ffe0';
        c.font = '11px system-ui';
        c.textAlign = 'left';
        c.fillText('终点', px + 8, py - 62 * z);
      }
      c.restore();
    }

    // 7) 出生点
    {
      const px = (this.start.x - this.cam.x) * z;
      const py = (this.start.y - this.cam.y) * z;
      c.strokeStyle = '#ff6b6b';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px, py - 26 * z);
      c.stroke();
      c.fillStyle = '#ff6b6b';
      c.beginPath();
      c.moveTo(px, py - 26 * z);
      c.lineTo(px + 18 * z, py - 20 * z);
      c.lineTo(px, py - 14 * z);
      c.closePath();
      c.fill();
      if (z > 0.5) {
        c.font = '11px system-ui';
        c.textAlign = 'left';
        c.fillText('出生点', px + 6, py - 30 * z);
      }
    }

    // 7) 笔刷光标
    const { tx, ty, sx, sy } = this.hover;
    if (tx >= 0 && ty >= 0 && tx < w && ty < h) {
      c.strokeStyle = this.tool === 'erase' ? 'rgba(255,120,120,.9)' : 'rgba(160,255,220,.9)';
      c.lineWidth = 1.5;
      c.strokeRect((tx * 32 - this.cam.x) * z + 0.5, (ty * 32 - this.cam.y) * z + 0.5, ts, ts);
      if (this.tool === 'entity') {
        const info = ENTITY_MAP[this.entity];
        c.fillStyle = info?.color || '#fff';
        c.globalAlpha = 0.5;
        c.beginPath();
        c.arc(sx, sy, 8, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }
    }
    if (this.paint?.rect) {
      const r = this.paint.rect;
      const rx = (Math.min(r.x0, r.x1) * 32 - this.cam.x) * z;
      const ry = (Math.min(r.y0, r.y1) * 32 - this.cam.y) * z;
      const rw = (Math.abs(r.x1 - r.x0) + 1) * 32 * z;
      const rh = (Math.abs(r.y1 - r.y0) + 1) * 32 * z;
      c.fillStyle = this.paint.mode === 'arena' ? 'rgba(255,110,170,.15)' : 'rgba(160,255,220,.15)';
      c.fillRect(rx, ry, rw, rh);
      c.strokeStyle = this.paint.mode === 'arena' ? '#ff6faa' : '#a0ffdc';
      c.strokeRect(rx, ry, rw, rh);
    }

    // 8) HUD 信息
    const hud = `${this.tool}  格 ${tx},${ty}  ×${z.toFixed(2)}  瓦片=${window.HK.getTile(tx, ty)}`;
    c.font = '12px ui-monospace, monospace';
    const tw = c.measureText(hud).width + 24;
    c.fillStyle = 'rgba(6,20,18,.72)';
    c.fillRect(VW - tw - 10, VH - 40, tw, 24);
    c.fillStyle = '#8ff0c0';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(hud, VW - tw + 2, VH - 28);
  }
}

function bresenham(x0, y0, x1, y1) {
  const pts = [];
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 4096; guard++) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
  return pts;
}

function findGround(tx, ty) {
  const HK = window.HK;
  const { h } = HK.meta();
  for (let y = ty; y < h; y++) {
    const v = HK.getTile(tx, y);
    if (solidIds.has(v) || breakableIds.has(v)) return y;
  }
  return -1;
}

export { ENTITY_INFO, TILE_INFO };
