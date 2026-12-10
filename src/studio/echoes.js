// echoes.js: multiple exposure in the spirit of Marey's chronophotography. Every `interval` seconds of dancer time the
// soloist's pose is frozen into one of `count` ghost bodies that fade from about 0.45 to 0 opacity over their life, so
// the last second or so of movement hangs in the air as a fan of translucent bodies.
// Ghosts are createFigure(..., { material: 'ghost', role: 'echo' }) bodies (geometry decoded once and shared). Poses are
// copied bone by bone from the soloist; flesh is skipped. Ghosts keep the soloist's object3d world transform at capture
// time. No shadows, no depth write. Off by default: setEnabled(true) starts capturing, setEnabled(false) hides everything.
import { createFigure } from '../figure.js';

const MAX = 12, PEAK = 0.45;

export async function createEchoes(THREE, { scene, figure, count = 7, interval = 0.18 } = {}) {
  const ghosts = []; // { fig, age }
  const noAO = scene.userData.gagaNoAO || (scene.userData.gagaNoAO = new Set());
  let n = Math.max(0, Math.min(MAX, Math.round(count))), intv = Math.max(0.03, interval);
  let enabled = false, tone = 'light', acc = 0, head = 0, disposed = false, growing = null;
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

  async function grow(to) {
    if (growing) return growing;
    growing = (async () => {
      while (ghosts.length < to && !disposed) {
        const fig = await createFigure(THREE, { material: 'ghost', role: 'echo' });
        if (disposed) { fig.dispose(); break; }
        fig.setFlesh({ gain: 0 });
        fig.setGhost({ tone, opacity: 0 });
        fig.object3d.visible = false;
        scene.add(fig.object3d); noAO.add(fig.mesh);
        ghosts.push({ fig, age: Infinity });
      }
      growing = null;
    })();
    return growing;
  }
  const life = () => Math.max(0.05, n * intv);
  function hide(g) { g.age = Infinity; g.fig.object3d.visible = false; }

  function capture() {
    const usable = Math.min(n, ghosts.length);
    if (!usable || !figure) return;
    const g = ghosts[head++ % usable], src = figure.bones, dst = g.fig.bones;
    for (let i = 0; i < src.length; i++) { dst[i].quaternion.copy(src[i].quaternion); dst[i].position.copy(src[i].position); }
    figure.object3d.updateWorldMatrix(true, false);
    figure.object3d.matrixWorld.decompose(_p, _q, _s);
    const o = g.fig.object3d;
    o.position.copy(_p); o.quaternion.copy(_q); o.scale.copy(_s);
    g.fig.update(0); // helper bones and matrices; no flesh
    g.age = 0; o.visible = true;
  }

  const echoes = {
    get enabled() { return enabled; },
    get count() { return n; },
    get interval() { return intv; },
    setEnabled(on) {
      on = !!on;
      if (on === enabled) return;
      enabled = on; acc = 0;
      if (!on) echoes.clear();
    },
    setCount(k) {
      n = Math.max(0, Math.min(MAX, Math.round(k)));
      if (n > ghosts.length) grow(n);
      ghosts.forEach((g, i) => { if (i >= n) hide(g); });
      head = 0;
    },
    setInterval(s) { intv = Math.max(0.03, s); },
    setTone(t) {
      tone = t === 'dark' ? 'dark' : 'light';
      ghosts.forEach((g) => g.fig.setGhost({ tone }));
    },
    update(dt = 0) {
      if (!enabled || !ghosts.length) return;
      dt = Math.max(0, Math.min(dt, 0.25));
      if (dt > 0) {
        acc += dt;
        for (const g of ghosts) g.age += dt;
        if (acc >= intv) { acc %= intv; capture(); }
      }
      const L = life();
      for (const g of ghosts) {
        if (!(g.age < L)) { if (g.fig.object3d.visible) hide(g); continue; }
        g.fig.setGhost({ opacity: PEAK * Math.pow(1 - g.age / L, 0.9) });
      }
    },
    clear() { acc = 0; head = 0; ghosts.forEach(hide); },
    dispose() {
      disposed = true;
      for (const g of ghosts) { noAO.delete(g.fig.mesh); scene.remove(g.fig.object3d); g.fig.dispose(); }
      ghosts.length = 0;
    },
  };
  await grow(n);
  return echoes;
}
