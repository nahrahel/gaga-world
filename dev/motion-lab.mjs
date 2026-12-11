// Motion lab runner: node dev/motion-lab.mjs [--out baseline] [--compare dev/lab/baseline.json] [--only idle,snake] [--no-png] [--prefix lab]
// Runs every scenario in dev/motion-lab.html (server http://127.0.0.1:5181 must be up), writes dev/lab/<out>.json and
// dev/lab/<out>.md, saves plots to dev/shots/<prefix>-*.png. Re-run against a rebuilt engine with --out after
// --compare dev/lab/baseline.json to get a before/after table.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire('/Users/nahrahellouis/context/playwright-parallel-browsers/package.json');
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const MATCH = arg('match', null); // run only the scenarios whose name contains this text
const OUT = arg('out', 'baseline'), CMP = arg('compare', null), ONLY = arg('only', null), PNG = !process.argv.includes('--no-png'), PFX = arg('prefix', 'lab');
const URL_ = arg('url', 'http://127.0.0.1:5181/dev/motion-lab.html');

const TIER1 = ['float', 'lunas', 'biba', 'lena', 'snake', 'flesh', 'balls', 'curves', 'shake', 'quake', 'boil', 'thick', 'time', 'groove', 'silly', 'explosive'];
const S = [];
S.push({ name: 'idle', layers: {} });
for (const id of TIER1) S.push({ name: id, layers: { [id]: 0.7 } });
for (const id of ['tashi', 'dolfi']) S.push({ name: id, layers: { [id]: 0.7 } }); // the other calm words (generator share only)
S.push({ name: 'snake@0.8', layers: { snake: 0.8 } });
S.push({ name: 'snake+float', layers: { snake: 0.8, float: 0.6 } });
S.push({ name: 'trans lena>snake', warmup: 2, duration: 40, events: [{ t: 10, set: { lena: 0.7 } }, { t: 25, set: { lena: 0 } }, { t: 26, set: { snake: 0.7 } }] });
S.push({ name: 'trans shake>float', warmup: 2, duration: 40, events: [{ t: 10, set: { shake: 0.7 } }, { t: 25, set: { shake: 0 } }, { t: 26, set: { float: 0.7 } }] });
S.push({ name: 'accents', warmup: 8, duration: 20, layers: { float: 0.4 }, events: [{ t: 14, accent: 'explosive' }, { t: 19, accent: 'explosive' }, { t: 24, accent: 'explosive' }] });
S.push({ name: 'stack4', layers: { float: 0.6, lunas: 0.6, lena: 0.6, snake: 0.6 } });
S.push({ name: 'stack4b', layers: { shake: 0.6, thick: 0.6, time: 0.6, groove: 0.5 } });
S.push({ name: 'edge dt', dtSeq: 'edge', layers: { float: 0.5, shake: 0.5 } });
// generator ablations: the word's own generator switched off, everything else identical
const ABL = ['float', 'lunas', 'lena', 'snake', 'balls', 'curves', 'shake', 'quake', 'boil', 'thick', 'groove', 'silly', 'biba', 'flesh', 'time', 'tashi', 'dolfi'];
for (const id of ABL) S.push({ name: `${id} (gen off)`, layers: { [id]: 0.7 }, ablate: [id], ablation: true });
S.push({ name: 'idle (repeat)', layers: {}, repeatOf: 'idle' });

// ---- wave 4: new words, dials, impulses, ensemble (appended: the scenarios above run exactly as before)
const W4 = ['oba', 'rope', 'engines', 'weight', 'space', 'soft'];
for (const id of W4) S.push({ name: id, layers: { [id]: 0.7 }, w4: 'word' });
S.push({ name: 'engines+snake', layers: { engines: 0.7, snake: 0.6 }, w4: 'word', ref: 'snake@0.6' });
S.push({ name: 'snake@0.6', layers: { snake: 0.6 }, w4: 'ref' });
S.push({ name: 'soft+float', layers: { soft: 0.7, float: 0.6 }, w4: 'word' });
for (const id of W4) S.push({ name: `${id} (gen off)`, layers: { [id]: 0.7 }, ablate: [id], ablation: true });
S.push({ name: 'engines+snake (gen off)', layers: { engines: 0.7, snake: 0.6 }, ablate: ['engines'], ablation: true });
const DL = { float: 0.6, snake: 0.5 };
S.push({ name: 'dials ref', layers: DL, w4: 'ref' });
for (const [n, d] of [['size 1.6', { size: 1.6 }], ['size 0.5', { size: 0.5 }], ['level -1', { level: -1 }], ['level +1', { level: 1 }], ['tempo 1.6', { tempo: 1.6 }], ['tempo 0.6', { tempo: 0.6 }],
  ['size 1.6 level -1', { size: 1.6, level: -1 }], ['size 1.6 tempo 1.6 level +1', { size: 1.6, tempo: 1.6, level: 1 }]]) S.push({ name: n, layers: DL, dials: d, w4: 'dial', ref: 'dials ref' });
S.push({ name: 'dial sweep', layers: DL, w4: 'dial', ref: 'dials ref', duration: 40, events: [{ t: 12, dials: { size: 1.6 } }, { t: 17, dials: { level: -1 } }, { t: 23, dials: { level: 1 } },
  { t: 29, dials: { tempo: 1.6, size: 0.5 } }, { t: 35, dials: { level: -1, tempo: 0.6 } }, { t: 41, dials: { size: 1, tempo: 1, level: 0 } }] });
