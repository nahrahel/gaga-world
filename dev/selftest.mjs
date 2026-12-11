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

// Addresses are on for the built page (served like GitHub Pages: node dev/serve.mjs), off for /src/.
const ROUTED = !/\/(src|dev)\//.test(new URL(url).pathname);
const home = new URL('.', url).pathname;
await step('enter the studio', `(async () => { const b = document.querySelector('.path[data-path="explore"]'); b?.click(); await ${wait(1200)}; if (${ROUTED} && location.pathname !== '${home}explore') throw new Error('address ' + location.pathname); return { found: !!b, path: location.pathname }; })()`);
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
// Travel: every gait reaches a far point, walls clamp, steering moves and stops, a floor click sends the soloist,
// the class wanders without collisions or leaving the room, and replay carries the path.
const pelvisXZ = `((f) => { const v = f.byName.pelvis.getWorldPosition(new window.__gaga.THREE.Vector3()); return { x: v.x, z: v.z }; })`;
const arrive15 = `(async () => { const G = window.__gaga; const t0 = performance.now(); await new Promise((r) => setTimeout(r, 300)); while (performance.now() - t0 < 15000) { const t = G.app.travel(); if (t && !t.moving && t.mode === 'idle') return true; await new Promise((r) => setTimeout(r, 100)); } return false; })()`;
const arrive = (ms) => `(async () => { const G = window.__gaga; const t0 = performance.now(); await ${wait(300)}; while (performance.now() - t0 < ${ms}) { const t = G.app.travel(); if (t && !t.moving && t.mode === 'idle') return true; await ${wait(100)}; } return false; })()`;
await step('travel: each gait reaches a far point', `(async () => { const G = window.__gaga, a = G.app, B = G.studio.bounds, sp = G.studio.soloistSpot; const out = {};
  for (const [g, dx, dz] of [['walk', 2.4, 0.8], ['strut', -2.2, 1.0], ['run', 0.6, -2.0]]) {
    a.setGait(g); const want = { x: Math.min(B.maxX - 0.8, Math.max(B.minX + 0.8, sp.x + dx)), z: Math.min(B.maxZ - 0.8, Math.max(B.minZ + 0.8, sp.z + dz)) };
    const t0 = performance.now(), tgt = a.walkTo(want); if (!tgt) throw new Error(g + ': walkTo refused ' + JSON.stringify(want));
    const ok = await ${arrive(15000)}; const p = (${pelvisXZ})(G.soloist); const d = Math.hypot(p.x - tgt.x, p.z - tgt.z);
    if (!ok) throw new Error(g + ' never arrived, ' + d.toFixed(2) + ' m away'); if (d > 0.45) throw new Error(g + ' stopped ' + d.toFixed(2) + ' m from the target');
    if (!(${finite})) throw new Error('NaN in ' + g); out[g] = { s: +((performance.now() - t0) / 1000).toFixed(1), off: +d.toFixed(2) }; }
  a.setGait('walk'); a.comeBack(); await ${arrive(15000)}; return out; })()`);
