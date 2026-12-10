// End-to-end self test: node dev/selftest.mjs [url] [--shots]
// Drives the real app in headless Chrome (WebGL on the GPU): every place twice (memory must not grow), every word,
// dials at their extremes, impulses, the class at 6, echoes, replay, capture, a share link round trip and a pasted
// transcript. Exits 1 on any console error, NaN pose, leak or failed step.
import { createRequire } from 'module';
const require = createRequire('/Users/nahrahellouis/context/playwright-parallel-browsers/package.json');
const { chromium } = require('playwright');
const url = process.argv.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5181/src/index.html';
const SHOTS = process.argv.includes('--shots');
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__gaga && window.__gaga.app, null, { timeout: 30000 });
const fails = [];
const step = async (name, fn) => {
  const t0 = Date.now();
  try { const r = await page.evaluate(fn); console.log(`ok   ${name} (${Date.now() - t0} ms)`, r === undefined ? '' : JSON.stringify(r)); return r; }
  catch (e) { fails.push(name); console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); return null; }
};
const finite = `(() => { const G = window.__gaga; for (const f of [G.soloist, ...G.ensemble.map((m) => m.fig)]) for (const b of f.bones) { const q = b.quaternion, p = b.position; if (!Number.isFinite(q.x + q.y + q.z + q.w + p.x + p.y + p.z)) return false; } return true; })()`;
const wait = (ms) => `new Promise((r) => setTimeout(r, ${ms}))`;