const imp = (bone, ts, extra = {}) => ts.map(t => ({ t, impulse: { bone, ...extra } }));
S.push({ name: 'impulse hand_L', layers: {}, w4: 'impulse', ref: 'idle', events: imp('hand_L', [11, 17, 23, 29, 35]) });
S.push({ name: 'impulse head', layers: {}, w4: 'impulse', ref: 'idle', events: imp('head', [11, 17, 23, 29, 35]) });
S.push({ name: 'impulse foot_R', layers: {}, w4: 'impulse', ref: 'idle', events: imp('foot_R', [11, 17, 23, 29, 35]) });
S.push({ name: 'impulse spine03 + float', layers: { float: 0.6 }, w4: 'impulse', ref: 'float', events: [...imp('spine03', [11, 23]), ...imp('hand_R', [17, 29]), ...imp('upperarm_L', [35])] });
S.push({ name: 'impulse unknown', layers: {}, w4: 'impulse', ref: 'idle', events: [...imp('banana', [12]), ...imp('hand_L', [18], { who: 999 }), ...imp('index02_R', [24])] });
{ // spammed: 30 clicks a second for 2 s on five places, twice, plus a burst on one hand
  const ev = []; const bones = ['hand_L', 'hand_R', 'head', 'spine03', 'foot_L'];
  for (const t0 of [12, 26]) for (let i = 0; i < 60; i++) ev.push({ t: t0 + i / 30, impulse: { bone: bones[i % 5], strength: 1.5 }, quiet: i > 0 });
  for (let i = 0; i < 40; i++) ev.push({ t: 20 + i / 60, impulse: { bone: 'hand_R', strength: 1.5 }, quiet: i > 0 });
  S.push({ name: 'impulse spam', layers: { float: 0.5 }, w4: 'impulse', ref: 'float', events: ev });
}
S.push({ name: 'ensemble6', layers: { float: 0.6, snake: 0.5 }, ensemble: 5, w4: 'ensemble', ref: 'dials ref' });
S.push({ name: 'ensemble6 member', layers: { float: 0.6, snake: 0.5 }, ensemble: 5, track: 3, w4: 'ensemble', ref: 'dials ref' });
S.push({ name: 'ensemble6 member + oba', layers: { oba: 0.7 }, ensemble: 5, track: 2, w4: 'ensemble', ref: 'oba' });
// travel: one impulse per run, measured against a twin run without it (seeds 7, 8, 9)
const TRAVEL = ['hand_L', 'hand_R', 'head', 'foot_R', 'spine03', 'upperarm_L'];
for (const b of TRAVEL) for (const seed of [7, 8, 9]) S.push({ name: `travel ${b} s${seed}`, seed, warmup: 10, duration: 4, layers: {}, pair: true, events: [{ t: 10.5, impulse: { bone: b } }], travel: b });
for (const seed of [7, 8, 9]) S.push({ name: `travel hand_L+oba s${seed}`, seed, warmup: 10, duration: 4, layers: { oba: 0.6 }, pair: true, events: [{ t: 10.5, impulse: { bone: 'hand_L' } }], travel: 'hand_L+oba' });
S.push({ name: 'impulse hand_L (repeat)', layers: {}, events: imp('hand_L', [11, 17, 23, 29, 35]), repeatOf: 'impulse hand_L' });
S.push({ name: 'ensemble6 member (repeat)', layers: { float: 0.6, snake: 0.5 }, ensemble: 5, track: 3, repeatOf: 'ensemble6 member' });
S.push({ name: 'dial sweep (repeat)', layers: DL, duration: 40, events: S.find(x => x.name === 'dial sweep').events, repeatOf: 'dial sweep' });

// ---- wave 5: travel through the room (appended: the scenarios above run exactly as before)
const LONG = { bounds: { minX: -4, maxX: 4, minZ: -9, maxZ: 9 }, obstacles: [] };
const SQ = { bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }, obstacles: [] };
const ROOM2 = { bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 }, obstacles: [{ minX: -2.2, maxX: -1.2, minZ: -0.6, maxZ: 0.6 }, { minX: 1.5, maxX: 2.5, minZ: 1.0, maxZ: 2.2 }] };
const go = (t, fn, arg, who) => ({ t, go: { fn, arg, ...(who != null ? { who } : {}) } });
const straight = (gaitName, extra = {}) => ({ world: LONG, home: { x: 0, z: -7.5, h: 0 }, warmup: 4, duration: 22, w5: 'gait', gait: gaitName,
  events: [go(4.5, 'setGait', gaitName), go(5, 'walkTo', { x: 0, z: 7.5 })], ...extra });
// a square walked without stopping (the next corner is given before the last one is reached), then home and a rest
const SQUARE = [go(7, 'walkTo', { x: 2.5, z: 2.5 }), go(10.5, 'walkTo', { x: -2.5, z: 2.5 }), go(15, 'walkTo', { x: -2.5, z: -2.5 }), go(19.5, 'walkTo', { x: 2.5, z: -2.5 }), go(24, 'walkTo', { x: 0, z: 0 })];
const square = (extra = {}) => ({ world: SQ, home: { x: 0, z: 0, h: 0 }, warmup: 6, duration: 26, w5: 'square', ...extra, events: [...SQUARE, ...(extra.events || [])] });
S.push({ name: 'w5 world only', world: SQ, layers: {}, w5: 'still', sameAs: 'idle' });
for (const g of ['walk', 'strut', 'run']) S.push({ name: `w5 ${g} straight`, ...straight(g) });
S.push({ name: 'w5 run+thick', ...straight('run'), layers: { thick: 0.7 } });
S.push({ name: 'w5 strut+float', ...straight('strut'), layers: { float: 0.7 } });
S.push({ name: 'w5 walk+groove', ...straight('walk'), layers: { groove: 0.7 } });
{ // figure 8: two loops, a target every 1.9 s
  const pts = [[1.5, 1.5], [0, 3], [-1.5, 1.5], [0, 0], [1.5, -1.5], [0, -3], [-1.5, -1.5], [0, 0], [1.5, 1.5], [0, 3], [-1.5, 1.5], [0, 0]];
  const ev = pts.map(([x, z], i) => go(5 + 1.9 * i, 'walkTo', { x, z }));
  S.push({ name: 'w5 figure 8', world: SQ, home: { x: 0, z: 0, h: 0 }, warmup: 4, duration: 30, w5: 'path', events: ev });
  S.push({ name: 'w5 figure 8 (repeat)', world: SQ, home: { x: 0, z: 0, h: 0 }, warmup: 4, duration: 30, events: ev, repeatOf: 'w5 figure 8' });
}
S.push({ name: 'w5 steer reversal', world: LONG, home: { x: 0, z: -3, h: 0 }, warmup: 4, duration: 18, w5: 'steer',
  events: [go(5, 'steer', { x: 0, z: 1 }), go(9, 'steer', { x: 0, z: -1 }), go(13, 'steer', { x: 1, z: 0 }), go(16, 'steer', { x: 0, z: 1 }), go(19, 'steer', null)] });