await step('travel: a wall clamps the target', `(async () => { const G = window.__gaga, a = G.app, B = G.studio.bounds; const tgt = a.walkTo({ x: B.maxX + 0.8, z: (B.minZ + B.maxZ) / 2 }); if (!tgt) throw new Error('refused'); if (tgt.x > B.maxX - 0.3) throw new Error('target in the wall ' + tgt.x.toFixed(2)); await ${arrive(15000)}; const p = (${pelvisXZ})(G.soloist); if (p.x > B.maxX - 0.25) throw new Error('pelvis at the wall ' + p.x.toFixed(2)); a.comeBack(); await ${arrive(15000)}; return +tgt.x.toFixed(2); })()`);
// steer toward the middle of the room: the step before leaves the dancer at a wall, facing it
await step('travel: steering moves, release stops', `(async () => { const G = window.__gaga, a = G.app, B = G.studio.bounds; const p0 = (${pelvisXZ})(G.soloist); const dx = (B.minX + B.maxX) / 2 - p0.x, dz = (B.minZ + B.maxZ) / 2 - p0.z, dl = Math.hypot(dx, dz) || 1; a.steer({ x: dx / dl, z: dz / dl }); await ${wait(2500)}; const p1 = (${pelvisXZ})(G.soloist); a.steer(null); await ${wait(2800)}; const t = a.travel(); const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z); if (moved < 0.8) throw new Error('moved only ' + moved.toFixed(2)); if (t.moving) throw new Error('still moving after release'); a.comeBack(); await ${arrive(15000)}; return { moved: +moved.toFixed(2) }; })()`);
{ // a click on the floor, through the real pointer path: a spot near the soloist that the canvas owns on screen
  const pt = await step('travel: floor point on screen', `(async () => { const G = window.__gaga, B = G.studio.bounds; await ${wait(1500)}; const p = (${pelvisXZ})(G.soloist), r = G.renderer.domElement.getBoundingClientRect();
    for (const [dx, dz] of [[1.4, 0.9], [-1.4, 0.9], [1.4, -0.9], [-1.4, -0.9], [0, 1.5], [0, -1.5]]) { const x = Math.min(B.maxX - 0.8, Math.max(B.minX + 0.8, p.x + dx)), z = Math.min(B.maxZ - 0.8, Math.max(B.minZ + 0.8, p.z + dz)); const v = new G.THREE.Vector3(x, 0, z).project(G.camera); const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height; if (v.z < 1 && document.elementFromPoint(sx, sy) === G.renderer.domElement) return { x: sx, y: sy, wx: +x.toFixed(2), wz: +z.toFixed(2) }; }
    throw new Error('no floor spot visible'); })()`);
  if (pt) { await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(400); }
  await step('travel: floor click walks there', `(async () => { const G = window.__gaga, t = G.app.travel(); if (!t || t.mode !== 'goto') throw new Error('mode ' + (t && t.mode)); const m = G.scene.getObjectByName('walk-marker'); const ok = await ${arrive(15000)}; const p = (${pelvisXZ})(G.soloist), d = Math.hypot(p.x - ${pt ? pt.wx : 0}, p.z - ${pt ? pt.wz : 0}); G.app.comeBack(); await ${arrive(15000)}; if (d > 0.6) throw new Error('stopped ' + d.toFixed(2) + ' m from the click'); return { marker: !!(m && m.visible !== undefined), arrived: ok, off: +d.toFixed(2) }; })()`);
}
{ // arrows: the keys steer even right after a word slider was clicked, and the on-screen arrows steer and light up
  const pz = `(${pelvisXZ})(window.__gaga.soloist)`;
  try {
    const slider = page.locator('.stack .dial-input').first();
    await slider.click({ position: { x: 30, y: 5 } }); const v0 = await slider.inputValue();
    const a0 = await page.evaluate(pz); await page.keyboard.down('ArrowDown'); await page.waitForTimeout(3200); // may turn around first
    const mode = await page.evaluate(() => window.__gaga.app.travel().mode); const a1 = await page.evaluate(pz); await page.keyboard.up('ArrowDown');
    const moved = Math.hypot(a1.x - a0.x, a1.z - a0.z), kept = (await slider.inputValue()) === v0;
    console.log(`${mode === 'steer' && moved > 0.4 && kept ? 'ok  ' : 'FAIL'} travel: arrow keys after a slider click`, JSON.stringify({ mode, moved: +moved.toFixed(2), sliderKept: kept }));
    if (!(mode === 'steer' && moved > 0.4 && kept)) fails.push('travel: arrow keys after a slider click');
    await page.waitForTimeout(2500);
    const bb = await page.locator('.steer-pad .steer-r').boundingBox();
    const b0 = await page.evaluate(pz); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(1800);
    const lit = await page.evaluate(() => document.querySelector('.steer-pad .steer-r').classList.contains('is-on')); const b1 = await page.evaluate(pz); await page.mouse.up();
    await page.waitForTimeout(2600); const stopped = await page.evaluate(() => !window.__gaga.app.travel().moving);
    const m2 = Math.hypot(b1.x - b0.x, b1.z - b0.z), ok = lit && m2 > 0.4 && stopped;
    console.log(`${ok ? 'ok  ' : 'FAIL'} travel: on-screen arrows`, JSON.stringify({ lit, moved: +m2.toFixed(2), stopped }));
    if (!ok) fails.push('travel: on-screen arrows');
    await page.evaluate(async () => { window.__gaga.app.comeBack(); }); await page.evaluate(arrive15);
  } catch (e) { fails.push('travel: arrows ' + e.message.split('\n')[0]); console.log('FAIL travel: arrows', e.message.split('\n')[0]); }
}
await step('travel: class of 6 wanders 14 s', `(async () => { const G = window.__gaga, a = G.app, B = G.studio.bounds, obs = G.studio.obstacles || []; await a.setEnsemble(5); a.setWander(true); let minD = 9, out = 0, inObs = 0, n = 0; const figs = () => [G.soloist, ...G.ensemble.map((m) => m.fig)];
  const t0 = performance.now(); while (performance.now() - t0 < 14000) { const ps = figs().map((f) => (${pelvisXZ})(f)); for (let i = 0; i < ps.length; i++) { const p = ps[i]; if (p.x < B.minX + 0.2 || p.x > B.maxX - 0.2 || p.z < B.minZ + 0.2 || p.z > B.maxZ - 0.2) out++; if (obs.some((o) => p.x > o.minX && p.x < o.maxX && p.z > o.minZ && p.z < o.maxZ)) inObs++; for (let j = i + 1; j < ps.length; j++) minD = Math.min(minD, Math.hypot(p.x - ps[j].x, p.z - ps[j].z)); } n++; await ${wait(100)}; }
  const fps = Math.round(G.post.fps || 0); const moved = figs().map((f) => (${pelvisXZ})(f)); a.setWander(false); a.comeBack(); await ${wait(500)}; await a.setEnsemble(0); await ${arrive(15000)};
  if (!(${finite})) throw new Error('NaN'); if (out) throw new Error(out + ' samples at a wall'); if (inObs) throw new Error(inObs + ' samples inside furniture'); if (minD < 0.5) throw new Error('dancers ' + minD.toFixed(2) + ' m apart');
  return { samples: n, minDist: +minD.toFixed(2), fps }; })()`);
