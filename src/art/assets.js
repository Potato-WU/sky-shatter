// 像素素材加载与绘制（SunnyLand · ansimuz · CC0）
// 素材来源：https://ansimuz.itch.io/sunny-land-pixel-game-art （public-license.pdf = CC0）
export const MANIFEST = {
  foxyIdle: { src: 'assets/art/foxy-idle.png', fw: 33, fh: 32, n: 4 },
  foxyRun: { src: 'assets/art/foxy-run.png', fw: 33, fh: 32, n: 6 },
  foxyJump: { src: 'assets/art/foxy-jump.png', fw: 33, fh: 32, n: 2 },
  foxyRoll: { src: 'assets/art/foxy-roll.png', fw: 33, fh: 32, n: 4 },
  foxyWall: { src: 'assets/art/foxy-wall.png', fw: 33, fh: 32, n: 2 },
  foxyHurt: { src: 'assets/art/foxy-hurt.png', fw: 33, fh: 32, n: 2 },
  foxyDizzy: { src: 'assets/art/foxy-dizzy.png', fw: 33, fh: 32, n: 6 },
  foxyVictory: { src: 'assets/art/foxy-victory.png', fw: 33, fh: 32, n: 1 },
  opossum: { src: 'assets/art/opossum.png', fw: 36, fh: 28, n: 6 },
  eagle: { src: 'assets/art/eagle.png', fw: 40, fh: 41, n: 4 },
  frogIdle: { src: 'assets/art/frog-idle.png', fw: 35, fh: 32, n: 4 },
  frogJump: { src: 'assets/art/frog-jump.png', fw: 35, fh: 32, n: 3 },
  gem: { src: 'assets/art/gem.png', fw: 15, fh: 13, n: 5 },
  enemyDeath: { src: 'assets/art/enemy-death.png', fw: 30, fh: 41, n: 8 },
  heroineIdle: { src: 'assets/art/heroine-idle.png', fw: 128, fh: 64, n: 4 },
  heroineRun: { src: 'assets/art/heroine-run.png', fw: 128, fh: 64, n: 7 },
  heroineJump: { src: 'assets/art/heroine-jump.png', fw: 128, fh: 64, n: 4 },
  heroineAttack: { src: 'assets/art/heroine-attack.png', fw: 128, fh: 64, n: 5 },
  crowIdle: { src: 'assets/art/crow-idle.png', fw: 48, fh: 48, n: 3 },
  crowFly: { src: 'assets/art/crow-fly.png', fw: 48, fh: 48, n: 2 },
  houndRun: { src: 'assets/art/hound-run.png', fw: 64, fh: 48, n: 5 },
  houndIdle: { src: 'assets/art/hound-idle.png', fw: 64, fh: 48, n: 11 },
  fireskull: { src: 'assets/art/fireskull.png', fw: 128, fh: 112, n: 6 },
  knightIdle: { src: 'assets/art/knight-idle.png', fw: 128, fh: 96, n: 4 },
  knightAttack: { src: 'assets/art/knight-attack.png', fw: 128, fh: 96, n: 2 },
  knightJump: { src: 'assets/art/knight-jump.png', fw: 128, fh: 96, n: 4 },
  ogreIdle: { src: 'assets/art/ogre-idle.png', fw: 144, fh: 80, n: 4 },
  ogreAttack: { src: 'assets/art/ogre-attack.png', fw: 144, fh: 80, n: 7 },
  ogreWalk: { src: 'assets/art/ogre-walk.png', fw: 144, fh: 80, n: 6 },
  wolfIdle: { src: 'assets/art/wolf-idle.png', fw: 96, fh: 76, n: 5 },
  wolfRun: { src: 'assets/art/wolf-run.png', fw: 96, fh: 76, n: 6 },
  tileset: { src: 'assets/art/tileset.png', fw: 16, fh: 16, n: 1 },
  bgBack: { src: 'assets/art/bg-back.png', fw: 384, fh: 240, n: 1 },
  bgMiddle: { src: 'assets/art/bg-middle.png', fw: 176, fh: 368, n: 1 },
  bgProps: { src: 'assets/art/bg-props.png', fw: 416, fh: 224, n: 1 },
  propBush: { src: 'assets/art/prop-bush.png', fw: 46, fh: 28, n: 1 },
  propShrooms: { src: 'assets/art/prop-shrooms.png', fw: 16, fh: 15, n: 1 },
  propRock: { src: 'assets/art/prop-rock.png', fw: 53, fh: 53, n: 1 },
};