S.push({ name: 'w5 stop and start', world: LONG, home: { x: 0, z: -7.5, h: 0 }, warmup: 4, duration: 18, w5: 'steer',
  events: [go(5, 'steer', { x: 0, z: 1 }), go(8, 'steer', null), go(9, 'steer', { x: 0, z: 1 }), go(11.5, 'steer', null), go(14, 'steer', { x: 0, z: 0.5 }), go(17, 'steer', null)] });
S.push({ name: 'w5 restart while settling', world: LONG, home: { x: 0, z: -7.5, h: 0 }, warmup: 4, duration: 16, w5: 'steer', layers: { lunas: 0.6 },
  events: [go(5, 'steer', { x: 0, z: 1 }), go(7.5, 'steer', null), go(9.1, 'steer', { x: 1, z: 0 }), go(11, 'steer', null), go(12.9, 'steer', { x: 0, z: -1 }), go(15, 'steer', null)] });
S.push({ name: 'w5 run stop', world: LONG, home: { x: 0, z: -7.5, h: 0 }, warmup: 4, duration: 12, w5: 'steer',
  events: [go(4.5, 'setGait', 'run'), go(5, 'steer', { x: 0, z: 1 }), go(9, 'steer', null)] });
S.push({ name: 'w5 wander 60 s', world: ROOM2, home: { x: 0, z: -2.5, h: 0 }, warmup: 4, duration: 60, w5: 'wander', layers: { float: 0.4 }, events: [go(5, 'setWander', true)] });
S.push({ name: 'w5 class wander', world: { bounds: { minX: -6, maxX: 6, minZ: -6, maxZ: 5 }, obstacles: [] }, ensemble: 5, warmup: 4, duration: 40, w5: 'wander', layers: { float: 0.5 }, events: [go(5, 'setWander', true, 'all')] });
S.push({ name: 'w5 class wander (repeat)', world: { bounds: { minX: -6, maxX: 6, minZ: -6, maxZ: 5 }, obstacles: [] }, ensemble: 5, warmup: 4, duration: 40, layers: { float: 0.5 }, events: [go(5, 'setWander', true, 'all')], repeatOf: 'w5 class wander' });
S.push({ name: 'w5 head on', world: SQ, home: { x: 0, z: -3.5, h: 0 }, ensemble: 1, ensPos: [[0.05, 3.5]], warmup: 4, duration: 14, w5: 'avoid',
  events: [go(4.5, 'comeBack', null, 1), go(5, 'walkTo', { x: 0, z: 3.5 }), go(5, 'walkTo', { x: 0, z: -3.5 }, 1)] });
S.push({ name: 'w5 past the join figure', world: SQ, home: { x: 0, z: -3.5, h: 0 }, participant: { x: 0, z: 0 }, warmup: 4, duration: 12, w5: 'avoid', events: [go(5, 'walkTo', { x: 0, z: 3.5 })] });
S.push({ name: 'w5 obstacles', world: ROOM2, home: { x: -4, z: 0, h: Math.PI / 2 }, warmup: 4, duration: 26, w5: 'path',
  events: [go(5, 'walkTo', { x: -1.7, z: 0 }), go(11, 'walkTo', { x: 4, z: 1.6 }), go(20, 'walkTo', { x: 9, z: 9 })] });
S.push({ name: 'w5 come back', world: SQ, home: { x: 0, z: 0, h: 0 }, warmup: 4, duration: 22, w5: 'path', events: [go(5, 'walkTo', { x: 2, z: 3 }), go(12, 'comeBack', null)] });
const QW = ['float', 'lunas', 'lena', 'snake', 'balls', 'curves', 'shake', 'quake', 'boil', 'groove', 'silly', 'explosive', 'collapse', 'melt', 'tashi', 'ashi', 'grab', 'forces', 'dolfi', 'hotfloor', 'countdown', 'thick', 'time', 'biba', 'flesh', 'oba', 'rope', 'engines', 'weight', 'space', 'soft'];
S.push({ name: 'w5 square', ...square() });
for (const id of QW) S.push({ name: `w5 square+${id}`, ...square({ layers: { [id]: 0.7 }, w5: 'word', ref: 'w5 square' }) });
S.push({ name: 'w5 square impulses', ...square({ w5: 'square', events: [8.5, 11, 13.5, 16, 18.5].map((t, i) => ({ t, impulse: { bone: ['hand_L', 'head', 'foot_R', 'spine03', 'upperarm_R'][i] } })) }) });
S.push({ name: 'w5 square reseed', ...square({ events: [go(10, 'setSeed', 21), go(14, 'setSeed', 22), go(18, 'setSeed', 7)] }) });
S.push({ name: 'w5 square dials', ...square({ layers: { float: 0.6, snake: 0.5 }, events: [{ t: 10, dials: { size: 1.6 } }, { t: 14, dials: { tempo: 1.5 } }, { t: 18, dials: { level: -1 } }, { t: 22, dials: { size: 1, tempo: 1, level: 0 } }] }) });
S.push({ name: 'w5 square big dt', ...square({ bigDtAt: 12 }) });
S.push({ name: 'w5 strut square', ...square({ events: [go(6.5, 'setGait', 'strut')] }) });
S.push({ name: 'w5 run square', ...square({ events: [go(6.5, 'setGait', 'run')] }) });