await step('travel: replay carries the path', `(async () => { const G = window.__gaga, a = G.app, sp = G.studio.soloistSpot; a.walkTo({ x: sp.x + 2, z: sp.z }); await ${arrive(15000)}; const now = (${pelvisXZ})(G.soloist); const r = a.replay; if (!r.enter()) throw new Error('nothing recorded'); r.pause(); r.seek(Math.max(0, r.duration - 12)); await ${wait(200)}; const then = (${pelvisXZ})(G.soloist); r.exit(); await ${wait(200)}; const back = (${pelvisXZ})(G.soloist); a.comeBack(); await ${arrive(15000)}; const d = Math.hypot(now.x - then.x, now.z - then.z), e = Math.hypot(now.x - back.x, now.z - back.z); if (d < 0.5) throw new Error('replay shows the same spot'); if (e > 0.05) throw new Error('exit did not hand the pose back'); return { replayOffset: +d.toFixed(2) }; })()`);
await step('echoes on and off', `(async () => { const G = window.__gaga; await G.app.setEchoes(true); await ${wait(2000)}; const on = !!G.echoes && G.echoes.enabled; G.app.setEchoes(false); return { on, after: G.app.echoes }; })()`);
await step('replay: enter, loop, exit', `(async () => { const r = window.__gaga.app.replay; if (!r.enter()) throw new Error('nothing recorded'); await ${wait(700)}; const p = r.position; r.setLoop(1, 2); await ${wait(1500)}; const lp = r.position; r.exit(); await ${wait(300)}; if (!(${finite})) throw new Error('NaN'); return { duration: +r.duration.toFixed(1), moved: p > 0, inLoop: lp >= 1 && lp <= 2, active: r.active }; })()`);
await step('capture', `(async () => { const b = await window.__gaga.app.capture(); if (!b || b.size < 10000) throw new Error('tiny image'); return b.size; })()`);
const share = await step('share link', `(async () => { const a = window.__gaga.app, G = window.__gaga; await a.setLocation(a.locations[a.locations.length - 1].id); G.engine.releaseAll(); G.engine.setLayer('snake', 0.7); G.engine.setLayer('float', 0.4); a.setDials({ size: 1.3 }); await a.setEnsemble(2); a.setGait('strut'); a.setWander(true); const u = a.shareUrl(); a.setWander(false); a.setGait('walk'); a.comeBack(); return u; })()`);
if (share) {
  const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p2.on('pageerror', (e) => errs.push('share page: ' + e.message));
  await p2.goto(share, { waitUntil: 'load' });
  await p2.waitForFunction(() => window.__gaga && window.__gaga.app, null, { timeout: 30000 });
  await p2.waitForTimeout(3000);
  const st = await p2.evaluate(() => { const G = window.__gaga; return { place: G.app.location, words: G.engine.getLayers().filter((l) => l.target > 0).map((l) => l.id).sort().join(','), size: G.app.dials.size, dancers: G.app.ensemble + 1, gait: G.app.gait, wander: G.app.wander }; });
  console.log('     share round trip', JSON.stringify(st));
  if (!/snake/.test(st.words) || st.size !== 1.3 || st.dancers !== 3 || st.gait !== 'strut' || !st.wander) fails.push('share round trip');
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
if (ROUTED) {
  await step('logo goes home', `(async () => { document.querySelector('.topbar .brand').click(); await ${wait(1200)}; const e = document.querySelector('.entry'); const on = window.__gaga.engine.getLayers().filter((l) => l.target > 0).map((l) => l.id).join(); if (location.pathname !== '${home}' || !e || e.classList.contains('is-leaving') || +getComputedStyle(e).opacity < 0.9) throw new Error('not home: ' + location.pathname); if (on !== 'groove') throw new Error('landing words ' + on); return { path: location.pathname, on }; })()`);
  await page.goBack(); await page.waitForTimeout(1500);
  await step('back returns to explore', `(async () => { if (location.pathname !== '${home}explore' || document.querySelector('.ui').classList.contains('is-pre')) throw new Error('at ' + location.pathname); return location.pathname; })()`);
  await page.goto(new URL('study/snake', url).href, { waitUntil: 'load' }); await page.waitForFunction(() => window.__gaga && window.__gaga.app, null, { timeout: 30000 }); await page.waitForTimeout(1500);
  await step('deep link study/snake', `(async () => { if (location.pathname !== '${home}study/snake' || document.querySelector('.ui').dataset.panel !== 'card') throw new Error('at ' + location.pathname + ' panel ' + document.querySelector('.ui').dataset.panel); return location.pathname; })()`);
}
console.log(errs.length ? 'console errors:\n' + errs.slice(0, 20).join('\n') : 'no console errors');
console.log(fails.length ? `FAILED: ${fails.join(' | ')}` : 'selftest passed');
await browser.close();
process.exit(fails.length || errs.length ? 1 : 0);