await step('enter the studio', `(async () => { const b = [...document.querySelectorAll('.path')][1]; b?.click(); await ${wait(1200)}; return !!b; })()`);
const places = await step('list places', `window.__gaga.app.locations.map((l) => l.id)`) || ['studio'];
const mem = {};
for (const pass of [1, 2]) for (const id of [...places.slice(1), places[0]]) {
  const r = await step(`place ${id} (pass ${pass})`, `(async () => { const G = window.__gaga; await G.app.setLocation('${id}'); await ${wait(1500)}; const m = G.renderer.info.memory; if (!(${finite})) throw new Error('NaN pose'); return { loc: G.app.location, tone: G.app.tone, geo: m.geometries, tex: m.textures, programs: G.renderer.info.programs.length, fps: Math.round(G.post.fps || 0) }; })()`);
  if (r) { if (r.loc !== id) fails.push(`place ${id} did not apply`); if (pass === 1) mem[id] = r; else if (mem[id] && (r.geo > mem[id].geo + 2 || r.tex > mem[id].tex + 2)) fails.push(`place ${id} leaks: ${JSON.stringify(mem[id])} -> ${JSON.stringify(r)}`); }
  if (SHOTS && pass === 1) await page.screenshot({ path: `dev/shots/selftest-${id}.png` });
  if (r) await step(`light sweep in ${id}`, `(async () => { const a = window.__gaga.app; for (const v of [0, 0.25, 0.5, 0.75, 1, 0.5]) { a.setLight(v); await ${wait(60)}; } await ${wait(400)}; if (!(${finite})) throw new Error('NaN pose'); return +a.light.toFixed(2); })()`);
}
await step('every word for 1.2 s', `(async () => { const G = window.__gaga; const bad = []; for (const v of G.ui.vocab || (await import('/src/vocab.js')).VOCAB) { G.engine.releaseAll(); if (v.kind === 'accent') G.engine.accent(v.id); else G.engine.setLayer(v.id, 0.8); await ${wait(1200)}; if (!(${finite})) bad.push(v.id); } G.engine.releaseAll(); G.engine.setLayer('float', 0.5); if (bad.length) throw new Error('NaN in ' + bad); return 'all finite'; })()`);
await step('dials at extremes', `(async () => { const a = window.__gaga.app; for (const d of [{ size: 1.6, tempo: 1.6, level: 1 }, { size: 0.5, tempo: 0.6, level: -1 }, { size: 1.6, level: -1 }]) { a.setDials(d); await ${wait(1500)}; if (!(${finite})) throw new Error('NaN at ' + JSON.stringify(d)); } a.resetDials(); return a.dials; })()`);
await step('impulses, spammed', `(async () => { const G = window.__gaga; if (!G.engine.impulse) throw new Error('engine.impulse missing'); const r = []; for (const b of ['hand_L', 'head', 'foot_R', 'spine04', 'index02_R', 'nope']) r.push(G.engine.impulse(G.soloId, b, 1)); for (let i = 0; i < 20; i++) { G.engine.impulse(G.soloId, 'hand_R', 1); await ${wait(30)}; } await ${wait(2500)}; if (!(${finite})) throw new Error('NaN'); return r; })()`);
await step('class of 6, then alone', `(async () => { const a = window.__gaga.app; await a.setEnsemble(5); await ${wait(2500)}; if (!(${finite})) throw new Error('NaN'); const n = a.ensemble; const fps = Math.round(window.__gaga.post.fps || 0); await a.setEnsemble(0); return { n, fps, after: a.ensemble }; })()`);
await step('echoes on and off', `(async () => { const G = window.__gaga; await G.app.setEchoes(true); await ${wait(2000)}; const on = !!G.echoes && G.echoes.enabled; G.app.setEchoes(false); return { on, after: G.app.echoes }; })()`);
await step('replay: enter, loop, exit', `(async () => { const r = window.__gaga.app.replay; if (!r.enter()) throw new Error('nothing recorded'); await ${wait(700)}; const p = r.position; r.setLoop(1, 2); await ${wait(1500)}; const lp = r.position; r.exit(); await ${wait(300)}; if (!(${finite})) throw new Error('NaN'); return { duration: +r.duration.toFixed(1), moved: p > 0, inLoop: lp >= 1 && lp <= 2, active: r.active }; })()`);
await step('capture', `(async () => { const b = await window.__gaga.app.capture(); if (!b || b.size < 10000) throw new Error('tiny image'); return b.size; })()`);
const share = await step('share link', `(async () => { const a = window.__gaga.app, G = window.__gaga; await a.setLocation(a.locations[a.locations.length - 1].id); G.engine.releaseAll(); G.engine.setLayer('snake', 0.7); G.engine.setLayer('float', 0.4); a.setDials({ size: 1.3 }); await a.setEnsemble(2); return a.shareUrl(); })()`);
if (share) {
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p2.on('pageerror', (e) => errs.push('share page: ' + e.message));
  await p2.goto(share, { waitUntil: 'load' });
  await p2.waitForFunction(() => window.__gaga && window.__gaga.app, null, { timeout: 30000 });
  await p2.waitForTimeout(3000);
  const st = await p2.evaluate(() => { const G = window.__gaga; return { place: G.app.location, words: G.engine.getLayers().filter((l) => l.target > 0).map((l) => l.id).sort().join(','), size: G.app.dials.size, dancers: G.app.ensemble + 1 }; });
  console.log('     share round trip', JSON.stringify(st));
  if (!/snake/.test(st.words) || st.size !== 1.3 || st.dancers !== 3) fails.push('share round trip');
  await p2.close();
}
await step('transcript plays', `(async () => { const { parseTranscript, SAMPLE_TRANSCRIPT } = await import('/src/transcript.js'); const { VOCAB } = await import('/src/vocab.js'); const r = parseTranscript(SAMPLE_TRANSCRIPT + '\\nTeacher: Find the oba. Rope of the arms. Space between the joints. Soft.', VOCAB); return r.found.map((f) => f.id).join(','); })()`);
// GPU reset drill: lose the WebGL context; the page must reload itself with the same place and words.
{
  const before = await step('GPU reset: lose context', `(async () => { const G = window.__gaga; const st = { place: G.app.location, words: G.engine.getLayers().filter((l) => l.target > 0).length }; G.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); return st; })()`);
  try {
    await page.waitForFunction(() => window.__gaga && window.__gaga.app && performance.now() < 20000, null, { timeout: 20000 });
    await page.waitForTimeout(2500);
    const after = await page.evaluate(() => ({ place: window.__gaga.app.location, words: window.__gaga.engine.getLayers().filter((l) => l.target > 0).length }));
    console.log('     after reload', JSON.stringify(after));
    if (!before || after.place !== before.place || !after.words) fails.push('GPU reset did not restore the setup');
  } catch (e) { fails.push('GPU reset reload: ' + e.message.split('\n')[0]); }
}
console.log(errs.length ? 'console errors:\n' + errs.slice(0, 20).join('\n') : 'no console errors');
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'selftest passed');
await browser.close();
process.exit(fails.length || errs.length ? 1 : 0);