const PLOTS = [
  ['snake@0.8', 'kymo', { span: 20 }], ['snake+float', 'kymo', { span: 20 }], ['lena', 'kymo', { span: 20 }], ['idle', 'kymo', { span: 20 }],
  ['trans lena>snake', 'kymo', { from: 6, span: 30 }],
  ['idle', 'legs', { span: 30 }], ['lunas', 'legs', { span: 30 }], ['groove', 'legs', { span: 20 }], ['stack4', 'legs', { span: 30 }], ['lena', 'legs', { span: 30 }],
];

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(URL_, { waitUntil: 'load' });
await page.waitForFunction(() => window.__labReady, null, { timeout: 30000 });
const info = await page.evaluate(() => window.labInfo);
const results = {};
const t0 = Date.now();
for (const spec of S) {
  if (ONLY && !ONLY.split(',').includes(spec.name)) continue;
  if (MATCH && !spec.name.includes(MATCH)) continue;
  if (spec.ablation && !info.ablation) continue;
  try { results[spec.name] = await page.evaluate(s => window.runScenario(s), spec); process.stdout.write('.'); }
  catch (e) { results[spec.name] = { error: e.message }; process.stdout.write('x'); }
}
console.log(` ${Object.keys(results).length} scenarios in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (PNG) {
  fs.mkdirSync(path.join(ROOT, 'dev/shots'), { recursive: true });
  for (const [name, kind, opts] of PLOTS) {
    if (!results[name] || results[name].error) continue;
    const url = await page.evaluate(([n, k, o]) => window.renderPlot(n, k, o), [name, kind, opts]);
    if (!url) continue;
    const file = path.join(ROOT, 'dev/shots', `${PFX}-${kind}-${name.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', path.relative(ROOT, file));
  }
}
await browser.close();
if (errs.length) console.log('page errors:\n' + errs.slice(0, 10).join('\n'));

// ------------------------------------------------------------------ cross-scenario analysis
const R = results, idle = R.idle;
const cross = {};
if (idle && !idle.error) {
  // determinism
  if (R['idle (repeat)']) cross.deterministic = R['idle (repeat)'].hash === idle.hash;
  const reps = S.filter(x => x.repeatOf && R[x.name] && R[x.repeatOf] && !R[x.name].error);
  if (reps.length > 1) cross.deterministicAll = Object.fromEntries(reps.map(x => [x.repeatOf, R[x.name].hash === R[x.repeatOf].hash]));
  // sameness: each word's band-power signature relative to idle; cosine similarity between words
  const vec = (r) => Object.keys(idle.rhythm.sig).flatMap(g => r.rhythm.sig[g].map((v, i) => v - idle.rhythm.sig[g][i]));
  const words = TIER1.filter(w => R[w] && !R[w].error);
  const V = Object.fromEntries(words.map(w => [w, vec(R[w])]));
  const cos = (a, b) => { let s = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return s / Math.sqrt(na * nb || 1); };
  const sim = {}; let tot = 0, n = 0;
  for (const a of words) { sim[a] = {}; for (const b of words) { const c = +cos(V[a], V[b]).toFixed(2); sim[a][b] = c; if (a < b) { tot += c; n++; } } }
  const norm = Object.fromEntries(words.map(w => [w, +Math.sqrt(V[w].reduce((s, x) => s + x * x, 0) / V[w].length).toFixed(3)]));
  cross.sameness = { meanPairCos: +(tot / n).toFixed(2), distFromIdle: norm, sim };
  // generator share: how much of a word's motion its own generator makes (RMS angular speed with vs without it)
  const share = {};
  for (const id of ABL) {
    const a = R[id], b = R[`${id} (gen off)`]; if (!a || !b || a.error || b.error) continue;
    share[id] = { full: a.rhythm.meanSpeed, genOff: b.rhythm.meanSpeed, idle: idle.rhythm.meanSpeed, genShare: +(1 - b.rhythm.meanSpeed / a.rhythm.meanSpeed).toFixed(2),
      sigCosGenOffVsFull: +cos(vec(b), vec(a)).toFixed(2) };
  }
  cross.generatorShare = share;
  // wave 4 words: the same distance from idle and generator share (not part of the tier 1 sameness mean above)
  const w4 = {}, UPG = ['pelvis', 'lumbar', 'thorax', 'neckhead', 'shoulder', 'upperarm', 'forearm', 'hand'];
  const upRms = (r) => Math.sqrt(UPG.reduce((s, g) => s + (r.rhythm.rms[g] || 0) ** 2, 0) / UPG.length);
  for (const id of [...W4, 'engines+snake']) {
    const a = R[id], b = R[`${id} (gen off)`]; if (!a || a.error) continue;
    w4[id] = { distFromIdle: +Math.sqrt(vec(a).reduce((s, x) => s + x * x, 0) / vec(a).length).toFixed(3),
      cosToTier1Max: Math.max(...words.map(w => +cos(vec(a), V[w]).toFixed(2))),
      ...(b && !b.error ? { full: a.rhythm.meanSpeed, genOff: b.rhythm.meanSpeed, genShare: +(1 - b.rhythm.meanSpeed / a.rhythm.meanSpeed).toFixed(2), upperShare: +(1 - upRms(b) / upRms(a)).toFixed(2), sigCosGenOffVsFull: +cos(vec(b), vec(a)).toFixed(2) } : {}) };
  }
  cross.w4 = w4;
  // impulse travel (paired runs)
  const tv = {};
  for (const x of S.filter(x => x.travel && R[x.name] && R[x.name].impulse && R[x.name].impulse.events)) {
    const e = R[x.name].impulse.events[0]; if (!e) continue;
    (tv[x.travel] ||= []).push(e);
  }
  const avg = (a, k) => { const v = a.map(e => e[k]).filter(z => z != null); return v.length ? +(v.reduce((p, q) => p + q, 0) / v.length).toFixed(2) : null; };
  cross.travel = Object.fromEntries(Object.entries(tv).map(([b, a]) => [b, { runs: a.length, rho: avg(a, 'rho'), spread: avg(a, 'spread'), settle: avg(a, 'settle'), head: avg(a, 'head'), originPeak: avg(a, 'originPeak'), responders: avg(a, 'responders'), order: a[0].order.slice(0, 9) }]));
  // schedule overlap: share of 0.5 s samples where two words hold the same body shape and the same two arm postures (same seed)
  if (idle.schedule) {
    const ov = (a, b) => { const n = Math.min(a.length, b.length); let s = 0; for (let i = 0; i < n; i++) if (a[i] === b[i]) s++; return n ? s / n : 0; };
    const sc = {}; let t2 = 0, n2 = 0;
    const ws = ['idle', ...words].filter(w => R[w].schedule);
    for (const a of ws) { sc[a] = {}; for (const b of ws) { const v = +ov(R[a].schedule, R[b].schedule).toFixed(2); sc[a][b] = v; if (a < b && a !== 'idle' && b !== 'idle') { t2 += v; n2++; } } }
    const bodyOnly = (a, b) => { const n = Math.min(a.length, b.length); let s = 0; for (let i = 0; i < n; i++) if (a[i].split('|')[0] === b[i].split('|')[0]) s++; return n ? s / n : 0; };
    let t3 = 0; for (const a of words) for (const b of words) if (a < b) t3 += bodyOnly(R[a].schedule, R[b].schedule);
    cross.scheduleOverlap = { meanPairFullPose: +(t2 / (n2 || 1)).toFixed(2), meanPairBodyShape: +(t3 / (n2 || 1)).toFixed(2), withIdle: Object.fromEntries(words.map(w => [w, sc.idle[w]])), matrix: sc };
  }
}
const out = { generated: new Date().toISOString(), url: URL_, scenarios: S.map(s => s.name), results: R, cross, pageErrors: errs };
fs.mkdirSync(path.join(ROOT, 'dev/lab'), { recursive: true });
fs.writeFileSync(path.join(ROOT, `dev/lab/${OUT}.json`), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(ROOT, `dev/lab/${OUT}.md`), markdown(out, CMP ? JSON.parse(fs.readFileSync(path.resolve(ROOT, CMP), 'utf8')) : null));
console.log(`wrote dev/lab/${OUT}.json and dev/lab/${OUT}.md`);

