// main.js: bootstrap and frame loop. OWNER: integrator. Wires the modules described in CONTRACT.md.
import * as THREE from 'three';
import * as STUDIO from './studio/studio.js';
import { createPost } from './studio/post.js';
import { createCameraRig } from './studio/cameras.js';
import { createTrails } from './studio/trails.js';
import { createFigure } from './figure.js';
import { createEngine } from './motion/engine.js';
import { VOCAB, CLASS_SCRIPTS } from './vocab.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './ui/audio.js';
import { createReplay } from './replay.js';

const STEP = 1 / 30;
const FALLBACK_PLACES = [{ id: 'studio', name: 'Daylight studio', blurb: 'Tall windows, sun on the floor, curtained mirrors.', lightLabel: 'Sun' }];
const DIAL_DEFAULT = { size: 1, tempo: 1, level: 0 };
const DIAL_RANGE = { size: [0.5, 1.6], tempo: [0.6, 1.6], level: [-1, 1] };
const MAX_ENSEMBLE = 5;
const GAITS = ['walk', 'strut', 'run'];
const RESUME_KEY = 'gaga-world:resume'; // sessionStorage: the setup carried across a reload after a GPU reset
const RESETS_KEY = 'gaga-world:resets'; // sessionStorage: times of recent GPU resets, so reloads cannot loop
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

function showFatal(err) {
  console.error(err);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:auto 16px 16px 16px;padding:12px 14px;background:#fff;color:#111;font:13px/1.4 system-ui;border:1px solid #111;z-index:99';
  el.textContent = typeof err === 'string' ? err : 'The studio could not load: ' + (err && err.message ? err.message : err) + '. Reload the page to try again.';
  document.body.appendChild(el);
}

// A quiet notice for problems the studio can live with (a feature switched off, a link that only partly applied).
let noticeEl = null, noticeTimer = 0;
function notice(text, ms = 5000) {
  if (!noticeEl) {
    noticeEl = document.createElement('div');
    noticeEl.setAttribute('role', 'status');
    noticeEl.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);max-width:min(92vw,520px);padding:10px 14px;background:rgba(255,255,255,.96);color:#111;font:13px/1.4 system-ui,sans-serif;border:1px solid rgba(0,0,0,.18);border-radius:8px;z-index:100;transition:opacity .3s;pointer-events:none';
    document.body.appendChild(noticeEl);
  }
  noticeEl.textContent = text; noticeEl.style.opacity = '1';
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { noticeEl.style.opacity = '0'; }, ms);
}

function hasWebGL2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