export const IMG = {};
let ready = false;
export const isArtReady = () => ready;

export function loadArt(base = '') {
  const jobs = Object.entries(MANIFEST).map(
    ([key, def]) =>
      new Promise((resolve) => {
        const im = new Image();
        im.onload = () => {
          IMG[key] = im;
          resolve(true);
        };
        im.onerror = () => {
          console.warn('[art] 载入失败', key, def.src);
          resolve(false);
        };
        im.src = (window.__ART_EMBED__ && window.__ART_EMBED__[def.src]) || base + def.src;
      }),
  );
  return Promise.all(jobs).then((r) => {
    ready = r.every(Boolean);
    console.log('[art] SunnyLand 素材就绪', ready);
    return ready;
  });
}

/* ---------- 白色剪影缓存（受击闪白 / 冲刺残影用） ---------- */
const tintCache = new Map();
/** grade: 把素材整体调成场景色（source-atop 叠色，只影响不透明像素） */
function gradedFrame(key, frame, color, strength) {
  const ck = key + ':' + frame + ':g' + color + strength;
  if (tintCache.has(ck)) return tintCache.get(ck);
  const def = MANIFEST[key];
  const img = IMG[key];
  if (!img) return null;
  const cv = document.createElement('canvas');
  cv.width = def.fw;
  cv.height = def.fh;
  const cx = cv.getContext('2d');
  cx.imageSmoothingEnabled = false;
  cx.drawImage(img, frame * def.fw, 0, def.fw, def.fh, 0, 0, def.fw, def.fh);
  cx.globalCompositeOperation = 'source-atop';
  cx.globalAlpha = strength;
  cx.fillStyle = color;
  cx.fillRect(0, 0, def.fw, def.fh);
  tintCache.set(ck, cv);
  return cv;
}

function tintedFrame(key, frame, color) {
  const ck = key + ':' + frame + ':' + color;
  if (tintCache.has(ck)) return tintCache.get(ck);
  const def = MANIFEST[key];
  const img = IMG[key];
  if (!img) return null;
  const cv = document.createElement('canvas');
  cv.width = def.fw;
  cv.height = def.fh;
  const cx = cv.getContext('2d');
  cx.imageSmoothingEnabled = false;
  cx.drawImage(img, frame * def.fw, 0, def.fw, def.fh, 0, 0, def.fw, def.fh);
  cx.globalCompositeOperation = 'source-in';
  cx.fillStyle = color;
  cx.fillRect(0, 0, def.fw, def.fh);
  tintCache.set(ck, cv);
  return cv;
}

/**
 * 以「脚底中心」为锚点画一帧。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} key 素材 key
 * @param {number} frame 帧号
 * @param {number} x 脚底中心 X
 * @param {number} y 脚底 Y
 * @param {object} o { scale, flip, tint, alpha, rot, ox, oy }
 */
export function drawFrame(ctx, key, frame, x, y, o = {}) {
  const def = MANIFEST[key];
  if (!def || !IMG[key]) return false;
  const scale = o.scale ?? 1;
  const sxx = scale * (o.sx ?? 1);
  const syy = scale * (o.sy ?? 1);
  const w = def.fw * sxx;
  const h = def.fh * syy;
  const f = ((frame | 0) % def.n + def.n) % def.n;
  const src = o.tint
    ? tintedFrame(key, f, o.tint)
    : o.grade
      ? gradedFrame(key, f, o.grade, o.gradeStrength ?? 0.42)
      : IMG[key];
  if (!src) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(o.flip ? -1 : 1, 1);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.tint || o.grade) ctx.drawImage(src, -w / 2, -h, w, h);
  else ctx.drawImage(src, f * def.fw, 0, def.fw, def.fh, -w / 2, -h, w, h);
  ctx.restore();
  return true;
}

export function frameCount(key) {
  return MANIFEST[key]?.n ?? 1;
}
