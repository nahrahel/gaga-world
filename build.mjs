// build.mjs: bundle src/ into dist/gaga-world.html (artifact body format) and dist/preview.html (full document).
// Usage: node build.mjs   (needs npx esbuild; three stays external and loads from the import map CDN)
import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src'), dist = join(root, 'dist');
mkdirSync(dist, { recursive: true });

execFileSync('npx', ['--no-install', 'esbuild', join(src, 'main.js'), '--bundle', '--format=esm', '--minify', '--target=es2022',
  '--external:three', '--external:three/addons/*', '--outfile=' + join(dist, 'app.js'), '--log-level=warning'], { stdio: 'inherit' });

let js = readFileSync(join(dist, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
let html = readFileSync(join(src, 'index.html'), 'utf8');
const css = readFileSync(join(src, 'styles.css'), 'utf8');

const link = /<link rel="stylesheet" href="styles\.css"\s*\/?>/;
const tag = /<script type="module" src="main\.js"><\/script>/;
if (!link.test(html)) throw new Error('index.html must contain <link rel="stylesheet" href="styles.css">');
if (!tag.test(html)) throw new Error('index.html must contain <script type="module" src="main.js"></script>');
html = html.replace(link, () => '<style>\n' + css + '\n</style>').replace(tag, () => '<script type="module">\n' + js + '\n</script>');

writeFileSync(join(dist, 'preview.html'), html);
// GitHub Pages serves the full document from the repository root.
writeFileSync(join(root, 'index.html'), html);
// Addresses. Every sub page is a small file with its own title and description (link previews read them), which hands
// the path to the app as ?route=; the app puts the clean address back with history.replaceState. Pages serves
// /explore from explore.html and /study/lena from study/lena.html. Any other path gets 404.html, which does the same.
const SITE = 'https://nahrahel.github.io/gaga-world/';
const { VOCAB, CLASS_SCRIPTS } = await import(join(src, 'vocab.js'));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HAND_OFF = `<script>
(function () {
  var l = window.location, keep = /\\.github\\.io$/.test(l.hostname) ? 1 : 0;
  var segs = l.pathname.split('/'), base = segs.slice(0, 1 + keep).join('/') + '/';
  var rest = segs.slice(1 + keep).join('/').replace(/\\.html$/, '').replace(/(^|\\/)index$/, '').replace(/\\/+$/, '');
  var q = l.search ? '&' + l.search.slice(1) : '';
  l.replace(base + (rest ? '?route=' + encodeURIComponent(rest) + q : (l.search || '')) + l.hash);
})();
</script>`;
const stub = (path, title, desc) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Gaga World">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE + path}"><link rel="canonical" href="${SITE + path}">
${HAND_OFF}
</head><body><noscript><a href="${SITE}">Gaga World</a> needs JavaScript.</noscript></body></html>
`;
for (const d of ['class', 'study']) rmSync(join(root, d), { recursive: true, force: true });
const pages = [
  ['explore', 'Explore · Gaga World', 'Walk the studio and add or release Gaga words yourself, at your own pace.'],
  ['transcript', 'Play a transcript · Gaga World', 'Paste a Gaga class transcript. The dancer performs its cues, and each take moves differently.'],
  ['class/index', 'Guided class · Gaga World', 'A guided Gaga class: words arrive one by one and you watch them stack on one dancer.'],
  ['study/index', 'Study one word · Gaga World', 'One Gaga word at a time, slowed down, with what to watch for.'],
  ...CLASS_SCRIPTS.map((c) => [`class/${c.id}`, `${c.title} · Gaga World`, `${c.title}${c.minutes ? `, ${c.minutes} minutes` : ''}. A guided Gaga class: words arrive one by one and you watch them stack.`]),
  ...VOCAB.map((v) => [`study/${v.id}`, `${v.word} · Gaga World`, `${v.word}: ${v.gloss.charAt(0).toLowerCase()}${v.gloss.slice(1)}. ${v.meaning || ''}`.trim()]),
];
for (const [path, title, desc] of pages) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path + '.html'), stub(path.replace(/(^|\/)index$/, ''), title, desc));
}
writeFileSync(join(root, '404.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Gaga World</title><meta name="robots" content="noindex">
${HAND_OFF}
</head><body></body></html>
`);

// Artifact body format: the host wraps the file in its own doctype/html/head/body skeleton.
const body = html
  .replace(/<!doctype html>/i, '')
  .replace(/<\/?html[^>]*>/gi, '')
  .replace(/<\/?head[^>]*>/gi, '')
  .replace(/<\/?body[^>]*>/gi, '')
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '')
  .trim();
// inside the artifact frame the address belongs to the host: no paths
writeFileSync(join(dist, 'gaga-world.html'), '<script>window.GAGA_ROUTES = false;</script>\n' + body + '\n');
console.log('built dist/gaga-world.html', Math.round(Buffer.byteLength(body) / 1024), 'KB');