async function boot() {
  if (!hasWebGL2()) { showFatal('This browser cannot draw the studio: it needs WebGL 2. A recent Chrome, Safari, Firefox or Edge has it.'); return; }
  const canvas = document.getElementById('stage') || Object.assign(document.body.appendChild(document.createElement('canvas')), { id: 'stage' });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.05, 80);
  camera.position.set(2.6, 1.55, 4.2);

  const places = () => (Array.isArray(STUDIO.LOCATIONS) && STUDIO.LOCATIONS.length ? STUDIO.LOCATIONS : FALLBACK_PLACES);
  let studio = STUDIO.createStudio(THREE, { renderer, scene, quality: 'high', location: 'studio' });
  // The UI keeps one reference to the studio; this forwards every read to whichever place is current.
  const studioRef = new Proxy({}, { get: (_, k) => { const v = studio[k]; return typeof v === 'function' ? v.bind(studio) : v; } });

  const soloist = await createFigure(THREE, { material: studio.figureMaterial || 'charcoal', role: 'soloist' });
  scene.add(soloist.object3d);

  // "You" in Join mode: a second body with its own interpretation of the same cues. Only visible while joined.
  const participant = await createFigure(THREE, { material: studio.figureMaterial || 'charcoal', role: 'participant' });
  participant.object3d.visible = false;
  scene.add(participant.object3d);

  const engine = createEngine(THREE, { vocab: VOCAB });
  const soloId = engine.addPerformer(soloist, { seed: 7, role: 'soloist', variation: 0.5 });
  const partId = engine.addPerformer(participant, { seed: 19, role: 'participant', variation: 0.75 });

  const cameras = createCameraRig(THREE, { camera, dom: renderer.domElement, studio });
  const trails = createTrails(THREE, { scene, figure: soloist });
  const post = createPost(THREE, { renderer, scene, camera, quality: 'high' });
  const audio = createAudio();
  const replay = createReplay({ seconds: 30, fps: 30 });

  // the class: up to 5 more bodies, each its own take of the same words
  const ensemble = []; // { fig, id }
  let echoes = null, echoesLoading = null;
  const allFigures = () => [soloist, participant, ...ensemble.map((m) => m.fig)];
  let recList = [soloist];
  const recFigures = () => recList; // rebuilt when the class changes, not every frame
  const NO_GLOW = [];

  const listeners = {};
  const emit = (ev, data) => { for (const cb of listeners[ev] || []) { try { cb(data); } catch (e) { console.error(e); } } };

  function ensembleSpot(i) {
    const s = studio.ensembleSpots && studio.ensembleSpots[i];
    if (s && s.pos) return s;
    // fallback: flank the soloist, sides and slightly behind, facing them, clear of the default camera's line
    const base = studio.soloistSpot, side = i % 2 ? -1 : 1, row = Math.floor(i / 2);
    const ang = side * (1.25 + row * 0.55), r = 2.3 + row * 0.7;
    const pos = new THREE.Vector3(base.x + Math.sin(ang) * r, 0, base.z + Math.cos(ang) * r);
    return { pos, facing: Math.atan2(base.x - pos.x, base.z - pos.z) };
  }
  function placeFigures() {
    soloist.object3d.position.copy(studio.soloistSpot);
    participant.object3d.position.copy(studio.participantSpot);
    const toSolo = new THREE.Vector3().subVectors(studio.soloistSpot, studio.participantSpot);
    participant.object3d.rotation.y = Math.atan2(toSolo.x, toSolo.z) - 0.5;
    ensemble.forEach((m, i) => { const s = ensembleSpot(i); m.fig.object3d.position.copy(s.pos); m.fig.object3d.rotation.y = s.facing; });
  }
  let placeDefaultLight = studio.light;
  // the room for walking: walls, furniture, and every dancer back on its own spot
  function applyTravelWorld() {
    engine.setWorld?.({ bounds: studio.bounds, obstacles: studio.obstacles || [] });
    for (const id of [soloId, partId, ...ensemble.map((m) => m.id)]) engine.resetTravel?.(id);
  }
  function applyPlace() {
    placeFigures();
    applyTravelWorld();
    cameras.setStudio?.(studio);
    if (studio.grade) post.setGrade?.(studio.grade);
    const mat = studio.figureMaterial || 'charcoal';
    for (const f of allFigures()) f.setMaterial?.(mat);
    trails.setTone?.(studio.tone || 'light');
    echoes?.setTone?.(studio.tone || 'light');
    audio.setAmbience?.(studio.ambience || 'room');
    placeDefaultLight = studio.light;
  }
  applyPlace();

  async function swapPlace(id) {
    if (!places().some((p) => p.id === id)) throw new Error('Unknown place: ' + id);
    const prevId = studio.location || 'studio';
    if (prevId === id) return;
    await nextFrame(); // let the UI veil paint before the heavy work
    const quality = post.quality || 'high';
    studio.dispose?.();
    try {
      studio = STUDIO.createStudio(THREE, { renderer, scene, quality, location: id });
    } catch (err) {
      console.error(err);
      studio = STUDIO.createStudio(THREE, { renderer, scene, quality, location: prevId });
      applyPlace();
      throw err;
    }
    applyPlace();
    // compile the new room's shaders now, so the first frames after the veil lifts do not stall
    try { await renderer.compileAsync?.(scene, camera); } catch { /* compiles lazily instead */ }
    hideMarker(true);
    if (app.wander) for (const tid of travelers()) engine.setWander?.(tid, true);
    emit('place', { id: studio.location || id, tone: studio.tone || 'light' });
    emitTravel();
  }

  async function resizeEnsemble(n) {
    n = clamp(Math.round(Number(n) || 0), 0, MAX_ENSEMBLE);
    while (ensemble.length > n) { const m = ensemble.pop(); engine.removePerformer(m.id); m.fig.dispose(); }
    while (ensemble.length < n) {
      const i = ensemble.length;
      const fig = await createFigure(THREE, { material: soloist.materialName || studio.figureMaterial || 'charcoal', role: 'ensemble' });
      const s = ensembleSpot(i);
      fig.object3d.position.copy(s.pos); fig.object3d.rotation.y = s.facing;
      scene.add(fig.object3d);
      const id = engine.addPerformer(fig, { seed: 31 + i * 17, role: 'ensemble', variation: 0.7 });
      ensemble.push({ fig, id });
      engine.setWorld?.({ bounds: studio.bounds, obstacles: studio.obstacles || [] });
      engine.resetTravel?.(id);
      engine.setGait?.(id, app.gait);
      if (app.wander) engine.setWander?.(id, true);
    }
    recList = [soloist, ...ensemble.map((m) => m.fig)];
    emit('ensemble', ensemble.length);
  }

  // replay state (the buffer itself lives in replay.js)
  const rep = { active: false, playing: false, pos: 0, dur: 0, loop: null, snap: null };
  const repListeners = new Set();
  const emitRep = () => { for (const cb of repListeners) { try { cb(app.replay); } catch (e) { console.error(e); } } };
  const wipeInk = () => { trails.clear(); echoes?.clear?.(); };

  let dials = { ...DIAL_DEFAULT };
  let placeChain = Promise.resolve(), ensembleChain = Promise.resolve();
  let captureWaiters = [];

  // ---- travel helpers: who travels, the floor marker, keyboard steering state
  const travelers = () => [soloId, ...ensemble.map((m) => m.id)];
  let travelSig = '';
  function emitTravel() {
    const t = engine.getTravel?.(soloId);
    const d = { gait: app.gait, wander: app.wander, moving: !!t?.moving, mode: t?.mode || 'idle' };
    travelSig = `${d.gait}|${d.wander}|${d.moving}|${d.mode}`;
    emit('travel', d);
  }
  const marker = (() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.19, 48), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 3; m.visible = false; m.name = 'walk-marker'; m.userData.noAO = true;
    scene.add(m);
    return { m, want: 0, age: 0 };
  })();
  function showMarker(t) {
    marker.m.position.set(t.x, 0.012, t.z); marker.m.visible = true; marker.want = 1; marker.age = 0;
    marker.m.material.color.set(studio.tone === 'dark' ? 0xf4efe6 : 0x1c1b19);
  }
  function hideMarker(now = false) { marker.want = 0; if (now) { marker.m.material.opacity = 0; marker.m.visible = false; } }
  function markerTick(dt) {
    if (!marker.m.visible) return;
    marker.age += dt;
    const t = engine.getTravel?.(soloId);
    if (marker.want && (!t || t.mode !== 'goto') && marker.age > 0.4) marker.want = 0; // arrived or cancelled
    const o = marker.m.material.opacity, k = 1 - Math.exp(-dt / (marker.want ? 0.12 : 0.35));
    marker.m.material.opacity = o + (marker.want * 0.85 - o) * k;
    const pulse = 1 + 0.18 * Math.exp(-marker.age * 3) * Math.sin(marker.age * 14);
    marker.m.scale.setScalar(pulse);
    if (!marker.want && marker.m.material.opacity < 0.01) marker.m.visible = false;
  }
  // W A S D or arrows steer relative to the camera as it was when the keys changed (a cut never turns the dancer)
  const STEER_KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  const steerKeys = new Set(), steerBasis = { fx: 0, fz: 1, dirty: true };
  let steering = false, runHeld = false, shiftDown = false; // shiftDown: Shift held, whatever else is happening
  const steerMode = () => (cameras.mode === 'orbit' || cameras.mode === 'director') && !rep.active && !lost;
  const typing = (el) => el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName));
  let lost = false; // the GPU context went away (set by the context-lost handler below)
  let steerSig = '', steerableNow = null;
  function emitSteer() { const k = [...steerKeys].sort().join(''); if (k !== steerSig) { steerSig = k; emit('steer', [...steerKeys]); } }
  function emitSteerable() { const on = steerMode(); if (on !== steerableNow) { steerableNow = on; emit('steerable', on); } }
  function stopSteer() {
    steerKeys.clear(); emitSteer();
    if (steering) { steering = false; engine.steer?.(soloId, null); }
    if (runHeld) { runHeld = false; engine.setGait?.(soloId, app.gait); }
  }
  function steerTick() {
    if (!steerKeys.size || !steerMode()) { if (steering || runHeld) stopSteer(); return; }
    if (steerBasis.dirty) {
      camera.getWorldDirection(tmpSteer);
      const n = Math.hypot(tmpSteer.x, tmpSteer.z) || 1;
      steerBasis.fx = tmpSteer.x / n; steerBasis.fz = tmpSteer.z / n; steerBasis.dirty = false;
    }
    const f = (steerKeys.has('f') ? 1 : 0) - (steerKeys.has('b') ? 1 : 0), r = (steerKeys.has('r') ? 1 : 0) - (steerKeys.has('l') ? 1 : 0);
    const { fx, fz } = steerBasis, dx = fx * f - fz * r, dz = fz * f + fx * r, m = Math.hypot(dx, dz);
    if (m < 1e-6) { if (steering) { steering = false; engine.steer?.(soloId, null); } return; }
    const first = !steering;
    steering = true;
    if (shiftDown && !runHeld) { runHeld = true; engine.setGait?.(soloId, 'run'); } // Shift pressed with (or just before) the arrow
    app.steer({ x: dx / m, z: dz / m });
    if (first) emitTravel();
  }
  const tmpSteer = new THREE.Vector3();
  let rangeByPointer = null; // a slider last grabbed with the pointer never keeps the arrow keys
  window.addEventListener('pointerdown', (e) => { const t = e.target; rangeByPointer = t && t.tagName === 'INPUT' && t.type === 'range' ? t : null; }, true);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (typing(e.target) && e.target !== rangeByPointer) || !steerMode()) return;
    if (e.key === 'Shift') {
      shiftDown = true;
      if (!runHeld && (steering || steerKeys.size)) { runHeld = true; engine.setGait?.(soloId, 'run'); }
      return;
    }
    const k = STEER_KEYS[e.code];
    if (!k) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (!steerKeys.has(k)) { steerKeys.add(k); steerBasis.dirty = true; emitSteer(); }
    if (e.shiftKey && !runHeld) { runHeld = true; engine.setGait?.(soloId, 'run'); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Tab') rangeByPointer = null;
    if (e.key === 'Shift') { shiftDown = false; if (runHeld) { runHeld = false; engine.setGait?.(soloId, app.gait); } return; }
    const k = STEER_KEYS[e.code];
    if (k && steerKeys.delete(k)) { steerBasis.dirty = true; emitSteer(); }
  });
  window.addEventListener('blur', () => { shiftDown = false; stopSteer(); });
  // a slider dragged with the pointer hands the arrow keys back to steering (keyboard focus on a slider keeps them)
  window.addEventListener('pointerup', () => {
    const el = document.activeElement;
    if (el && el.tagName === 'INPUT' && el.type === 'range') queueMicrotask(() => { if (document.activeElement === el) el.blur(); });
  }, true);

  // Training controls. Speed and pause apply to dancer time only (engine, flesh, trails), never to camera or UI.
  let mapForced = false, stepBudget = 0;
  const app = {
    speed: 1, paused: false, trails: false, take: 1, echoes: false,
    // Same cues, new choices: re-seed the soloist (seed 7 is take 1). Seeds follow from the take number, so takes repeat.
    newTake() { this.take += 1; const seed = 7 + this.take * 104729 % 99991; engine.setSeed(soloId, seed); return { take: this.take, seed }; },
    setSpeed(x) { this.speed = [0.25, 0.5, 1].includes(x) ? x : 1; },
    setPaused(p) { this.paused = !!p; },
    step() { this.paused = true; stepBudget += STEP; },
    setTrails(on) { this.trails = !!on; trails.setEnabled(this.trails); if (!on) trails.clear(); },
    study(view) { cameras.study(view); },
    show(id) {
      const v = VOCAB.find((w) => w.id === id);
      if (!v) return null;
      const p = v.show || { view: 'three', speed: 1 };
      this.setSpeed(p.speed); this.setPaused(false); this.setTrails(!!p.trails); cameras.study(p.view);
      mapForced = !!p.map;
      return p;
    },

    // places
    get locations() { return places(); },
    get location() { return studio.location || 'studio'; },
    get tone() { return studio.tone || 'light'; },
    get light() { return Number.isFinite(studio.light) ? studio.light : 0.5; },
    get lightLabel() { return studio.lightLabel || places().find((p) => p.id === app.location)?.lightLabel || 'Light'; },
    setLocation(id) { placeChain = placeChain.catch(() => {}).then(() => swapPlace(id)); return placeChain; },
    setLight(v) { if (Number.isFinite(+v)) studio.setLight?.(clamp(+v, 0, 1)); },

    // body dials
    get dials() { return { ...dials }; },
    setDials(p = {}) {
      for (const k of Object.keys(DIAL_RANGE)) if (p[k] != null && Number.isFinite(+p[k])) dials[k] = clamp(+p[k], ...DIAL_RANGE[k]);
      engine.setDials?.({ ...dials });
      emit('dials', { ...dials });
    },
    resetDials() { this.setDials(DIAL_DEFAULT); },

    // the class
    get ensemble() { return ensemble.length; },
    setEnsemble(n) { ensembleChain = ensembleChain.catch(() => {}).then(() => resizeEnsemble(n)); return ensembleChain; },
    get figures() { return allFigures(); },

    // travel: the soloist (and the class) walk, strut or run through the room while the words keep playing
    gait: 'walk', wander: false,
    setGait(g) {
      if (!GAITS.includes(g)) return;
      this.gait = g;
      engine.setGait?.('all', g);
      if (runHeld) engine.setGait?.(soloId, 'run');
      emitTravel();
    },
    setWander(on) {
      this.wander = !!on;
      if (this.wander) { stopSteer(); hideMarker(); }
      for (const id of travelers()) engine.setWander?.(id, this.wander);
      emitTravel();
    },
    walkTo(p) {
      if (!p || !Number.isFinite(+p.x) || !Number.isFinite(+p.z) || !engine.walkTo || rep.active) return null;
      stopSteer();
      const t = engine.walkTo(soloId, { x: +p.x, z: +p.z });
      if (t) showMarker(t); else hideMarker(); // with wander on, the dancer resumes wandering after arriving
      emitTravel();
      return t ? { x: t.x, z: t.z } : null;
    },
    steer(v) { // a world direction, or null to stop (the keyboard uses this too)
      if (!engine.steer) return;
      if (!v) { engine.steer(soloId, null); return; }
      if (this.wander) this.setWander(false); // steering takes over from wandering, for the class too
      hideMarker();
      engine.steer(soloId, { x: +v.x || 0, z: +v.z || 0 });
    },
    comeBack() {
      stopSteer(); this.wander = false; hideMarker();
      for (const id of travelers()) engine.setWander?.(id, false);
      engine.comeBack?.('all');
      emitTravel();
    },
    // the on-screen arrows: 'f' away from the camera, 'b' toward it, 'l', 'r'; held like the keys
    steerPress(dir, down) {
      if (!['f', 'b', 'l', 'r'].includes(dir) || (down && !steerMode())) return false;
      if (down ? !steerKeys.has(dir) : steerKeys.has(dir)) { if (down) steerKeys.add(dir); else steerKeys.delete(dir); steerBasis.dirty = true; emitSteer(); }
      return true;
    },
    canSteer() { return steerMode(); },
    travel() { const t = engine.getTravel?.(soloId); return t ? { ...t, target: t.target ? { ...t.target } : null } : null; },

    // multiple exposure
    setEchoes(on) {
      this.echoes = !!on;
      if (this.echoes && !echoes) {
        echoesLoading ||= import('./studio/echoes.js')
          .then((m) => m.createEchoes(THREE, { scene, figure: soloist }))
          .then((e) => { echoes = e; echoes.setTone?.(studio.tone || 'light'); echoes.setEnabled(app.echoes); })
          .catch((err) => { console.error(err); app.echoes = false; echoesLoading = null; notice('Echoes could not start in this browser.'); emit('echoes', false); });
      }
      echoes?.setEnabled(this.echoes);
      if (!this.echoes) echoes?.clear?.();
      emit('echoes', this.echoes);
      return echoesLoading || Promise.resolve();
    },

    // replay of the last 30 s ('change' fires on state changes; read position every frame for a scrubber)
    replay: {
      get active() { return rep.active; },
      get available() { return replay.duration; },
      get duration() { return rep.active ? rep.dur : replay.duration; },
      get position() { return rep.pos; },
      get playing() { return rep.playing; },
      get loop() { return rep.loop ? [...rep.loop] : null; },
      enter() {
        if (rep.active) return true;
        const d = replay.duration;
        if (d < 1) return false;
        rep.dur = d; rep.snap = replay.snapshot(recFigures());
        rep.active = true; rep.pos = Math.max(0, d - 6); rep.playing = true; rep.loop = null;
        stopSteer(); wipeInk(); emitRep(); emitSteerable(); return true;
      },
      exit() {
        if (!rep.active) return;
        replay.restore(rep.snap); rep.snap = null;
        rep.active = false; rep.playing = false; rep.loop = null;
        wipeInk(); emitRep(); emitSteerable();
      },
      seek(s) { if (!rep.active || !Number.isFinite(+s)) return; rep.pos = clamp(+s, 0, rep.dur); wipeInk(); emitRep(); },
      play() { if (!rep.active) return; if (!rep.loop && rep.pos >= rep.dur - 1e-3) rep.pos = 0; rep.playing = true; emitRep(); },
      pause() { if (!rep.active) return; rep.playing = false; emitRep(); },
      setLoop(a, b) {
        if (!rep.active) return;
        a = clamp(+a || 0, 0, rep.dur); b = clamp(+b || 0, 0, rep.dur);
        if (b - a < 0.3) return;
        rep.loop = [a, b]; if (rep.pos < a || rep.pos > b) rep.pos = a; rep.playing = true; emitRep();
      },
      clearLoop() { rep.loop = null; emitRep(); },
      on(ev, cb) { if (ev !== 'change') return () => {}; repListeners.add(cb); return () => repListeners.delete(cb); },
    },

    // a PNG of the canvas (the DOM interface is never part of it)
    capture() { return new Promise((resolve, reject) => captureWaiters.push({ resolve, reject })); },

    // a link that rebuilds this setup: place, words, dials, class size, echoes, light
    shareUrl() {
      const u = new URL(location.href); u.search = ''; u.hash = '';
      const p = []; // built by hand so the link stays readable (ids, digits, ':' and ',' only)
      if (app.location !== 'studio') p.push('place=' + encodeURIComponent(app.location));
      const words = engine.getLayers().filter((l) => l.target > 0).map((l) => `${encodeURIComponent(l.id)}:${+(+l.target).toFixed(2)}`);
      if (words.length) p.push('words=' + words.join(','));
      if (dials.size !== 1 || dials.tempo !== 1 || dials.level !== 0) p.push('dials=' + [dials.size, dials.tempo, dials.level].map((v) => +v.toFixed(2)).join(','));
      if (ensemble.length) p.push('dancers=' + (ensemble.length + 1));
      if (app.echoes) p.push('echoes=1');
      if (app.gait !== 'walk') p.push('gait=' + app.gait);
      if (app.wander) p.push('wander=1');
      if (Number.isFinite(studio.light) && Math.abs(studio.light - placeDefaultLight) > 0.01) p.push('light=' + +studio.light.toFixed(2));
      return u.toString().replace(/\?$/, '') + (p.length ? '?' + p.join('&') : '');
    },

    on(ev, cb) { (listeners[ev] ||= new Set()).add(cb); return () => listeners[ev].delete(cb); },
  };

  const ui = createUI({ vocab: VOCAB, scripts: CLASS_SCRIPTS, engine, cameras, audio, figures: allFigures, post, studio: studioRef, app });
  ui.on?.('settings', (s, key) => {
    mapForced = false;
    if (key === 'material' && s?.material) for (const m of ensemble) m.fig.setMaterial?.(s.material);
  });

  cameras.on('mode', (m) => {
    const joined = m === 'join';
    participant.object3d.visible = joined;
    participant.setHeadVisible(!joined);
    if (!joined) engine.setThread?.(partId, { target: null });
    if (!steerMode()) stopSteer();
    emitSteerable();
  });

  // Pointer. Click or tap a dancer: a movement starts at that point and travels through the body.
  // Double-click the soloist in Orbit: the camera follows that body part. In Join the cursor is a thread on your hands.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), threadTarget = new THREE.Vector3();
  let down = null, lastThreadMove = -1e9;
  const toNdc = (e) => { const r = renderer.domElement.getBoundingClientRect(); return ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  function pick(e, soloOnly = false) {
    ray.setFromCamera(toNdc(e), camera);
    const cands = soloOnly ? [{ fig: soloist, id: soloId }] : [{ fig: soloist, id: soloId }, ...ensemble];
    let best = null;
    for (const c of cands) {
      if (!c.fig.object3d.visible) continue;
      followBounds(c.fig);
      const hit = ray.intersectObject(c.fig.mesh, false)[0];
      if (hit && (!best || hit.distance < best.hit.distance)) best = { ...c, hit };
    }
    if (!best) return null;
    let bone = null, bestD = Infinity;
    for (const b of best.fig.bones) {
      if (b.name === 'root') continue;
      const d = b.getWorldPosition(tmp).distanceTo(best.hit.point);
      if (d < bestD) { bestD = d; bone = b.name; }
    }
    return bone ? { ...best, bone } : null;
  }
  // A skinned mesh tests its bounding sphere before its triangles, and that sphere was measured once at home.
  // Once the body travels it has to move with the pelvis, or clicks on a dancer across the room miss.
  function followBounds(fig) {
    const m = fig.mesh;
    if (!m?.isSkinnedMesh) return;
    if (!m.boundingSphere) m.computeBoundingSphere();
    m.boundingBox = null;
    const pel = fig.byName?.pelvis;
    if (!pel) return;
    pel.getWorldPosition(tmp); m.worldToLocal(tmp);
    m.boundingSphere.center.copy(tmp); m.boundingSphere.radius = Math.max(m.boundingSphere.radius, 1.6);
  }
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), floorHit = new THREE.Vector3();
  function floorPoint(e) {
    ray.setFromCamera(toNdc(e), camera);
    if (!ray.ray.intersectPlane(floorPlane, floorHit)) return null;
    const B = studio.bounds;
    if (B && (floorHit.x < B.minX - 1 || floorHit.x > B.maxX + 1 || floorHit.z < B.minZ - 1 || floorHit.z > B.maxZ + 1)) return null;
    return floorHit;
  }
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, button: e.button }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    const d = down; down = null;
    if (!d || d.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    if (cameras.mode === 'join' || rep.active || !engine.impulse) return;
    const p = pick(e);
    if (!p) { // the floor: walk there
      if (document.pointerLockElement) return;
      const f = floorPoint(e);
      if (f) app.walkTo(f);
      return;
    }
    if (engine.impulse(p.id, p.bone, 1)) emit('impulse', { bone: p.bone, soloist: p.id === soloId });
  });
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (cameras.mode !== 'orbit') return;
    const p = pick(e, true);
    if (p) cameras.focus(p.bone);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (cameras.mode !== 'join' || !engine.setThread) return;
    ray.setFromCamera(toNdc(e), camera);
    threadTarget.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 0.55);
    const hand = ndc.x < -0.15 ? 'L' : ndc.x > 0.15 ? 'R' : 'both';
    engine.setThread(partId, { target: threadTarget, hand, strength: 0.7 });
    lastThreadMove = performance.now();
  });
  renderer.domElement.addEventListener('pointerleave', () => engine.setThread?.(partId, { target: null }));

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  // The setup, for share links and for coming back after a GPU reset.
  const currentState = () => ({
    place: app.location, light: studio.light, dials: { ...dials }, dancers: ensemble.length + 1, echoes: app.echoes, gait: app.gait, wander: app.wander,
    words: engine.getLayers().filter((l) => l.target > 0).map((l) => [l.id, +(+l.target).toFixed(2)]),
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (lost) return;
    lost = true;
    const waiting = captureWaiters; captureWaiters = [];
    for (const w of waiting) w.reject(new Error('The graphics processor reset.'));
    // Reload with the setup, but never loop: two resets inside a minute means the device needs a break first.
    let recent = [];
    try { recent = JSON.parse(sessionStorage.getItem(RESETS_KEY) || '[]').filter((t) => Date.now() - t < 60000); } catch { /* ignore */ }
    if (recent.length >= 2) { notice('The graphics processor keeps resetting. Close other heavy tabs or apps, then reload the page.', 60000); return; }
    try {
      sessionStorage.setItem(RESETS_KEY, JSON.stringify([...recent, Date.now()]));
      sessionStorage.setItem(RESUME_KEY, JSON.stringify(currentState()));
    } catch { /* private mode */ }
    notice('The graphics processor reset. Reloading the studio with your setup.', 8000);
    setTimeout(() => location.reload(), 2500);
  }, false);

  // One failing part must never stop the dancing: each stage is guarded, and an optional stage that keeps
  // failing is switched off with a notice.
  const OPTIONAL = { trails: 'Trails', echoes: 'Echoes', audio: 'Sound', replay: 'Replay', ensemble: 'The class' };
  const faults = new Map();
  function guard(name, fn) {
    const f = faults.get(name);
    if (f?.off) return;
    try { fn(); if (f) f.streak = 0; }
    catch (err) {
      const g = f || { streak: 0, total: 0, off: false };
      faults.set(name, g);
      g.streak++; g.total++;
      if (g.total === 1) console.error(`[gaga] ${name} failed`, err);
      if (OPTIONAL[name] && g.streak >= 20) {
        g.off = true;
        if (name === 'trails') app.setTrails(false);
        if (name === 'echoes') { app.echoes = false; echoes?.setEnabled(false); }
        notice(`${OPTIONAL[name]} stopped after an error. Everything else keeps running.`);
      }
    }
  }

  let last = performance.now(), danceTime = 0;
  function frame(now) {
    requestAnimationFrame(frame); // scheduled first, so an error below can never stop the loop
    if (lost) return;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 20);
    last = now;
    guard('ui', () => ui.update(dt));
    let ddt = 0;
    if (rep.active) {
      // Replay: dancer time stands still; the bones come from the buffer and flesh and ink follow the replay's clock.
      ddt = rep.playing ? dt * app.speed : 0;
      if (rep.playing) {
        rep.pos += ddt;
        if (rep.loop) { if (rep.pos > rep.loop[1]) { rep.pos = rep.loop[0]; wipeInk(); } }
        else if (rep.pos >= rep.dur) { rep.pos = rep.dur; rep.playing = false; emitRep(); }
      }
      guard('replay', () => replay.apply(recFigures(), rep.pos));
      soloist.setGlow(NO_GLOW);
    } else {
      ddt = app.paused ? 0 : dt * app.speed;
      if (app.paused && stepBudget > 0) { ddt = STEP; stepBudget = Math.max(0, stepBudget - STEP); }
      danceTime += ddt;
      if (cameras.mode === 'join' && lastThreadMove > 0 && now - lastThreadMove > 2500) {
        engine.setThread?.(partId, { target: null }); lastThreadMove = -1e9;
      }
      steerTick();
      guard('engine', () => engine.update(ddt, danceTime));
      const showMap = !!ui.settings.sensationMap || mapForced;
      soloist.setGlow(showMap ? engine.getGlowPoints(soloId) : NO_GLOW);
    }
    guard('figures', () => {
      soloist.setFlesh(engine.getFleshParams(soloId));
      soloist.update(ddt);
      if (participant.object3d.visible) { participant.setFlesh(engine.getFleshParams(partId)); participant.update(ddt); }
    });
    guard('ensemble', () => { for (const m of ensemble) { m.fig.setFlesh(engine.getFleshParams(m.id)); m.fig.update(ddt); } });
    if (!rep.active && ddt > 0) guard('replay', () => replay.record(recFigures(), danceTime));
    guard('trails', () => trails.update(ddt));
    if (echoes) guard('echoes', () => echoes.update(ddt));
    guard('studio', () => studio.update(dt, now / 1000));
    markerTick(dt);
    { const t = engine.getTravel?.(soloId); if (t && `${app.gait}|${app.wander}|${!!t.moving}|${t.mode}` !== travelSig) emitTravel(); }
    const activity = engine.getActivity(soloId);
    guard('cameras', () => cameras.update(dt, { activity, soloist, participant: participant.object3d.visible ? participant : null }));
    guard('render', () => post.render(dt));
    if (captureWaiters.length) {
      const waiting = captureWaiters; captureWaiters = [];
      try {
        renderer.domElement.toBlob((blob) => { for (const w of waiting) blob ? w.resolve(blob) : w.reject(new Error('The image could not be made.')); }, 'image/png');
      } catch (err) { for (const w of waiting) w.reject(err); }
    }
    guard('audio', () => audio.update(dt, activity, engine.getLayers()));
  }
  requestAnimationFrame(frame);

  // A shared link (?place=&words=&dials=&dancers=&echoes=&light=&gait=&wander=) or the setup saved before a GPU reset.
  function readStartState() {
    const st = {};
    try { const r = sessionStorage.getItem(RESUME_KEY); if (r) { sessionStorage.removeItem(RESUME_KEY); Object.assign(st, JSON.parse(r)); return st; } } catch { /* ignore */ }
    const num = (s) => (s == null || String(s).trim() === '' ? NaN : Number(s));
    try {
      const q = new URLSearchParams(location.search);
      if (q.has('place')) st.place = q.get('place');
      if (q.has('words')) st.words = q.get('words').split(',').filter(Boolean).map((s) => { const [id, v] = s.split(':'); return [id, v == null || v === '' ? 0.6 : num(v)]; });
      if (q.has('dials')) { const [size, tempo, level] = q.get('dials').split(',').map(num); st.dials = { size, tempo, level }; }
      if (q.has('dancers')) st.dancers = num(q.get('dancers'));
      if (q.has('echoes')) st.echoes = q.get('echoes') === '1';
      if (q.has('light')) st.light = num(q.get('light'));
      if (q.has('gait')) st.gait = q.get('gait');
      if (q.has('wander')) st.wander = q.get('wander') === '1';
    } catch { /* ignore */ }
    return st;
  }
  async function applyStartState(st) {
    try {
      if (st.place && st.place !== 'studio' && places().some((p) => p.id === st.place)) await app.setLocation(st.place);
      if (Number.isFinite(st.light)) app.setLight(st.light);
      if (st.dials && typeof st.dials === 'object') app.setDials(st.dials);
      const words = Array.isArray(st.words) ? st.words.filter((w) => Array.isArray(w) && VOCAB.some((v) => v.id === w[0]) && Number.isFinite(w[1])) : [];
      if (words.length) { engine.releaseAll(); for (const [id, v] of words) engine.setLayer(id, clamp(v, 0.1, 1)); }
      if (Number.isFinite(st.dancers) && st.dancers > 1) await app.setEnsemble(st.dancers - 1);
      if (st.echoes) app.setEchoes(true);
      if (GAITS.includes(st.gait)) app.setGait(st.gait);
      if (st.wander) app.setWander(true);
    } catch (err) { console.error(err); notice('Part of that link could not be applied.'); }
  }
  applyStartState(readStartState());

  window.__gaga = {
    THREE, scene, camera, renderer, soloist, participant, engine, cameras, trails, post, ui, audio, app, replay, ensemble, soloId,
    get studio() { return studio; }, get echoes() { return echoes; }, faults,
  };
}

boot().catch(showFatal);