// ------------------------------------------------------------------ markdown
function markdown(o, base) {
  const L = [], R = o.results, f = (v, d = 1) => (v == null ? '-' : typeof v === 'number' ? (+v.toFixed(d)).toString() : v);
  const pc = (v) => (v == null ? '-' : (v * 100).toFixed(0) + '%');
  const rows = Object.keys(R).filter(k => !R[k].error && !k.includes('(gen off)') && !k.includes('(repeat)'));
  const B = base && base.results;
  const cell = (v, bv, d = 1, p = false) => { const s = p ? pc(v) : f(v, d); if (!B || bv == null || v == null) return s; return `${s} (${p ? pc(bv) : f(bv, d)})`; };
  L.push(`# Motion lab ${OUT}`, '', `${o.generated}. Fixed dt 1/60, seed 7, soloist, warmup 8 s then 30 s recorded unless noted. ${B ? 'Values in brackets: ' + CMP + '.' : ''}`, '');
  L.push('Snap = joint angular acceleration above 3000 deg/s^2 (velocity change over 50 deg/s inside one frame); snaps/min counts snap events (frames merged within 0.1 s) in the upper body (trunk, neck, head, arms) or the legs and feet. Jerk kurtosis: 3 = smooth Gaussian texture, higher = impulsive. Trunk wave r: mean |peak cross-correlation| of neighbouring spine01..06 lateral bend angles (6 s trend removed); trunk lag: spine01 to spine06 lag (positive = wave travels up); phase on trunk: that lag divided by the wave period (a readable S-wave needs about 0.5); chest>head r: spine06 vs head lateral bend (negative = the head cancels the wave); sagittal amp: mean sagittal wave amplitude per spine joint. Spine sat: share of frames with a spine joint inside the soft-clamp zone (over 75% of its limit).', '');
  L.push('## Smoothness and connectedness', '');
  L.push('| scenario | snaps/min upper | snaps/min legs | p99 acc trunk | p99 acc arms | jerk kurt trunk | jerk kurt arms | trunk wave r | trunk lag s (up +) | phase on trunk | chest>head r | sagittal amp deg | spine sat | arm passive r |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const k of rows) { const r = R[k], b = B && B[k];
    L.push(`| ${k} | ${cell(r.smooth.upperSnapsPerMin, b?.smooth?.upperSnapsPerMin)} | ${cell(r.smooth.legSnapsPerMin, b?.smooth?.legSnapsPerMin)} | ${cell(r.smooth.region.trunk.p99Acc, b?.smooth?.region?.trunk?.p99Acc, 0)} | ${cell(r.smooth.region.armDist.p99Acc, b?.smooth?.region?.armDist?.p99Acc, 0)} | ${cell(r.smooth.region.trunk.kurt, b?.smooth?.region?.trunk?.kurt)} | ${cell(r.smooth.region.armDist.kurt, b?.smooth?.region?.armDist?.kurt)} | ${cell(r.connect.lateral.meanR, b?.connect?.lateral?.meanR, 2)} | ${cell(r.connect.lateral.trunkEndToEnd.lag, b?.connect?.lateral?.trunkEndToEnd?.lag, 2)} | ${cell(r.connect.lateral.phaseOnTrunk, b?.connect?.lateral?.phaseOnTrunk, 2)} | ${cell(r.connect.lateral.chestToHead.r, b?.connect?.lateral?.chestToHead?.r, 2)} | ${cell(r.connect.sagittal.segAmp, b?.connect?.sagittal?.segAmp, 1)} | ${cell(r.limits.spine, b?.limits?.spine, 2, true)} | ${cell(r.connect.armPassive.L.r, b?.connect?.armPassive?.L?.r, 2)} |`); }
  L.push('', '## Grounding, balance, head', '');
  L.push('| scenario | slide max mm | toe / heel penetration mm | heel lift L/R | steps/min | lifts/min | toe drag mm/min | COM outside % | COM p5 mm | stance knee p5/p50/p95 | head/neck sat | head counter/follow | head p99 deg/s | ACF 0.25-2 s |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const k of rows) { const r = R[k], g = r.ground, b = B && B[k], bg = b?.ground;
    L.push(`| ${k} | ${cell(g.slideMaxMm, bg?.slideMaxMm)} | ${cell(g.penetrationByPointMm.toe, bg?.penetrationByPointMm?.toe)} / ${f(g.penetrationByPointMm.heel)} | ${pc(g.feet.L.heelLift)}/${pc(g.feet.R.heelLift)} | ${cell(g.stepsPerMin, bg?.stepsPerMin)} | ${cell(g.liftsPerMin, bg?.liftsPerMin)} | ${cell(g.toeDragMmPerMin, bg?.toeDragMmPerMin, 0)} | ${cell(g.unbalancedFrac, bg?.unbalancedFrac, 1, true)} | ${cell(g.comMarginP5Mm, bg?.comMarginP5Mm, 0)} | ${g.kneeStance.p5}/${g.kneeStance.p50}/${g.kneeStance.p95} | ${cell(r.limits.neckhead, b?.limits?.neckhead, 1, true)} | ${pc(r.head.counter)}/${pc(r.head.follow)} | ${cell(r.head.p99AngSpeed, b?.head?.p99AngSpeed, 0)} | ${cell(r.rhythm.acfShort, b?.rhythm?.acfShort, 2)} |`); }
  L.push('', '## Hands near the head', '', 'Share of frames in which either hand\'s knuckle point is within 0.18 m of the head point (rig.js face opener points). Target 3% or less for float, idle, lena, snake, lunas and the stacks.', '', '| scenario | share | left | right | closest m |', '|---|---|---|---|---|');
  for (const k of rows) { const r = R[k], b = B && B[k]; if (!r.handHead) continue;
    L.push(`| ${k} | ${cell(r.handHead.share * 100, b?.handHead && b.handHead.share * 100, 1)}% | ${f(r.handHead.L * 100, 1)}% | ${f(r.handHead.R * 100, 1)}% | ${f(r.handHead.minDist, 3)} |`); }
  L.push('', '## Events and posture switches\n\nPeak upper-body acceleration in the 3 s after a layer change or accent (or 0.8 s around an internal posture switch), relative to a typical window with no event or switch. Legs: peak leg acceleration in the 3 s after the event, same baseline.', '');
  for (const k of rows) { const r = R[k]; const ev = r.smooth.events, sw = r.smooth.switches;
    if (!ev.length && !sw) continue;
    L.push(`- **${k}**: ${ev.map(e => `${e.what} @${e.t.toFixed(1)}s upper x${e.peakVsTypical} legs x${e.legsPeakVsTypical}`).join(', ') || 'no events'}${sw ? `; shape/arm switches ${sw.count} (${sw.perMin}/min), upper peak x${sw.peakVsTypical} avg (worst x${sw.worst}); steps starting within 3 s after a body-shape switch ${r.ground.stepsAfterBodySwitch == null ? '-' : pc(r.ground.stepsAfterBodySwitch)} of ${r.ground.steps}` : ''}`); }
  if (R['edge dt']?.edge) { const e = R['edge dt'].edge; L.push('', `Edge dt: pose change during dt=0 ${e.poseChangeAtDt0Deg} deg, during dt=1e-5 ${e.poseChangeAtDt1e5Deg} deg, resume spike x${e.resumeSpike}, irregular dt p99 x${e.irregularP99VsSteady}, dt=0.5 (clamped) spike x${e.bigDtSpike}, NaN ${R['edge dt'].nan}.`); }
  const c = o.cross;
  if (c.sameness) {
    L.push('', '## Sameness across words', '', `Determinism (idle twice, same hash): ${c.deterministic}. Mean pairwise cosine of the words' band-power change vs idle (11 body groups x 4 bands): **${c.sameness.meanPairCos}**${B && base.cross?.sameness ? ` (${base.cross.sameness.meanPairCos})` : ''} (1 = every word moves away from idle in the same way).`, '');
    if (c.scheduleOverlap) L.push(`Same seed, different words: the body shape and both arm postures are identical in **${pc(c.scheduleOverlap.meanPairFullPose)}** of 0.5 s samples on average across word pairs (body shape alone: ${pc(c.scheduleOverlap.meanPairBodyShape)}).`, '');
    L.push('| word | distance from idle (log10 power) | own generator share of motion | full / gen off / idle mean speed deg/s | same pose as idle |', '|---|---|---|---|---|');
    for (const w of Object.keys(c.sameness.distFromIdle)) { const g = c.generatorShare[w];
      L.push(`| ${w} | ${c.sameness.distFromIdle[w]} | ${g ? pc(g.genShare) : '-'} | ${g ? `${g.full} / ${g.genOff} / ${g.idle}` : '-'} | ${c.scheduleOverlap ? pc(c.scheduleOverlap.withIdle[w]) : '-'} |`); }
  }
  // wave 4 bar: no added snaps (vs the reference scenario), penetration 0, slide under 3.5 mm, COM outside under 6%, NaN 0
  const w4rows = S.filter(x => x.w4 && x.w4 !== 'ref' && !x.travel && R[x.name] && !R[x.name].error);
  if (w4rows.length) {
    L.push('', '## Wave 4 bar', '', 'Leg snaps come with foot events (every step or lift makes about 2 to 3; tier 1 words range 1.9 to 4.9 per event), so they are given per step or lift. Bar: upper snaps no higher than the reference + 1/min, leg snaps per foot event 3.5 or less (or leg snaps/min within the reference + 6), toe and heel penetration 0, slide under 3.5 mm, COM outside under 6%, NaN 0. Gen share: the word\'s own generator share of the motion (1 - mean speed with it off / with it on); upper: the same over the trunk, neck, head and arms only (steps excluded).', '');
    L.push('| scenario | ref | upper snaps/min (ref) | leg snaps per step or lift | slide max mm | pen toe/heel mm | COM outside | NaN | gen share / upper | ms/frame/performer | pass |', '|---|---|---|---|---|---|---|---|---|---|---|');
    for (const x of w4rows) {
      const r = R[x.name], ref = R[x.ref || 'idle'], g = r.ground, su = r.smooth.upperSnapsPerMin, sr = ref && !ref.error ? ref.smooth.upperSnapsPerMin : null;
      const fe = g.stepsPerMin + g.liftsPerMin, lr = fe > 0 ? r.smooth.legSnapsPerMin / fe : (r.smooth.legSnapsPerMin > 0 ? 99 : 0);
      const gs = c.w4 && c.w4[x.name];
      const ok = (sr == null || su <= sr + 1) && (lr <= 3.5 || (ref && r.smooth.legSnapsPerMin <= ref.smooth.legSnapsPerMin + 6)) && g.penetrationByPointMm.toe === 0 && g.penetrationByPointMm.heel === 0 && g.slideMaxMm < 3.5 && g.unbalancedFrac < 0.06 && !r.nan;
      L.push(`| ${x.name} | ${x.ref || 'idle'} | ${f(su)} (${f(sr)}) | ${f(lr, 2)} | ${f(g.slideMaxMm)} | ${f(g.penetrationByPointMm.toe)}/${f(g.penetrationByPointMm.heel)} | ${pc(g.unbalancedFrac)} | ${r.nan} | ${gs && gs.genShare != null ? pc(gs.genShare) + ' / ' + pc(gs.upperShare) : '-'} | ${r.perf ? r.perf.msPerPerformer : '-'} | ${ok ? 'yes' : '**no**'} |`);
    }
    if (c.w4) { L.push('', '| word | distance from idle | full / gen off mean speed deg/s | gen share | upper-body gen share | max cosine to a tier 1 word |', '|---|---|---|---|---|---|');
      for (const [w, v] of Object.entries(c.w4)) L.push(`| ${w} | ${v.distFromIdle} | ${v.full ?? '-'} / ${v.genOff ?? '-'} | ${v.genShare == null ? '-' : pc(v.genShare)} | ${v.upperShare == null ? '-' : pc(v.upperShare)} | ${v.cosToTier1Max} |`); }
    const ir = w4rows.filter(x => R[x.name].impulse);
    if (ir.length) { L.push('', '### Impulses', '', 'rho: Spearman correlation of hop distance from the origin vs onset time over the bones that respond (1 = strictly in order). spread: first to last onset. settle: time until the summed extra speed stays under 20% of its peak.', '');
      for (const x of ir) { const m = R[x.name].impulse; L.push(`- **${x.name}**: ${m.n} measured, refused ${m.refused}; mean rho ${m.meanRho}, spread ${m.meanSpread} s, settle ${m.meanSettle} s, origin peak ${m.meanOriginPeak} deg/s`);
        for (const e of (m.events || []).slice(0, 2)) L.push(`  - @${e.t} ${e.bone}: rho ${e.rho}, ${e.responders} bones, head onset ${e.head} s; order ${e.order.slice(0, 7).join(', ')}`); } }
    if (c.travel && Object.keys(c.travel).length) {
      L.push('', '### Impulse travel (one impulse per run, compared with a twin run without it; seeds 7, 8, 9)', '', '| origin | rho (hop distance vs onset) | spread s | settle s | head onset s | origin peak deg/s | bones responding | order (seed 7, onset s) |', '|---|---|---|---|---|---|---|---|');
      for (const [b, v] of Object.entries(c.travel)) L.push(`| ${b} | ${v.rho} | ${v.spread} | ${v.settle} | ${v.head} | ${v.originPeak} | ${v.responders} | ${v.order.join(', ')} |`);
    }
    if (c.deterministicAll) L.push('', `Determinism (repeat runs, same hash): ${Object.entries(c.deterministicAll).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
    const er = S.filter(x => x.ensemble && R[x.name] && R[x.name].perf); if (er.length) L.push('', `Ensemble cost (headless Chromium, ${R[er[0].name].perf.performers} performers): ${R[er[0].name].perf.msPerFrame} ms per frame, ${R[er[0].name].perf.msPerPerformer} ms per performer; single performer idle: ${R.idle?.perf?.msPerPerformer ?? '-'} ms.`);
  }
  // ---- wave 5: travel (walk, strut, run) with words layered on top
  const W5 = S.filter(x => x.w5 && R[x.name] && !R[x.name].error);
  if (W5.length) {
    const TGT = { walk: 1.1, strut: 1.0, run: 2.4 };
    L.push('', '## Wave 5: travel', '', 'Slide: horizontal drift of a heel, ball or toe tip while it stays within 8 mm of the floor, per contact, while traveling (p99 / max over contacts). Speed: mean pelvis speed over cruise frames (moving, no turn, no start or stop) against the style target. Bob: pelvis height range over cruise (p98 - p2). Flight: share of cruise frames with both feet off the floor. Wall and box margins: closest pelvis distance beyond the 0.45 m wall and 0.35 m box limits (negative = inside the limit); pen: deepest tracked joint or foot point inside a wall or box. Performers: closest pelvis to pelvis distance. Heading: fastest turn of the reported heading. COM: share of moving frames with the centre of mass over the hull of both feet (3 cm tolerance). Reach drop: largest pelvis drop the rig needed to reach a foot during the gait\'s own steps. Pass: NaN 0, slide max under 10 mm, margins and pen at or above 0, performers 0.7 m or more, flight present for run and absent for walk and strut, arrival within 0.3 m, heading continuous.', '');
    L.push('| scenario | speed m/s (target) | cadence | slide p99/max mm | bob mm | flight | wall / box margin mm | pen mm | performers m | heading max deg/s | COM over feet | reach drop mm | upper / leg snaps/min | leg jerk p99 | arrive m | NaN | pass |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    let nPass = 0;
    for (const x of W5) {
      const r = R[x.name], t = r.travel || {}, gaitName = x.gait || (x.name.includes('run') ? 'run' : x.name.includes('strut') ? 'strut' : 'walk');
      const moving = (t.movingS || 0) > 1, isRun = gaitName === 'run';
      const fails = [];
      if (r.nan) fails.push('NaN');
      if (moving && t.slideMaxMm > 10) fails.push('slide');
      if (t.wallMarginMinMm != null && t.wallMarginMinMm < 0) fails.push('wall');
      if (t.obstacleMarginMinMm != null && t.obstacleMarginMinMm < 0) fails.push('box');
      if (t.penetrationMm > 0) fails.push('pen');
      if (t.minPerformerDist != null && t.minPerformerDist < 0.7) fails.push('performers');
      if (moving && x.w5 === 'gait' && isRun && !(t.flightFrac > 0.03)) fails.push('no flight');
      if (moving && !isRun && t.flightFracMoving > 0.005) fails.push('flight');
      if (t.arriveErr != null && t.arriveErr > 0.3) fails.push('arrive');
      if (moving && (t.headingMaxRateDeg > 200 || t.pelvisYawMaxStepDeg > 6)) fails.push('heading');
      if (x.w5 === 'gait' && t.cruiseSpeed != null && Math.abs(t.cruiseSpeed / TGT[gaitName] - 1) > 0.15 * (x.layers && Object.keys(x.layers).length ? 1.5 : 1)) fails.push('speed');
      if (x.sameAs) { const ref = R[x.sameAs]; if (!ref || ref.hash !== r.hash) fails.push('not identical to ' + x.sameAs); }
      if (!fails.length) nPass++;
      const sp = t.cruiseSpeed == null ? '-' : `${f(t.cruiseSpeed, 2)}${x.w5 === 'gait' ? ` (${TGT[gaitName]})` : ''}`;
      L.push(`| ${x.name} | ${sp} | ${f(t.cadence, 0)} | ${f(t.slideP99Mm)} / ${f(t.slideMaxMm)} | ${f(t.bobMm, 0)} | ${f(t.flightFrac, 3)} | ${f(t.wallMarginMinMm, 0)} / ${f(t.obstacleMarginMinMm, 0)} | ${f(t.penetrationMm, 0)} | ${f(t.minPerformerDist, 2)} | ${f(t.headingMaxRateDeg, 0)} | ${f(t.comBetweenFeet, 2)} | ${f(t.reachDropMaxMm, 0)} | ${f(r.smooth.upperSnapsPerMin)} / ${f(r.smooth.legSnapsPerMin)} | ${f(t.jerkP99k && t.jerkP99k.legs, 0)} | ${f(t.arriveErr, 2)} | ${r.nan} | ${fails.length ? fails.join(', ') : 'yes'} |`);
    }
    L.push('', `Wave 5 scenarios passing: ${nPass} of ${W5.length}.`);
    const reps = S.filter(x => x.repeatOf && x.repeatOf.startsWith('w5') && R[x.name] && R[x.repeatOf]);
    if (reps.length) L.push('', `Determinism with a command timeline (repeat runs, same hash): ${reps.map(x => `${x.repeatOf} ${R[x.name].hash === R[x.repeatOf].hash}`).join(', ')}.`);
    if (B) {
      const old = Object.keys(B).filter(k => !k.startsWith('w5 ') && R[k] && !R[k].error && B[k].hash != null);
      const diff = old.filter(k => B[k].hash !== R[k].hash);
      L.push('', `Older scenarios against ${CMP}: ${old.length - diff.length} of ${old.length} bit-identical (same hash)${diff.length ? '; different: ' + diff.join(', ') : ''}.`);
    }
    const cw = R['w5 class wander']; if (cw && cw.perf) L.push('', `Class of ${cw.perf.performers} traveling (headless Chromium): ${cw.perf.msPerFrame} ms per frame, ${cw.perf.msPerPerformer} ms per performer.`);
  }
  return L.join('\n') + '\n';
}
