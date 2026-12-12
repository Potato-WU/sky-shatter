/**
 * 打包发布：
 *   dist/index.html + bundle.js + assets/   多文件静态部署版（GitHub Pages / Cloudflare Pages / 静态服务器）
 *   dist/苍穹碎章.html                      单文件便携版（CSS + JS + 战役模板 + PNG 图集全内联）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, 'dist');
fs.mkdirSync(DIST, { recursive: true });

for (const f of fs.readdirSync(DIST)) {
  try {
    fs.rmSync(path.join(DIST, f), { recursive: true, force: true });
  } catch (e) {
    console.warn('skip locked', f, e.code);
  }
}

const bundlePath = path.join(DIST, 'bundle.js');
execSync(
  `npx --yes esbuild@0.23.1 src/main.js --bundle --format=iife --target=es2020 --minify=false --charset=utf8 --outfile="${bundlePath}"`,
  { cwd: ROOT, stdio: 'inherit' },
);
const bundle = fs.readFileSync(bundlePath, 'utf8');
const safeBundle = bundle.replace(/<\/script/gi, '<\\/script');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'src/ugc/style.css'), 'utf8');
const campaign = fs.readFileSync(path.join(ROOT, 'assets/campaign.level.json'), 'utf8');

// 1) 多文件版（GitHub Pages / Cloudflare Pages / 静态托管）
const multi = html
  .replace('<link rel="stylesheet" href="./src/ugc/style.css" />', `<style>\n${css}\n</style>`)
  .replace(
    '<script type="module" src="./src/main.js"></script>',
    `<script>window.__CAMPAIGN_TEMPLATE__ = ${campaign};</script>\n    <script src="./bundle.js" defer></script>`,
  );
fs.writeFileSync(path.join(DIST, 'index.html'), multi, 'utf8');

fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.writeFileSync(path.join(DIST, 'assets', 'campaign.level.json'), campaign, 'utf8');

for (const sub of ['audio', 'art']) {
  const srcDir = path.join(ROOT, 'assets', sub);
  const dstDir = path.join(DIST, 'assets', sub);
  if (fs.existsSync(srcDir)) {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const f of fs.readdirSync(srcDir)) {
      fs.copyFileSync(path.join(srcDir, f), path.join(dstDir, f));
    }
  }
}

// 2) 零门槛单文件便携版（file:// 直接双击畅玩，CSS / JS / 战役模板 / PNG 图集全内联）
const artDir = path.join(ROOT, 'assets/art');
const embed = {};
if (fs.existsSync(artDir)) {
  for (const f of fs.readdirSync(artDir)) {
    if (!f.endsWith('.png')) continue;
    const b64 = fs.readFileSync(path.join(artDir, f)).toString('base64');
    embed['assets/art/' + f] = 'data:image/png;base64,' + b64;
  }
}
const embedScript = `<script>window.__ART_EMBED__ = ${JSON.stringify(embed)};</script>`;

const single = html
  .replace('<link rel="stylesheet" href="./src/ugc/style.css" />', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="./src/main.js"></script>', '')
  .replace(
    '<canvas id="game"></canvas>',
    `<canvas id="game"></canvas>\n    <script>window.__CAMPAIGN_TEMPLATE__ = ${campaign};</script>\n    ${embedScript}\n    <script>\n${safeBundle}\n    </script>`,
  );
const singlePath = path.join(DIST, '苍穹碎章_零门槛试玩.html');
fs.writeFileSync(singlePath, single, 'utf8');

const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0) + ' KB';
console.log('dist/index.html              ', kb(path.join(DIST, 'index.html')));
console.log('dist/bundle.js               ', kb(bundlePath));
console.log('dist/苍穹碎章_零门槛试玩.html ', kb(singlePath));
