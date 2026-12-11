// engine.js: Gaga motion engine. OWNER: builder C. API in CONTRACT.md (Motion engine section).
// Pipeline per performer per frame: layer envelopes (with a personal onset delay) -> modifiers and clocks ->
// base stance + slow carrier shape -> breath, drift, weight shifts, small gestures -> quality generators ->
// threads -> posture modifiers -> stance and balance -> gaze -> follow-through -> joint springs -> accents ->
// rig (soft joint limits, arm aim, collisions, leg IK onto planted feet).
// Wave 4: dials (size, tempo, level), click impulses that travel through the body graph (travel.js), the ensemble role,
// and the engines word's re-timing of everything else so it starts at the far engine.
// Deterministic for a given seed and dt sequence; no allocations in the per-frame path.
import { makeRng, n1, n2, n3, clamp, smoothstep, smoother, cd2 } from './noise.js';
import { createRig, BASE, NCH, TR, PX, PY, PZ, A, L, ac, lc, STW, FYAW, REL, WS, GW, SG, GROUPS, CH_GROUP, NTR, ARM0, ARMN, LEG0, LEGN } from './rig.js';
import { createShapeState, updateShapes, spreadSpine, createArmState, updateArms } from './shapes.js';
import { Q, QUALITY_ORDER, baseLayer } from './qualities.js';
import { NN, NI, KIND, SIDE, DISTAL, DIST, NODE_BONE, nodeOfBone, nodeApply, pulse } from './travel.js';
import { BONE_INDEX, BONE_BY_NAME, BONES } from '../skeleton.js';
import { createGait } from './gait.js';

const TAU = Math.PI * 2, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const T3 = (i, k) => TR + 3 * i + k;
const REGIONS = ['center', 'pelvis', 'spine', 'arms', 'hands', 'legs', 'feet', 'head', 'flesh'];
const IDLE_REG = { center: 0.06, pelvis: 0.06, spine: 0.1, arms: 0.1, hands: 0.15, legs: 0.05, feet: 0.05, head: 0.12, flesh: 0.1 };

// channel -> region for measured activity, with a speed normalizer (deg/s or m/s that reads as "full")
const CH_REGION = new Array(NCH).fill(null), CH_NORM = new Float32Array(NCH).fill(1);
for (let i = 0; i < NTR; i++) for (let k = 0; k < 3; k++) { const c = T3(i, k); CH_REGION[c] = i === 0 ? 'pelvis' : i < 7 ? 'spine' : 'head'; CH_NORM[c] = i === 0 ? 60 : i < 7 ? 25 : 90; }
CH_REGION[PX] = CH_REGION[PZ] = 'center'; CH_NORM[PX] = CH_NORM[PZ] = 0.25; CH_REGION[PY] = 'legs'; CH_NORM[PY] = 0.25;
for (let s = 0; s < 2; s++) {
  for (const k of [A.CLF, A.CLA]) { CH_REGION[ac(s, k)] = 'arms'; CH_NORM[ac(s, k)] = 60; }
  for (const k of [A.UEL, A.UAZ, A.UTW, A.EF]) { CH_REGION[ac(s, k)] = 'arms'; CH_NORM[ac(s, k)] = 200; }
  for (const k of [A.FTW, A.WF, A.WA]) { CH_REGION[ac(s, k)] = 'hands'; CH_NORM[ac(s, k)] = 300; }
  for (let f = 0; f < 10; f++) { CH_REGION[ac(s, A.CURL + f)] = 'hands'; CH_NORM[ac(s, A.CURL + f)] = 3; }
  CH_REGION[lc(s, L.PEEL)] = 'feet'; CH_NORM[lc(s, L.PEEL)] = 3; CH_REGION[lc(s, L.LIFT)] = 'feet'; CH_NORM[lc(s, L.LIFT)] = 0.6;
  CH_REGION[lc(s, L.KNEE)] = 'legs'; CH_NORM[lc(s, L.KNEE)] = 80; CH_REGION[lc(s, L.INV)] = 'feet'; CH_NORM[lc(s, L.INV)] = 60; CH_REGION[lc(s, L.TOE)] = 'feet'; CH_NORM[lc(s, L.TOE)] = 150;
}

const GROUP_LIST = Object.keys(GROUPS);
const CH_G = Int8Array.from(CH_GROUP.map(g => GROUP_LIST.indexOf(g)));
const G_OM = Float32Array.from(GROUP_LIST.map(g => GROUPS[g][0]));
const G_ZE = Float32Array.from(GROUP_LIST.map(g => GROUPS[g][1]));
// how much looseness (boil, shake, flesh...) lowers damping per group
const G_LOOSE = Float32Array.from(GROUP_LIST.map(g => ({ pel: 0.3, ppos: 0.2, spine: 0.55, neck: 0.7, head: 0.8, clav: 0.7, uarm: 0.9, elbow: 1, ftw: 1, wrist: 1, fing: 1, leg: 0.2, stance: 0, ws: 0, gaze: 0 }[g])));
// how much stiffness modifiers (thick, grab) apply per group
const G_STIFF = Float32Array.from(GROUP_LIST.map(g => ({ stance: 0, ws: 0.5, gaze: 0 }[g] ?? 1)));

// ---- support polygon helpers (convex hull of floor contacts in the x,z plane; no allocation)
const _ux = new Float64Array(24), _uz = new Float64Array(24), _ord = new Int32Array(24), _hi = new Int32Array(48);
const _hxs = new Float64Array(24), _hzs = new Float64Array(24);
let _qx = 0, _qz = 0, _hcx = 0, _hcz = 0;
function cross3(xs, zs, o, a, b) { return (xs[a] - xs[o]) * (zs[b] - zs[o]) - (zs[a] - zs[o]) * (xs[b] - xs[o]); }
// returns the hull size m; hull points are left in _hxs/_hzs (counter-clockwise in x,z) and their mean in _hcx/_hcz
function buildHull(xs, zs, n) {
  for (let i = 0; i < n; i++) _ord[i] = i;
  for (let i = 1; i < n; i++) {
    const k = _ord[i]; let j = i - 1;
    while (j >= 0 && (xs[_ord[j]] > xs[k] || (xs[_ord[j]] === xs[k] && zs[_ord[j]] > zs[k]))) { _ord[j + 1] = _ord[j]; j--; }
    _ord[j + 1] = k;
  }
  let m = 0;
  for (let i = 0; i < n; i++) { while (m >= 2 && cross3(xs, zs, _hi[m - 2], _hi[m - 1], _ord[i]) <= 0) m--; _hi[m++] = _ord[i]; }
  for (let i = n - 2, t = m + 1; i >= 0; i--) { while (m >= t && cross3(xs, zs, _hi[m - 2], _hi[m - 1], _ord[i]) <= 0) m--; _hi[m++] = _ord[i]; }
  if (n > 1) m--;
  let sx = 0, sz = 0;
  for (let i = 0; i < m; i++) { _hxs[i] = xs[_hi[i]]; _hzs[i] = zs[_hi[i]]; sx += _hxs[i]; sz += _hzs[i]; }
  _hcx = m ? sx / m : 0; _hcz = m ? sz / m : 0;
  return m;
}
// signed distance from (x,z) to the hull (positive inside); nearest boundary point in _qx,_qz
function hullQuery(m, x, z) {
  if (m < 1) return -1;
  if (m === 1) { _qx = _hxs[0]; _qz = _hzs[0]; return -Math.hypot(x - _qx, z - _qz); }
  let best = 1e9, inside = m >= 3;
  for (let i = 0; i < m; i++) {
    const j = i + 1 === m ? 0 : i + 1, ax = _hxs[i], az = _hzs[i], ex = _hxs[j] - ax, ez = _hzs[j] - az, L2 = ex * ex + ez * ez;
    const t = L2 > 1e-12 ? clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1) : 0;
    const px = ax + ex * t, pz = az + ez * t, dd = Math.hypot(x - px, z - pz);
    if (dd < best) { best = dd; _qx = px; _qz = pz; }
    if ((x - ax) * (-ez) + (z - az) * ex < 0) inside = false;
  }
  return inside ? best : -best;
}
// per-bone mass points for the whole-body centre of mass (Winter fractions, same as the motion lab)
const SEGM = [['head', 0.069, 0.5], ['neck01', 0.006, 0.5], ['neck02', 0.006, 0.5], ['pelvis', 0.142, 0.4],
  ['spine01', 0.0463, 0.5], ['spine02', 0.0463, 0.5], ['spine03', 0.0464, 0.5], ['spine04', 0.072, 0.5], ['spine05', 0.072, 0.5], ['spine06', 0.072, 0.5],
  ...['_L', '_R'].flatMap(s => [['upperarm' + s, 0.028, 0.436], ['forearm' + s, 0.016, 0.43], ['hand' + s, 0.006, 0.8], ['thigh' + s, 0.1, 0.433], ['shin' + s, 0.0465, 0.433], ['foot' + s, 0.0145, 0.45]])]
  .map(([n, m, f]) => { const b = BONES[BONE_INDEX[n]]; return { i: BONE_INDEX[n], m, v: [(b.tail[0] - b.head[0]) * f, (b.tail[1] - b.head[1]) * f, (b.tail[2] - b.head[2]) * f] }; });
const CHAIN_BETA = [0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.9, 0.9, 0.9]; // neck and head take nearly all of their moving part from the segment below (the head follows the chest)
const CHAIN_BETA_DN = [0.4, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.6, 0.6, 0]; // engines above a segment: its share taken from the segment above

// impulses: each channel's sum of overlapping impulses saturates softly at these sizes, so a burst of clicks stays bounded
const IMP_CAP = new Float32Array(NCH).fill(1);
for (let i = 0; i < NTR; i++) for (let k = 0; k < 3; k++) IMP_CAP[T3(i, k)] = i === 0 ? 14 : i >= 7 ? 22 : 12;
IMP_CAP[PX] = 0.035; IMP_CAP[PY] = 0.04; IMP_CAP[PZ] = 0.03; IMP_CAP[WS] = 0.45;
for (let s = 0; s < 2; s++) {
  IMP_CAP[ac(s, A.CLF)] = IMP_CAP[ac(s, A.CLA)] = 14; IMP_CAP[ac(s, A.UEL)] = IMP_CAP[ac(s, A.UAZ)] = 55; IMP_CAP[ac(s, A.UTW)] = 45;
  IMP_CAP[ac(s, A.EF)] = 45; IMP_CAP[ac(s, A.FTW)] = 45; IMP_CAP[ac(s, A.WF)] = 36; IMP_CAP[ac(s, A.WA)] = 22;
  for (let f = 0; f < 10; f++) IMP_CAP[ac(s, A.CURL + f)] = 0.6;
  IMP_CAP[lc(s, L.PEEL)] = 1.0; IMP_CAP[lc(s, L.LIFT)] = 0.035; IMP_CAP[lc(s, L.LFWD)] = 0.025; IMP_CAP[lc(s, L.KNEE)] = 20; IMP_CAP[lc(s, L.INV)] = 10; IMP_CAP[lc(s, L.TOE)] = 25;
}
const IMP_SLOTS = 10;
const IMP_TG = [1.2, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 1.8, 1.8, 1.5]; // the trunk segments need more push than a limb to show
// engines: the channels that are re-timed (the posture and texture of the trunk, arms, hands and knees; the stance, the pelvis
// offsets and the weight stay immediate, so the feet and the balance never wait) and the body-graph node each belongs to
const RT_CH = [], RT_NODE = [];
for (let i = 0; i < NTR; i++) for (let k = 0; k < 3; k++) { RT_CH.push(T3(i, k)); RT_NODE.push(i); }
for (let s = 0; s < 2; s++) {
  const x = s ? '_R' : '_L', add = (c, n) => { RT_CH.push(c); RT_NODE.push(NI[n + x]); };
  for (const k of [A.CLF, A.CLA]) add(ac(s, k), 'clav');
  for (const k of [A.UEL, A.UAZ, A.UTW, A.HANG, A.DROOP]) add(ac(s, k), 'upper');
  for (const k of [A.EF, A.FTW]) add(ac(s, k), 'fore');
  for (const k of [A.WF, A.WA]) add(ac(s, k), 'hand');
  for (let f = 0; f < 10; f++) add(ac(s, A.CURL + f), 'fing');
  add(lc(s, L.KNEE), 'thigh'); add(lc(s, L.INV), 'foot'); add(lc(s, L.TOE), 'foot');
}
const NRT = RT_CH.length, RT_SPD = 1.3, RT_CAP = 150, RT_H = 1 / 60; // up to 2.5 s of history at 60 Hz
const DIAL_W = 8; // dials ease through two critically damped stages (90% in about 0.8 s)
// size: how much of each channel's generator motion the size dial scales (the stance width, the foot angle and the gaze
// weight stay; the feet leave the floor only a little higher)
const SZ_K = new Float32Array(NCH).fill(1);
SZ_K[STW] = 0; SZ_K[FYAW] = 0; SZ_K[GW] = 0; SZ_K[WS] = 0.5; SZ_K[PX] = 0.5; SZ_K[PZ] = 0.5; SZ_K[REL] = 0.5;
for (let s = 0; s < 2; s++) { SZ_K[lc(s, L.LIFT)] = 0.5; SZ_K[lc(s, L.LFWD)] = 0.5; SZ_K[lc(s, L.FOFF)] = 0; } // the stance itself (where the feet stand) keeps its size
const SH_FIX = new Uint8Array(NCH); // posture channels the size dial leaves alone: where the feet stand and the gaze weight
SH_FIX[STW] = SH_FIX[FYAW] = SH_FIX[GW] = 1; for (let s = 0; s < 2; s++) SH_FIX[lc(s, L.FOFF)] = 1;
function easeDial(S, tgt, dt) {
  if (S.x2 === tgt && S.x1 === tgt && S.v1 === 0 && S.v2 === 0) return tgt;
  const x = cd2(S, tgt, DIAL_W, dt);
  if (Math.abs(x - tgt) < 1e-5 && Math.abs(S.x1 - tgt) < 1e-5 && Math.abs(S.v1) < 1e-4 && Math.abs(S.v2) < 1e-4) { S.x1 = S.x2 = tgt; S.v1 = S.v2 = 0; return tgt; }
  return x;
}

export function createEngine(THREE, { vocab } = {}) {
  const rig = createRig(THREE);
  const REST_PEL = rig.REST_LOCAL[BONE_INDEX.pelvis];
  const VOC = new Map((vocab || []).map(v => [v.id, v]));
  const layers = new Map(); // id -> { id, target, value, from, t, dur, addedAt }
  const performers = new Map();
  const listeners = { layers: [] };
  let nextId = 1, clock = 0;
  const dials = { size: 1, tempo: 1, level: 0 };
  const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
  const prefs = {}, armPrefs = {};
  const gait = createGait({ performers }); // wave 5: travel through the room
  for (const id of QUALITY_ORDER) { prefs[id] = Q[id].shapes || {}; armPrefs[id] = Q[id].armPrefs || {}; }

  function attackOf(id) { const a = Q[id] && Q[id].attack; return typeof a === 'number' ? a : 1.8; }
  function releaseOf(id) { const r = Q[id] && Q[id].release; return typeof r === 'number' ? r : 2.2; }

  // ------------------------------------------------------------------ performers
  function addPerformer(figure, { seed = 1, role = 'soloist', variation = 0.5 } = {}) {
    // rng reads through rngSrc so setSeed can swap the stream for every holder of rng at once
    const rngSrc = { g: makeRng(seed * 7919 + 13) }, rng = () => rngSrc.g();
    // a second stream for the wave 4 words and impulses: their choices never shift the choices of the older words
    const rngWSrc = { g: makeRng(seed * 104729 + 71) }, rngW = () => rngWSrc.g();
    const P = {
      id: nextId++, figure, seed, role, variation: clamp(variation, 0, 1), rng, rngSrc, rngW, rngWSrc, ns: (seed * 7919) % 100000,
      T: new Float32Array(NCH), X: Float32Array.from(BASE), V: new Float32Array(NCH), ACC: new Float32Array(NCH),
      C: Float32Array.from(BASE), Cprev: Float32Array.from(BASE), omega: new Float32Array(NCH), zeta: new Float32Array(NCH),
      ts: rng() * 100, tf: rng() * 100, dt: 0, dts: 0, dtf: 0, breathPh: rng() * TAU, breath: 0,
      lay: new Map(), lv: {},
      q: {}, mods: {}, floatBoost: 0,
      wsh: (() => { const w0 = rng() < 0.5 ? 0.4 : -0.4; return { timer: rng() * 1.5, target: w0, x1: w0, v1: 0, x2: w0, v2: 0 }; })(),
      footEv: { t: -1, wait: 1.5 + rng() * 3, side: 0, dur: 0.6, h: 0.04 },
      feet: [0, 1].map(s => ({ bx: SG[s] * BASE[STW], bz: rig.S[s].ballRest.z, yaw: SG[s] * BASE[FYAW], px: 0, step: { on: false, t: 0, wait: 0, dur: 0.5, x0: 0, z0: 0, y0: 0, x1: 0, z1: 0, y1: 0, h: 0.06 } })),
      st: { feet: [0, 1].map(() => ({ bx: 0, bz: 0, yaw: 0, peel: 0, inv: 0, lift: 0, liftFwd: 0, point: 0, knee: 0, toe: 0 })) },
      peelOn: [false, false], stepping: false, stepCool: 0, lean: [0, 0], travel: { x: 0, z: 0, f: 0, tx: 0, tz: 0, tf: 0, timer: 4 + rng() * 6 },
      gaze: { mode: 0, timer: 0.5, x: 0, y: 1.6, z: 4, hand: 0, ya: { x1: 0, v1: 0, x2: 0, v2: 0 }, pi: { x1: 0, v1: 0, x2: 0, v2: 0 }, init: false },
      chain: { b: new Float32Array(30), f1: new Float32Array(30), f2: new Float32Array(30), init: false },
      com: [0, 0, 0], comOff: [0, 0], balCorr: [0, 0], balX: { x1: 0, v1: 0, x2: 0, v2: 0 }, balZ: { x1: 0, v1: 0, x2: 0, v2: 0 }, unWs: 0, stepWs: 0, stepSideHold: 0, unSideHold: 0, unSide: 0, unW: 0, gate: [1, 1], fn: [0, 0], hn: [0, 0], peelGate: 1, peelGateS: 1, reqPeel: [0, 0], fx: [new Float64Array(8), new Float64Array(8)], fz: [new Float64Array(8), new Float64Array(8)],
      shapeAmt: 0.3, shapeBoost: { patFront: 0, halfFold: 0, toesArmUp: 0, armsOut: 0, vUp: 0 },
      userThr: [{ on: false, w: 0, str: 0, x: 0, y: 1.4, z: 0.5, tx: 0, ty: 1.4, tz: 0.5, init: false }, { on: false, w: 0, str: 0, x: 0, y: 1.4, z: 0.5, tx: 0, ty: 1.4, tz: 0.5, init: false }],
      act: { regions: {}, energy: 0, tempo: 0.25, dominant: null }, regionSpeed: {},
      glow: Array.from({ length: 8 }, () => ({ bone: 'pelvis', offset: [0, 0, 0], radius: 0.05, intensity: 0 })), glowOut: [],
      flesh: { gain: 0.12, stiffness: 140, damping: 9 },
      // dials (eased per performer), movement dt, size scaling scratch, per-channel spring changes (weight)
      dS: { x1: dials.size, v1: 0, x2: dials.size, v2: 0 }, dT: { x1: dials.tempo, v1: 0, x2: dials.tempo, v2: 0 }, dL: { x1: dials.level, v1: 0, x2: dials.level, v2: 0 },
      dsz: dials.size, dtp: dials.tempo, dlv: dials.level, dtm: 0, indSize: 0, T0: new Float32Array(NCH), A0: new Float32Array(NCH),
      chOm: new Float32Array(NCH).fill(1), chZe: new Float32Array(NCH), chModOn: false, engW: 0, engNode: 0, engPrev: 0, engB: 1, engK: 0, rt: null,
      imp: { slots: Array.from({ length: IMP_SLOTS }, () => ({ on: false, t: 0, end: 0, node: 0, amp: 0, amp1: 0, ampT: 0, dur: 0.7, speed: 1.35, a: 0, b: 0, c: 0, aT: 0, foot: -1, lift: 0, g: new Float32Array(NN) })),
        X: new Float32Array(NCH), Y1: new Float32Array(NCH), Y2: new Float32Array(NCH), V1: new Float32Array(NCH), V2: new Float32Array(NCH), active: 0, tail: false, trunk: false, look: { on: false, t: 0, dur: 1.3, bi: 0, w: 0 } },
    };
    // individuality
    const vr = 0.4 + P.variation;
    P.tempo = 1 + (rng() * 2 - 1) * 0.2 * Math.min(1, vr);
    P.grooveHz = 1.6 + rng() * 0.5;
    P.shakeHz = 0.85 + rng() * 0.3;
    const r = rng(); P.prefLimb = r < 0.38 ? 0 : r < 0.76 ? 1 : r < 0.88 ? 2 : 3;
    P.bias = ['upright', 'low', 'high', 'open'][Math.floor(rng() * 4)];
    P.shakeVariant = ['patFront', 'halfFold', 'toesArmUp', 'armsOut'][Math.floor(rng() * 4)];
    P.onset = role === 'soloist' ? [0.15, 0.9] : [0.5 * vr, 2.4 * vr];
    P.asym = rng() * 2 - 1;
    P.shape = createShapeState(rng);
    P.arms = [createArmState(rng, 0), createArmState(rng, 1)]; P.deep = 0; P.zombieT = 0;
    for (const id of QUALITY_ORDER) if (Q[id].init) Q[id].init(P);
    // a class member: same cues, own body (a slightly different size of movement), eyes on the soloist now and then
    if (role === 'ensemble') P.indSize = 0.86 + 0.26 * rngW();
    rig.setupPerformer(P, figure);
    P.glowPush = makeGlowPush(P);
    for (const l of layers.values()) P.lay.set(l.id, { id: l.id, tgt: l.target, val: l.value, from: l.value, t: 0, dur: 1 });
    performers.set(P.id, P); gait.dirty();
    // settle into the stance immediately (so the first frame is already a living body)
    poseOne(P, 1 / 60);
    return P.id;
  }
  function removePerformer(id) { performers.delete(id); gait.dirty(); }
  // A new take: future random choices (postures, steps, timings, limb and shape preferences) come from a new seed.
  // Noise offsets, oscillator rates and the current pose stay, so nothing jumps; the change shows as new choices.
  function setSeed(id, seed) {
    const P = performers.get(id); if (!P) return;
    P.seed = seed; P.rngSrc.g = makeRng(seed * 7919 + 13); P.rngWSrc.g = makeRng(seed * 104729 + 71);
    const r = P.rng(); P.prefLimb = r < 0.38 ? 0 : r < 0.76 ? 1 : r < 0.88 ? 2 : 3;
    P.bias = ['upright', 'low', 'high', 'open'][Math.floor(P.rng() * 4)];
    P.shakeVariant = ['patFront', 'halfFold', 'toesArmUp', 'armsOut'][Math.floor(P.rng() * 4)];
    gait.reseed(P, seed); // position and heading stay; only the wander choices change
  }

  // ------------------------------------------------------------------ layers
  function emit(ev) { const arr = listeners[ev]; if (!arr) return; const data = getLayers(); for (const cb of arr) { try { cb(data); } catch (e) { console.error(e); } } }
  function setLayer(id, target) {
    if (!VOC.has(id)) return;
    target = clamp(+target || 0, 0, 1);
    let l = layers.get(id);
    if (!l) {
      if (target <= 0) return;
      l = { id, target: 0, value: 0, from: 0, t: 0, dur: 1, addedAt: clock };
      layers.set(id, l);
    } else if (l.target <= 0 && target > 0) l.addedAt = clock;
    const rising = target > l.target;
    const wasOff = l.target <= 0;
    l.from = l.value; l.t = 0; l.dur = target > l.value ? attackOf(id) : releaseOf(id); l.target = target;
    for (const P of performers.values()) {
      let pl = P.lay.get(id);
      if (!pl) { pl = { id, tgt: 0, val: 0, from: 0, t: 0, dur: 1 }; P.lay.set(id, pl); }
      const delay = rising ? P.onset[0] + P.rng() * (P.onset[1] - P.onset[0]) : P.rng() * 0.4;
      pl.from = pl.val; pl.t = -delay; pl.dur = l.dur * (0.85 + 0.3 * P.rng()); pl.tgt = target;
      if (rising && wasOff) {
        if (Q[id] && Q[id].onSet) Q[id].onSet(P);
        if (id === 'countdown' && P.q.countdown) P.q.countdown.t = -delay * 0.3;
        // a newly added cue is absorbed: re-pick the carrier shape shortly after it lands
        if (Q[id] && (Q[id].shapeGain || 0) >= 0.3) P.shape.pendingIn = delay + 0.4 + P.rng() * 0.8;
      }
      if (!rising && target <= 0 && Q[id] && Q[id].onRelease) Q[id].onRelease(P);
    }
    emit('layers');
  }
  function toggleLayer(id, defaultIntensity = 0.7) {
    if (!VOC.has(id)) return;
    const l = layers.get(id);
    setLayer(id, l && l.target > 0 ? 0 : defaultIntensity);
  }
  function releaseAll() { for (const id of [...layers.keys()]) if (layers.get(id).target > 0) setLayer(id, 0); }
  function getLayers() {
    const out = [];
    for (const l of layers.values()) out.push({ id: l.id, target: l.target, value: l.value, addedAt: l.addedAt });
    out.sort((a, b) => a.addedAt - b.addedAt);
    return out;
  }
  function accent(id) {
    if (!VOC.has(id) || !Q[id] || !Q[id].accent) return;
    for (const P of performers.values()) Q[id].accent(P, 0.85);
  }
  // ------------------------------------------------------------------ dials and impulses
  function setDials({ size, tempo, level } = {}) {
    if (typeof size === 'number' && isFinite(size)) dials.size = clamp(size, 0.5, 1.6);
    if (typeof tempo === 'number' && isFinite(tempo)) dials.tempo = clamp(tempo, 0.6, 1.6);
    if (typeof level === 'number' && isFinite(level)) dials.level = clamp(level, -1, 1);
  }
  function getDials() { return { size: dials.size, tempo: dials.tempo, level: dials.level }; }
  function impulse(performerId, boneName, strength = 1) {
    const P = performers.get(performerId); if (!P) return false;
    let k = +strength; if (!isFinite(k)) k = 1; k = clamp(k, 0, 1.5);
    if (k <= 0) return true;
    const node = nodeOfBone(String(boneName == null ? '' : boneName)), I = P.imp, r = P.rngW;
    // clicks on the same place while its impulse is still leaving add to it (bounded, eased in)
    for (const S of I.slots) if (S.on && S.node === node && S.t < 0.3) { S.ampT = Math.min(1.35, S.ampT + 0.45 * k); return true; }
    let S = null, busy = 0;
    for (const x of I.slots) if (!x.on) { if (!S) S = x; } else busy++;
    if (!S) { // all busy: the click joins the active impulse that started nearest to it
      let best = null, bd = 1e9;
      for (const x of I.slots) { const d = DIST[x.node * NN + node] + 0.5 * x.t; if (d < bd) { bd = d; best = x; } }
      best.ampT = Math.min(1.35, best.ampT + 0.3 * k); return true;
    }
    k /= 1 + 0.2 * busy; // many at once: each one smaller
    const kind = KIND[node], sd = SIDE[node], sgn = () => (r() < 0.5 ? -1 : 1);
    let a, b, c;
    if (kind >= 2 && kind <= 5) { b = (r() < 0.8 ? 1 : -0.6) * (0.8 + 0.4 * r()); a = (r() * 2 - 1) * 0.6; c = (r() * 2 - 1) * 0.7; }
    else if (kind === 1) { b = 0.8 + 0.3 * r(); a = (r() * 2 - 1) * 0.6; c = (r() * 2 - 1) * 0.4; }
    else if (kind === 8) { b = 0.8 + 0.3 * r(); a = sgn() * (0.35 + 0.25 * r()); c = sgn() * (0.25 + 0.25 * r()); } // the ankle rolls first
    else if (kind >= 6) { b = 0.8 + 0.3 * r(); a = (r() * 2 - 1) * 0.4; c = (r() * 2 - 1) * 0.5; }
    else if (node >= 7) { c = sgn() * (0.7 + 0.3 * r()); b = (r() * 2 - 1) * 0.6; a = (r() * 2 - 1) * 0.5; }
    else { a = sgn() * (0.6 + 0.4 * r()); b = (r() * 2 - 1) * 0.7; c = (r() * 2 - 1) * 0.7; }
    S.a = a; S.b = b; S.c = c;
    // through the trunk the push becomes a side bend that opens the side it came from, a little lift and a turn
    if (kind === 0) { S.aT = a; S.bT = b; } else { S.aT = -SG[sd] * (0.55 + 0.3 * Math.abs(b)) + 0.3 * a; S.bT = 0.35 * b; }
    S.on = true; S.t = 0; S.node = node; S.amp = S.amp1 = S.ampT = k; S.dur = 0.62 + 0.12 * r(); S.speed = 1.25; S.foot = kind >= 7 ? sd : -1;
    let far = 0;
    for (let j = 0; j < NN; j++) {
      const d = DIST[node * NN + j];
      S.g[j] = d === 0 ? 1.45 : (0.5 + 0.6 * Math.exp(-d / 0.35)) * (DISTAL[j] ? 1.3 : 1);
      if (d * S.speed > far) far = d * S.speed;
    }
    S.end = far + S.dur * 1.65 + 0.05; S.crest = node; S.crestK = 0;
    I.active = 1;
    if (kind !== 0) { // the eyes go to where it started (a look already under way keeps its weight and only changes target)
      const Lk = I.look; Lk.t = Lk.on ? Math.min(Lk.t, 0.25) : 0; Lk.on = true; Lk.dur = 1.4; Lk.bi = BONE_INDEX[NODE_BONE[node]] ?? BONE_INDEX.head;
    }
    return true;
  }
  function setThread(performerId, { target = null, hand = 'R', strength = 0.7 } = {}) {
    const P = performers.get(performerId); if (!P) return;
    const sides = hand === 'both' ? [0, 1] : hand === 'L' ? [0] : [1];
    for (let s = 0; s < 2; s++) {
      const U = P.userThr[s];
      const on = !!target && sides.includes(s);
      if (on) {
        P.figure.object3d && P.figure.object3d.updateWorldMatrix && P.figure.object3d.updateWorldMatrix(true, false);
        _v.copy(target); if (P.figure.object3d) P.figure.object3d.worldToLocal(_v);
        U.tx = _v.x; U.ty = _v.y; U.tz = _v.z; U.lx = _v.x; U.ly = _v.y; U.lz = _v.z;
        if (P.gt) gait.localToBody(P, _v), U.tx = _v.x, U.tz = _v.z; // a traveled body: the point in its own frame
        if (!U.on && U.w < 0.02) { // start the smoothed point at the hand so the pull begins where the hand is
          const h = P.wp[BONE_INDEX['hand' + (s ? '_R' : '_L')]]; U.x = h.x; U.y = h.y; U.z = h.z;
        }
        U.on = true; U.str = clamp(strength, 0, 1);
      } else U.on = false;
    }
  }

  // ------------------------------------------------------------------ per-frame helpers
  function updateEnvelope(l, dt) {
    l.t += dt;
    if (l.t < 0) return;
    const p = Math.min(1, l.t / Math.max(0.05, l.dur));
    l.value = l.from + (l.target - l.from) * smoother(p);
  }

  function computeMods(P) {
    const M = P.mods;
    P.engW = 0; // engines publishes it again below while it plays
    M.gesture = 0.36; M.gestureHands = 0.42; M.gestureFeet = 0.3; M.drift = 0.55; M.trail = 0.35; M.weightShift = 1;
    M.peelAllowed = 1; M.liftAllowed = 1; M.stepAllowed = 1; M.gazeHands = 0; M.gazeAway = 0; M.loose = 0;
    M.fleshGain = 0.3; M.fleshStiff = 1; M.fleshDamp = 1; M.zetaAdd = 0; M.stiff = 1; M.slowScale = 1; M.fastScale = 1;
    M.accentDecay = 1; M.holdMul = 1; M.genGain = 1; M.travel = 0.15; M.holdDrift = 1; M.chain = 1; M.pelvisCouple = 0; M.chainTau = 1; M.rib = 1; M.armLong = 0;
    for (const id of QUALITY_ORDER) {
      const q = Q[id]; if (!q.mod) continue;
      let v = P.lv[id] || 0;
      if (id === 'float') v = Math.max(v, 0.15 + P.floatBoost);
      if (v > 0.001) q.mod(P, v);
    }
    M.loose = clamp(M.loose, 0, 1);
    M.fleshGain = clamp(M.fleshGain, 0, 2);
    // level dial: low keeps the feet planted (no lifts, fewer heel peels, no steps); size scales the idle drift too
    const lv = P.dlv;
    if (lv < 0) { const lo = -lv; M.liftAllowed *= 1 - 0.85 * lo; M.peelAllowed *= 1 - 0.7 * lo; M.stepAllowed *= 1 - 0.9 * lo; M.travel *= 1 - 0.7 * lo; }
    else if (lv > 0) M.travel *= 1 - 0.5 * lv; // high: the weight stays more over the feet
    const sz = P.dsz * (P.indSize || 1);
    if (sz !== 1) { M.drift *= sz; M.gesture *= sz; M.gestureHands *= sz; }
  }

  // Level dial, after the words: low sinks into deep knees with the pelvis back and the back folding forward over the
  // thighs, the arms reaching toward the floor, the feet planted; high lengthens the legs and the spine, the arms reach up
  // and now and then the heels rise onto the balls of the feet.
  function levelPass(P) {
    const lv = P.dlv, T = P.T, R = P.lvRel;
    if (lv < 0) {
      const lo = -lv;
      T[PY] -= 0.13 * lo; T[PZ] -= 0.06 * lo;
      T[T3(0, 0)] += 14 * lo; spreadSpine(T, 0, 30 * lo, 0, 0);      // the pelvis tips and the back folds over the thighs
      T[T3(7, 0)] -= 9 * lo; T[T3(8, 0)] -= 6 * lo;                    // the neck stays long, the eyes ahead and down
      for (let s = 0; s < 2; s++) {
        const ue = ac(s, A.UEL), e = T[ue];
        T[ue] -= 0.8 * lo * Math.max(0, e - 30);                       // raised arms come down: the hands go toward the floor
        T[ue] += 10 * lo; T[ac(s, A.UAZ)] += (40 - T[ac(s, A.UAZ)]) * 0.35 * lo;
        T[ac(s, A.EF)] -= 0.4 * lo * Math.max(0, T[ac(s, A.EF)] - 12);
        T[ac(s, A.HANG)] *= 1 - 0.6 * lo;
      }
    }
    if (lv > 0) {
      const hi = lv;
      T[PY] += 0.002 * hi; T[T3(7, 0)] -= 2 * hi; T[T3(9, 0)] -= 1.5 * hi; // long legs, a long neck (the back stays upright: arching moves the weight behind the heels)
      for (let s = 0; s < 2; s++) {
        const ue = ac(s, A.UEL);
        T[ue] += 34 * hi * (1 - smoothstep(95, 150, T[ue]));       // the arms reach up
        T[ac(s, A.CLA)] += 4 * hi; T[ac(s, A.EF)] -= 0.25 * hi * Math.max(0, T[ac(s, A.EF)] - 15);
      }
    }
    // now and then the heels rise (high only); an episode in progress finishes smoothly when the dial moves away
    if (lv > 0 || (R && R.on)) {
      const r = P.rngW, Rr = R || (P.lvRel = { on: false, t: 0, wait: 1.5 + 2 * r(), dur: 2, amp: 0.5 });
      const hi = Math.max(0, lv);
      if (!Rr.on) { Rr.wait -= P.dtm * hi; if (Rr.wait <= 0 && !P.stepping && hi > 0.3) { Rr.on = true; Rr.t = 0; Rr.dur = 1.6 + 1.6 * r(); Rr.amp = 0.4 + 0.35 * r(); } }
      if (Rr.on) {
        Rr.t += P.dtm; const x = Rr.t / Rr.dur;
        if (x >= 1) { Rr.on = false; Rr.wait = 2.5 + 4 * r(); }
        else { const sn = Math.sin(Math.PI * x); T[REL] += Rr.amp * sn * sn * Math.max(0.3, hi) * P.mods.peelAllowed; }
      }
    }
  }

  // Engines: everything that plays is re-timed so it starts at the engine. The targets after the words are recorded
  // (60 Hz) and each joint reads them back as they were a moment ago, later the farther the joint is from the engine
  // (two engines blend while the engine moves, so no joint ever plays backward).
  function retime(P) {
    const w = P.engW, T = P.T;
    let R = P.rt;
    if (!R) R = P.rt = { buf: new Float32Array(RT_CAP * NRT), head: 0, count: 0, clock: 0, tNext: -1e9, i0: new Int32Array(2 * NN), fr: new Float32Array(2 * NN) };
    if (!(w > 1e-4)) { R.count = 0; R.tNext = -1e9; return; }
    R.clock += P.dtm;
    if (R.tNext < -1e8) R.tNext = R.clock;
    for (let g = 0; g < 8 && R.tNext <= R.clock; g++) {
      const o = R.head * NRT, B = R.buf;
      for (let i = 0; i < NRT; i++) B[o + i] = T[RT_CH[i]];
      R.head = (R.head + 1) % RT_CAP; R.count = Math.min(RT_CAP, R.count + 1); R.tNext += RT_H;
    }
    if (R.tNext < R.clock - RT_H) R.tNext = R.clock;
    const n0 = P.engNode, n1_ = P.engPrev, bs = P.engB, cnt = R.count;
    for (let q = 0; q < 2; q++) {
      const src = q ? n1_ : n0;
      for (let j = 0; j < NN; j++) {
        const x = Math.min(cnt - 1, DIST[src * NN + j] * RT_SPD / RT_H), i0 = Math.floor(x);
        R.i0[q * NN + j] = ((R.head - 1 - i0) % RT_CAP + RT_CAP) % RT_CAP; R.fr[q * NN + j] = x - i0;
      }
    }
    const B = R.buf;
    for (let i = 0; i < NRT; i++) {
      const j = RT_NODE[i];
      let v = 0;
      for (let q = 0; q < 2; q++) {
        const wq = q ? 1 - bs : bs; if (wq < 1e-4) continue;
        const p0 = R.i0[q * NN + j], f = R.fr[q * NN + j], p1 = (p0 - 1 + RT_CAP) % RT_CAP;
        const a = B[p0 * NRT + i], b = f > 0 && cnt > 1 ? B[p1 * NRT + i] : a;
        v += wq * (a + (b - a) * f);
      }
      const c = RT_CH[i];
      T[c] += (v - T[c]) * w;
    }
  }

  function impulsesTrunk(P) {
    const I = P.imp; if (!I.trunk) return;
    const T = P.T, Y2 = I.Y2;
    for (let c = TR; c < TR + 30; c++) T[c] += Y2[c];
  }

  // Impulses: a movement starts at one bone and travels through the body graph (toward the center, then out through the
  // other limbs), each joint later than the last and with a follow-through swing; the head looks at where it began.
  function impulses(P) {
    const I = P.imp;
    if (!I.active && !I.tail && !I.look.on) { I.trunk = false; return; }
    const X = I.X, T = P.T, dtm = P.dtm, peel = P.mods.peelAllowed;
    let any = 0;
    if (I.active || I.tail) {
      X.fill(0);
      for (const S of I.slots) {
        if (!S.on) continue;
        S.t += dtm;
        if (S.t >= S.end) { S.on = false; continue; }
        any++;
        const ka = Math.min(1, dtm * 9); S.amp1 += (S.ampT - S.amp1) * ka; S.amp += (S.amp1 - S.amp) * ka; // added clicks raise it smoothly (two stages)
        let best = 0, crest = S.node;
        for (let j = 0; j < NN; j++) {
          const g = S.g[j]; if (g <= 0) continue;
          const tl = S.t - DIST[S.node * NN + j] * S.speed;
          if (tl <= 0 || tl >= S.dur * 1.65) continue;
          const p = pulse(tl, S.dur, 0.32) * g * S.amp;
          if (KIND[j] === 0) nodeApply(X, j, S.aT * p, S.bT * p, S.c * p, IMP_TG[j], peel);
          else nodeApply(X, j, S.a * p, S.b * p, S.c * p, 1, peel);
          const m = Math.abs(p); if (m > best) { best = m; crest = j; }
        }
        // a foot that starts it leaves the floor a little, only when the weight is already on the other foot
        if (S.foot >= 0) {
          const tl = S.t, p = pulse(tl, S.dur * 1.4, 0.2) * S.amp;
          if (p > 0 && P.gate[S.foot] > 0.9) X[lc(S.foot, L.LIFT)] += 0.035 * p * P.mods.liftAllowed;
          X[WS] += SG[1 - S.foot] * 0.5 * Math.max(0, pulse(tl + 0.15, S.dur * 1.6, 0)) * S.amp;
        }
        S.crest = crest; S.crestK = best;
      }
      // a heel only peels and a foot only lifts while the other foot is flat and no step is under way
      for (let s = 0; s < 2; s++) {
        const o = P.st.feet[1 - s], k = P.stepping ? 0 : clamp(1 - o.peel / 6, 0, 1) * clamp(1 - o.lift / 0.006, 0, 1);
        X[lc(s, L.PEEL)] *= k; X[lc(s, L.LIFT)] *= k;
      }
      // the sum saturates softly per channel, then passes two critically damped stages (about 0.06 s): overlapping and merged
      // clicks never jerk. The trunk part goes in after the spine follower chain (impulsesTrunk): the impulse already travels
      // along the spine on its own timing, and the chain would hand most of it to the segment above.
      const sz = P.dsz * (P.indSize || 1), Y1 = I.Y1, Y2 = I.Y2, V1 = I.V1, V2 = I.V2, w = 32, e = Math.exp(-w * P.dt), h = P.dt;
      let rest = 0;
      for (let c = 0; c < NCH; c++) {
        const x = X[c] === 0 ? 0 : IMP_CAP[c] * Math.tanh(X[c] * sz / IMP_CAP[c]);
        if (x === 0 && Y2[c] === 0 && Y1[c] === 0 && V1[c] === 0 && V2[c] === 0) continue;
        let d = Y1[c] - x, q = (V1[c] + w * d) * h; Y1[c] = x + (d + q) * e; V1[c] = (V1[c] - w * q) * e;
        d = Y2[c] - Y1[c]; q = (V2[c] + w * d) * h; Y2[c] = Y1[c] + (d + q) * e; V2[c] = (V2[c] - w * q) * e;
        if (x === 0 && Math.abs(Y2[c]) < 1e-5 && Math.abs(Y1[c]) < 1e-5) { Y1[c] = Y2[c] = V1[c] = V2[c] = 0; continue; }
        rest++;
        if (c >= TR + 30 || c < TR) T[c] += Y2[c];
      }
      I.active = any; I.tail = rest > 0; I.trunk = rest > 0;
    } else I.trunk = false;
    const Lk = I.look;
    if (Lk.on) { Lk.t += dtm; if (Lk.t >= Lk.dur) Lk.on = false; Lk.w = Lk.on ? smoothstep(0, 0.25, Lk.t) * (1 - smoothstep(Lk.dur - 0.6, Lk.dur, Lk.t)) : 0; }
  }

  function threads(P) {
    // user threads (smoothed, soft lag) merged with the forces quality
    for (let s = 0; s < 2; s++) {
      const U = P.userThr[s];
      if (U.on && P.gt && P.gt.moved) { _v.set(U.lx, U.ly, U.lz); gait.localToBody(P, _v); U.tx = _v.x; U.ty = _v.y; U.tz = _v.z; }
      const target = U.on ? U.str : 0;
      const rate = U.on ? 2.2 : 1.6;
      U.w += (target - U.w) * Math.min(1, P.dt * rate * (U.on ? 1 : 1.4));
      if (!U.on && U.w < 0.002) U.w = 0;
      const k = Math.min(1, P.dt * 5);
      U.x += (U.tx - U.x) * k; U.y += (U.ty - U.y) * k; U.z += (U.tz - U.z) * k;
      const th = P.thr[s];
      if (U.w > th.w) { th.w = U.w; th.x = U.x; th.y = U.y; th.z = U.z; }
    }
    // pre-spring: aim the arm channels at the point, set the elbow from distance, lean the body a little
    const T = P.T;
    for (let s = 0; s < 2; s++) {
      const th = P.thr[s]; if (th.w <= 0.001) continue;
      const C = rig.S[s];
      const sh = P.wp[C.up], clq = P.wq[C.clav];
      _v.set(th.x - sh.x, th.y - sh.y, th.z - sh.z);
      // reach limit: keep the point inside the arm's reach
      const reach = C.upLen + C.foreLen + C.handLen * 0.5;
      let dist = _v.length();
      const over = Math.max(0, dist - reach * 0.92);
      const dl = _v2.copy(_v).normalize().applyQuaternion(_q.copy(clq).invert());
      const elev = Math.acos(clamp(-dl.y, -1, 1)) * R2D;
      let az = Math.atan2(dl.z, SG[s] * dl.x) * R2D;
      if (az < -75) az = az < -130 ? 150 : -75;
      const w = th.w;
      const se = Math.min(1, Math.sin(elev * D2R) * 2);
      T[ac(s, A.UEL)] += (elev - T[ac(s, A.UEL)]) * w;
      T[ac(s, A.UAZ)] += (az - T[ac(s, A.UAZ)]) * w * se;
      const L1 = C.upLen, L2 = C.foreLen + C.handLen * 0.5, D = clamp(dist, 0.2, L1 + L2 - 0.01);
      const ef = 180 - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)) * R2D;
      T[ac(s, A.EF)] += (Math.max(8, ef) - T[ac(s, A.EF)]) * w;
      T[ac(s, A.HANG)] *= 1 - w;
      // the body follows a little, more when the point is beyond reach
      const lean = w * (0.25 + clamp(over / 0.3, 0, 1));
      const lx = _v.x / (dist || 1), ly = _v.y / (dist || 1), lz = _v.z / (dist || 1);
      for (let i = 1; i <= 6; i++) { T[T3(i, 1)] += lean * 3.5 * lx * (1 - Math.abs(ly) * 0.3); T[T3(i, 0)] += lean * 3 * lz - lean * 1.5 * Math.max(0, ly); T[T3(i, 2)] += lean * 2.5 * lz * SG[s] * 0; }
      T[T3(0, 2)] += lean * 6 * lz * -SG[s] * 0.5;
      T[PX] += lean * 0.03 * lx; T[PZ] += lean * 0.03 * lz;
      T[ac(s, A.CLA)] += lean * 8 * Math.max(0, ly); T[ac(s, A.CLF)] += lean * 8 * Math.max(0, lz);
    }
  }

  // whole-body coordination: contrapposto from the weight side, the trunk answering the arms
  function coordinate(P) {
    const T = P.T;
    const ws = clamp(P.X[WS], -1, 1); // the sprung weight side: the hips answer the weight as it actually moves
    T[T3(0, 1)] -= ws * 5.5;          // the free hip drops
    T[T3(0, 2)] += ws * 4;            // and swings a little forward
    spreadSpine(T, 0, 0, ws * 8.5, -ws * 2.5);
    // the head follows the chest (no counter tilt here): isolation is something a quality asks for
    const eL = T[ac(0, A.UEL)], eR = T[ac(1, A.UEL)];
    const fL = Math.sin(clamp(T[ac(0, A.UAZ)], -90, 180) * D2R) * Math.sin(Math.min(eL, 90) * D2R);
    const fR = Math.sin(clamp(T[ac(1, A.UAZ)], -90, 180) * D2R) * Math.sin(Math.min(eR, 90) * D2R);
    const over = Math.max(0, eL - 60) + Math.max(0, eR - 60);
    spreadSpine(T, 0, -0.025 * over + 3 * Math.max(0, fL + fR - 0.8), clamp(-0.06 * (eL - eR), -8, 8), -16 * (fL - fR));
    T[T3(0, 2)] -= 5 * (fL - fR);
    // knees: soft by default (5..15 deg); incidental drops from stacked words saturate near 30 deg.
    // Deliberate depth (plie, crouch, fold shapes, melt) passes through.
    const shapeDrop = Math.min(0, P.shape.cur[PY] * P.shapeAmt);
    const extra = T[PY] - BASE[PY] - shapeDrop;
    if (extra < 0) T[PY] = BASE[PY] + shapeDrop - 0.024 * Math.tanh(-extra / 0.024);
    T[PY] += P.deep;
    // the ribcage answers arm motion as it happens (sway, twist and side bend with the arms); shoulders lead lifts
    const V = P.V;
    const dvE = clamp(V[ac(0, A.UEL)] - V[ac(1, A.UEL)], -160, 160), dvA = clamp(V[ac(0, A.UAZ)] - V[ac(1, A.UAZ)], -160, 160);
    const vSum = clamp(V[ac(0, A.UEL)] + V[ac(1, A.UEL)], -200, 200);
    for (let i = 3; i <= 6; i++) { T[T3(i, 1)] -= clamp(0.028 * dvE, -4, 4); T[T3(i, 2)] -= clamp(0.024 * dvA, -3.2, 3.2); T[T3(i, 0)] -= clamp(0.012 * vSum, -2.5, 2.5); }
    T[T3(8, 1)] -= clamp(0.02 * dvE, -3.5, 3.5); T[T3(9, 2)] += clamp(0.025 * dvA, -6, 6); // the head follows the ribcage, a beat later (softer neck springs)
    for (let s = 0; s < 2; s++) T[ac(s, A.CLA)] += clamp(0.04 * V[ac(s, A.UEL)], -4, 9);
    // never two parallel arms held forward (the mannequin "zombie" look): separate their heights
    {
      const aL = T[ac(0, A.UAZ)], aR = T[ac(1, A.UAZ)];
      const d = clamp(1 - Math.abs(eL - eR) / 35, 0, 1) * clamp(1 - Math.abs(aL - aR) / 45, 0, 1)
        * clamp((Math.min(aL, aR) - 25) / 25, 0, 1) * clamp((Math.min(eL, eR) - 40) / 20, 0, 1) * clamp((125 - Math.max(eL, eR)) / 20, 0, 1);
      if (d > 0) { const lo = P.asym > 0 ? 1 : 0; T[ac(lo, A.UEL)] -= 38 * d; T[ac(lo, A.EF)] += 15 * d; T[ac(1 - lo, A.UEL)] += 12 * d; T[ac(lo, A.UAZ)] -= 15 * d; }
    }
    // hanging arms: the elbow is nearly straight (5 to 15 deg) so the hand hangs beside the thigh; the pelvis exclusion
    // zone in the rig moves a hand sideways, never forward into the groin
    for (let s = 0; s < 2; s++) {
      const e = T[ac(s, A.UEL)]; if (e >= 45) continue;
      const k = 1 - Math.max(0, e) / 45;
      if (T[ac(s, A.UTW)] < -8) T[ac(s, A.UTW)] = -8 + (T[ac(s, A.UTW)] + 8) * (1 - k);
      const ef = T[ac(s, A.EF)];
      if (ef > 14) T[ac(s, A.EF)] = ef - (ef - 14) * 0.75 * k;
    }
    for (let s = 0; s < 2; s++) { const o = ac(s, A.UEL); if (T[o] > 140) T[o] = 140 + 25 * Math.tanh((T[o] - 140) / 25); }
    // overhead arms keep the hands off the head: cap the elbow bend as the arm rises past 110
    for (let s = 0; s < 2; s++) {
      const e = T[ac(s, A.UEL)], o = ac(s, A.EF);
      // elbow additions from many words saturate softly; raised arms bend less so the hands stay off the face
      if (T[o] > 55) T[o] = 55 + 32 * Math.tanh((T[o] - 55) / 32);
      // the cap is continuous in the elevation (it used to jump from no cap to 85 at 60 deg)
      const cap = e > 110 ? Math.max(14, 55 - (e - 110) * 0.8) : e > 60 ? 85 - (e - 60) * 0.6 : 85 + (60 - e) * 6;
      T[o] -= 0.75 * 6 * Math.log(1 + Math.exp(Math.min(30, (T[o] - cap) / 6))); // above the cap the bend gives a quarter as fast, eased in (no corner)
      // high arms: limit the upper-arm roll so a bent elbow never folds the hand behind the head. The limit fades in
      // between 82 and 98 deg: switched on at 90 it made the roll target jump (up to 7 deg in one frame), a visible flick
      const hk = smoothstep(82, 98, e);
      if (hk > 0) { const tw = ac(s, A.UTW), m = Math.max(12, 50 - Math.max(0, e - 90) * 0.7); T[tw] += (m * Math.tanh(T[tw] / m) - T[tw]) * hk; }
    }
    // a held shape is never frozen: shoulders, elbows, wrists and palms keep drifting inside it
    const ts = P.ts, s0 = P.ns + 300;
    for (let s = 0; s < 2; s++) {
      const e = T[ac(s, A.UEL)], up = clamp(e / 90, 0, 1.3), k = (0.45 + 0.55 * up) * P.mods.holdDrift, o = s0 + s * 17;
      T[ac(s, A.UEL)] += k * 24 * n2(ts * 0.19, o);
      T[ac(s, A.UAZ)] += k * 28 * n2(ts * 0.15, o + 1);
      T[ac(s, A.EF)] += k * (8 + 22 * n2(ts * 0.23, o + 2)) * (0.4 + 0.6 * up);
      T[ac(s, A.UTW)] += k * 16 * n2(ts * 0.12, o + 3);
      T[ac(s, A.FTW)] += k * 24 * n2(ts * 0.15, o + 4);
      T[ac(s, A.WF)] += k * 10 * n2(ts * 0.27, o + 5);
      T[ac(s, A.CLA)] += k * 3 * n2(ts * 0.19, o + 6) + 0.05 * Math.max(0, e - 20);
      T[ac(s, A.CLF)] += k * 3 * n2(ts * 0.17, o + 7);
    }
    // facing and travel: the stance center wanders a little and the body slowly changes facing (by stepping)
    const Tr = P.travel;
    Tr.timer -= P.dts;
    if (Tr.timer <= 0) {
      const r = P.rng;
      Tr.timer = 7 + r() * 9;
      const rad = 0.03 + 0.12 * P.mods.travel;
      const a = r() * TAU; Tr.tx = clamp(Tr.x + Math.cos(a) * rad, -0.16, 0.16); Tr.tz = clamp(Tr.z + Math.sin(a) * rad, -0.14, 0.14);
      Tr.tf = clamp(Tr.f + (r() * 2 - 1) * (12 + 25 * P.mods.travel), -28, 28);
    }
    const k = Math.min(1, P.dts * 0.25);
    Tr.x += (Tr.tx - Tr.x) * k; Tr.z += (Tr.tz - Tr.z) * k; Tr.f += (Tr.tf - Tr.f) * k;
    if (P.mods.stepAllowed < 0.5) { Tr.tx = Tr.x; Tr.tz = Tr.z; Tr.tf = Tr.f; }
    T[T3(0, 2)] += Tr.f * 0.75; T[T3(1, 2)] += Tr.f * 0.05; T[T3(2, 2)] += Tr.f * 0.05;
  }

  function stance(P) {
    const T = P.T, M = P.mods, F = P.feet, Tr = P.travel;
    const cf = Math.cos(Tr.f * D2R), sf = Math.sin(Tr.f * D2R);
    // step scheduling
    P.stepCool -= P.dt;
    if (!P.stepping && P.stepCool <= 0 && M.stepAllowed > 0.5) {
      let best = -1, err = 0;
      for (let s = 0; s < 2; s++) {
        desiredFoot(P, s, T, cf, sf);
        const dx = DF[0] - F[s].bx, dz = DF[1] - F[s].bz, dy = DF[2] - F[s].yaw;
        const e = Math.hypot(dx, dz) + Math.abs(dy) * 0.004;
        if (e > err) { err = e; best = s; }
      }
      const other = P.st.feet[1 - Math.max(0, best)];
      P.stepPending = err > 0.03;
      if (best >= 0 && err > 0.04 && other.lift < 0.005) {
        const f = F[best], S = f.step;
        S.on = true; S.t = 0; S.wait = 0; S.dur = (0.42 + P.rng() * 0.12) / Math.sqrt(Math.max(0.35, M.slowScale));
        S.x0 = f.bx; S.z0 = f.bz; S.y0 = f.yaw;
        // clamp: never cross the other foot, keep a sane stance
        const ox = F[1 - best].bx, oz = F[1 - best].bz;
        desiredFoot(P, best, T, cf, sf);
        let x1 = DF[0], z1 = DF[1];
        // never cross the other foot (in the facing frame), never a split
        const lx = (x1 - ox) * cf - (z1 - oz) * sf;
        if (SG[best] * lx < 0.12) { const fix = SG[best] * 0.12 - lx; x1 += fix * cf; z1 -= fix * sf; }
        if (Math.hypot(x1 - ox, z1 - oz) > 0.5) { const d = Math.hypot(x1 - ox, z1 - oz); x1 = ox + (x1 - ox) * 0.5 / d; z1 = oz + (z1 - oz) * 0.5 / d; }
        S.x1 = x1; S.z1 = z1; S.y1 = DF[2]; S.h = 0.045 + P.rng() * 0.035;
        P.stepping = true; P.stepSide = best;
      }
    }
    // a foot that is asked to lift sends the weight to the other foot first
    {
      // the request lasts while the foot is asked to lift or is still off the floor; it rises in about 0.1 s and
      // lets go over 0.3 s, so the weight returns smoothly after the foot has landed
      let wsReq = 0, wsT = 0, side = -1;
      for (let s = 0; s < 2; s++) {
        const r = smoothstep(0.002, 0.03, Math.max(Math.max(0, T[lc(s, L.LIFT)]) * M.liftAllowed, P.st.feet[s].lift));
        if (r > wsReq) { wsReq = r; wsT = SG[1 - s]; side = s; }
      }
      if (side >= 0) P.unSideHold = side;
      const tau = wsReq > P.unWs ? 0.18 : 0.4;
      P.unWs += (wsReq - P.unWs) * (1 - Math.exp(-P.dt / tau));
      if (P.unWs > 0.002) T[WS] += (SG[1 - P.unSideHold] * 0.95 - T[WS]) * P.unWs;
      P.unSide = P.unSideHold; P.unW = P.unWs;
    }
    // weight transfer for a step in progress
    {
      // the weight moves over about 0.4 s before the foot leaves, and returns over about 0.5 s after it lands
      let kt = 0;
      if (P.stepping) { const S = F[P.stepSide].step; kt = S.t / S.dur < 0.9 ? 1 : 0; P.stepSideHold = P.stepSide; }
      P.stepWs += (kt - P.stepWs) * (1 - Math.exp(-P.dt / (kt > P.stepWs ? 0.16 : 0.35)));
      if (P.stepWs > 0.002) {
        const s = P.stepSideHold;
        T[WS] += (SG[1 - s] * 0.95 - T[WS]) * P.stepWs;
        if (P.stepWs > P.unW) { P.unW = P.stepWs; P.unSide = s; }
      }
    }
    // support center from current plants
    let ax0 = 0, az0 = 0, ax1 = 0, az1 = 0;
    for (let s = 0; s < 2; s++) {
      const f = F[s], afb = rig.S[s].ankleFromBall, c = Math.cos(f.yaw * D2R), sn = Math.sin(f.yaw * D2R);
      const ax = f.bx + afb.x * c + afb.z * sn, az = f.bz - afb.x * sn + afb.z * c;
      if (s === 0) { ax0 = ax; az0 = az; } else { ax1 = ax; az1 = az; }
    }
    const midX = (ax0 + ax1) / 2, midZ = (az0 + az1) / 2, halfW = Math.abs(ax0 - ax1) / 2;
    // releve: when both heels are up the whole body rises with them (the ankles rise ~ 0.145 * sin(peel))
    const pl = Math.max(0, T[lc(0, L.PEEL)]) * 28, pr = Math.max(0, T[lc(1, L.PEEL)]) * 28, rel = Math.max(0, T[REL]) * 34;
    P.reqPeel[0] = Math.max((pl + rel) * M.peelAllowed, P.st.feet[0].peel * 1.3); P.reqPeel[1] = Math.max((pr + rel) * M.peelAllowed, P.st.feet[1].peel * 1.3);
    const rise = 0.145 * Math.sin(Math.min(44, Math.min(pl, pr) + rel) * D2R * M.peelAllowed * P.peelGateS);
    T[PY] += rise * 0.9;
    T[PX] += midX + clamp(P.X[WS], -1, 1) * halfW * 0.95;
    T[PZ] += midZ + 0.012 + 0.012 + 0.09 * clamp(Math.min(pl, pr) + rel, 0, 30) / 30 * P.peelGateS * M.peelAllowed; // heels up: the body moves over the balls
    balance(P, T);
  }

  // Centre of mass over the feet. The whole-body COM comes from last frame's skeleton (measure); its offset from the
  // pelvis is added to the pelvis target. The support polygon is the hull of the heel, ball and toe contacts that are on
  // the floor (so a peeled heel moves the support region forward onto the ball). A foot may only leave the floor when
  // the COM is already inside the other foot's polygon (gate), and the pelvis target is moved to keep the COM inside.
  function balance(P, T) {
    if (!P.comReady) return;
    const cx = P.com[0], cz = P.com[2];
    for (let s = 0; s < 2; s++) {
      const o = 1 - s;
      if (P.fn[o] < 1) { P.gate[s] = 1; continue; }
      const m = buildHull(P.fx[o], P.fz[o], P.fn[o]);
      const d = hullQuery(m, cx, cz);
      const h = clamp(P.st.feet[s].lift / 0.015, 0, 1);
      P.gate[s] = smoothstep(0.004 - 0.024 * h, 0.016 - 0.014 * h, d);
    }
    // the region the weight has to stay over: the contacts now, minus the heel of a foot that is about to peel (its
    // support moves forward onto the ball). The heel only lifts once the COM is already inside that region.
    // A heel counts as peeling (and leaves the support region) above 1.5 degrees of requested peel and counts again below 0.8.
    // The heel leaves the floor contact test (8 mm) at about 2 degrees, so the region must already be the ball-only one by then,
    // and a single threshold made the gate and the peel flip on alternate frames.
    let n = 0;
    for (let s = 0; s < 2; s++) {
      if (P.reqPeel[s] > 1.5) P.peelOn[s] = true; else if (P.reqPeel[s] < 0.8) P.peelOn[s] = false;
      const cnt = P.fn[s] - (P.peelOn[s] ? P.hn[s] : 0);
      for (let i = 0; i < cnt; i++) { _ux[n] = P.fx[s][i]; _uz[n] = P.fz[s][i]; n++; }
    }
    if (n >= 3) P.peelGate = smoothstep(-0.01, 0.006, hullQuery(buildHull(_ux, _uz, n), cx, cz)); else P.peelGate = 1;
    // the gate can open within a few frames as the weight arrives; the heels (and the body rising with them) follow it through
    // two exponential stages, quick to close and slower to open, so the heels never pop up
    const PG = P.peelGateE || (P.peelGateE = [P.peelGate, P.peelGate]), pa = 1 - Math.exp(-P.dt / (P.peelGate > PG[1] ? 0.09 : 0.04));
    PG[0] += (P.peelGate - PG[0]) * pa; PG[1] += (PG[0] - PG[1]) * pa; P.peelGateS = PG[1];
    let tx = 0, tz = 0;
    if (n >= 3) {
      const m = buildHull(_ux, _uz, n);
      const gx = REST_PEL[0] + T[PX] + P.comOff[0], gz = REST_PEL[2] + T[PZ] + P.comOff[1];
      const d = hullQuery(m, gx, gz);
      if (m >= 3 && d < 0.012) {
        const dx = _hcx - _qx, dz = _hcz - _qz, L2 = Math.hypot(dx, dz) || 1, inset = Math.min(0.012, L2 * 0.5);
        tx = _qx + dx / L2 * inset - gx; tz = _qz + dz / L2 * inset - gz;
      }
    }
    // a foot about to lift: aim the COM well inside the other foot's polygon (the weight moves before the foot leaves)
    if (P.unW > 0.01) {
      const o = 1 - P.unSide;
      if (P.fn[o] >= 3) {
        const m = buildHull(P.fx[o], P.fz[o], P.fn[o]);
        const gx = REST_PEL[0] + T[PX] + P.comOff[0], gz = REST_PEL[2] + T[PZ] + P.comOff[1];
        const d = hullQuery(m, gx, gz);
        let ux = 0, uz = 0;
        if (m >= 3 && d < 0.022) {
          const dx = _hcx - _qx, dz = _hcz - _qz, L2 = Math.hypot(dx, dz) || 1, inset = Math.min(0.022, L2 * 0.6);
          ux = _qx + dx / L2 * inset - gx; uz = _qz + dz / L2 * inset - gz;
        }
        const w = P.unW; tx += (ux - tx) * w; tz += (uz - tz) * w;
      }
    }
    P.balCorr[0] = cd2(P.balX, tx, 15, P.dt); P.balCorr[1] = cd2(P.balZ, tz, 15, P.dt);
    T[PX] += P.balCorr[0]; T[PZ] += P.balCorr[1];
    // the pelvis moving forward over the balls of the feet is answered by the trunk leaning back
    const lb = clamp(P.balCorr[1], 0, 0.15);
    T[T3(0, 0)] -= lb * 20; spreadSpine(T, 0, -lb * 35, 0, 0);
  }

  const DF = new Float32Array(3);
  function desiredFoot(P, s, T, cf, sf) {
    const Tr = P.travel;
    const lx = SG[s] * clamp(T[STW], 0.07, 0.3), lz = rig.S[s].ballRest.z + clamp(T[lc(s, L.FOFF)], -0.3, 0.35);
    DF[0] = Tr.x + lx * cf + lz * sf; DF[1] = Tr.z - lx * sf + lz * cf; DF[2] = SG[s] * clamp(T[FYAW], -5, 40) + Tr.f;
  }

  function gaze(P, others) {
    const G = P.gaze, T = P.T, M = P.mods, rng = P.rng;
    G.timer -= P.dts;
    const chestQ = P.wq[BONE_INDEX.spine06], head = P.wp[BONE_INDEX.head];
    if (G.timer <= 0) {
      G.timer = 1.2 + rng() * 2.6;
      const pHands = 0.14 + 0.4 * M.gazeHands, pOther = others ? (P.role === 'ensemble' ? 0.3 : 0.12) : 0, pFloor = 0.05;
      const r = rng();
      if (r < pHands) { G.mode = 1; G.hand = rng() < 0.5 ? 0 : 1; G.timer *= 0.7; }
      else if (r < pHands + pOther) G.mode = 3;
      else if (r < pHands + pOther + pFloor) { G.mode = 2; }
      else {
        G.mode = 0;
        _v.set(0, 0, 1).applyQuaternion(chestQ);
        const yaw0 = Math.atan2(_v.x, _v.z) + (rng() * 2 - 1) * 1.3;
        const d = 3.5 + rng() * 3, hgt = 1.45 + rng() * 0.55 + 0.4 * (P.lv.float || 0);
        G.x = Math.sin(yaw0) * d; G.z = Math.cos(yaw0) * d; G.y = hgt + (P.dlv < 0 ? 0.9 * P.dlv : 0.35 * P.dlv);
      }
      if (G.mode === 2) { _v.set(0, 0, 1).applyQuaternion(chestQ); const y = Math.atan2(_v.x, _v.z) + (rng() - 0.5); G.x = Math.sin(y) * 3.2; G.z = Math.cos(y) * 3.2; G.y = 0; }
    }
    let tx = G.x, ty = G.y, tz = G.z;
    if (G.mode === 1) { const h = P.wp[BONE_INDEX[G.hand ? 'hand_R' : 'hand_L']]; tx = h.x; ty = h.y; tz = h.z; }
    else if (G.mode === 3 && others) { tx = others.x; ty = others.y; tz = others.z; }
    if (P.gt) { const la = gait.lookAhead(P); if (la.w > 0) { tx += (la.x - tx) * la.w; ty += (la.y - ty) * la.w; tz += (la.z - tz) * la.w; } } // traveling: eyes ahead along the way
    const Lk = P.imp.look; // an impulse: the eyes go to where it started
    if (Lk.w > 0) { const b = P.wp[Lk.bi]; tx += (b.x - tx) * Lk.w; ty += (b.y - ty) * Lk.w; tz += (b.z - tz) * Lk.w; }
    _v.set(tx - head.x, ty - head.y - 0.08, tz - head.z).applyQuaternion(_q.copy(chestQ).invert());
    let yaw = Math.atan2(_v.x, _v.z) * R2D, pitch = Math.atan2(-_v.y, Math.hypot(_v.x, _v.z)) * R2D;
    if (_v.z < -0.2 && Math.abs(yaw) > 100) yaw = Math.sign(yaw) * 75; // never try to look straight behind
    yaw = clamp(yaw, -75, 75); pitch = clamp(pitch, -25, G.mode === 1 ? 34 : 26);
    const w = clamp(P.X[GW], 0, 1) * (1 - 0.7 * M.gazeAway);
    // the gaze target jumps every 1 to 4 s: the angles the head chases are smoothed (two critically damped stages)
    if (!G.init) { G.ya.x1 = G.ya.x2 = yaw; G.pi.x1 = G.pi.x2 = pitch; G.init = true; }
    const yawS = cd2(G.ya, yaw, 3.0, P.dts), pitS = cd2(G.pi, pitch, 3.0, P.dts);
    T[T3(7, 2)] += w * yawS * 0.3; T[T3(8, 2)] += w * yawS * 0.3; T[T3(9, 2)] += w * yawS * 0.4;
    // nod mostly at the head, keep the neck long; a level, lifted carriage by default. The head follows the chest
    // (trunkChain); there is no tilt cancellation, a quality that wants an isolated head adds its own counter-rotation.
    T[T3(7, 0)] += w * (pitS * 0.12 - 3); T[T3(8, 0)] += w * (pitS * 0.16 - 1.5); T[T3(9, 0)] += w * (pitS * 0.72 + 1.5);
    // The joint turns flex, then side bend, then twist, so a looking-diagonally pose (pitch and yaw together) carries a stray roll
    // of about half their product. Cancel it: the head turns to look without tilting sideways, and its side bend is then only
    // what the chest hands up.
    for (let i = 7; i <= 9; i++) T[T3(i, 1)] += 0.5 * D2R * T[T3(i, 0)] * T[T3(i, 2)];
  }

  // The pelvis-to-head chain as followers: each segment's moving part is mostly the delayed (two critically damped
  // stages, about 0.1 s) moving part of the segment below, plus a small part of its own. Slow postures (a running
  // baseline per channel) pass straight through. A wave started low travels up through the chest, neck and head as
  // one connected motion, and the head follows the chest.
  function trunkChain(P) {
    const T = P.T, C = P.chain, M = P.mods, dt = P.dt, eW = P.engW > 1e-4 ? P.engW : 0, eK = P.engK;
    if (!C.init) { for (let c = 0; c < 30; c++) C.b[c] = T[c]; C.init = true; }
    const aB = 1 - Math.exp(-dt / 1.0), aF = 1 - Math.exp(-dt / (0.05 * M.chainTau));
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < NTR; i++) {
        const c = T3(i, k);
        C.b[c] += (T[c] - C.b[c]) * aB;
        let dyn = T[c] - C.b[c];
        if (i > 0) {
          const beta = Math.min(0.9, CHAIN_BETA[i] * M.chain), inh = (i === 1 ? M.pelvisCouple : 1) * C.f2[c - 3];
          dyn = (1 - beta) * dyn + beta * inh;
          if (!eW) T[c] = C.b[c] + dyn;
        }
        if (eW) { // engines: below the engine the segments take their moving part from the segment above (last frame)
          if (i < eK) {
            const wD = eW * Math.min(1, eK - i), bD = Math.min(0.9, CHAIN_BETA_DN[i] * M.chain);
            dyn += ((1 - bD) * (T[c] - C.b[c]) + bD * C.f2[c + 3] - dyn) * wD;
          }
          T[c] = C.b[c] + dyn;
        }
        C.f1[c] += (dyn - C.f1[c]) * aF; C.f2[c] += (C.f1[c] - C.f2[c]) * aF;
      }
    }
  }

  function followThrough(P) {
    const T = P.T, V = P.V, M = P.mods;
    let vtw = 0; for (let i = 0; i <= 6; i++) vtw += V[T3(i, 2)];
    for (let s = 0; s < 2; s++) {
      const vel = V[ac(s, A.UEL)], vaz = V[ac(s, A.UAZ)];
      T[ac(s, A.WF)] += clamp(0.2 * M.trail * vel, -38, 38);
      T[ac(s, A.WA)] += clamp(0.08 * M.trail * vaz * SG[s], -15, 15);
      T[ac(s, A.FTW)] += clamp(-0.1 * M.trail * vaz, -20, 20);
      T[ac(s, A.EF)] += clamp(0.03 * (Math.abs(vel) + Math.abs(vaz)), 0, 22);
      T[ac(s, A.UAZ)] += clamp(-SG[s] * 0.12 * vtw, -30, 30);
      T[ac(s, A.UEL)] += clamp(-35 * V[PY], -15, 15);
      for (let f = 1; f < 5; f++) T[ac(s, A.CURL + f)] += clamp(-0.0008 * M.trail * Math.abs(vel) * f, -0.25, 0);
    }
    // Long, soft arms (float): above shoulder height the elbow stays between about 14 and 46 degrees, the wrists bend softly
    // (no sharp break), and an arm does not swing behind the body's side plane while the other arm is also high.
    const AL = Math.min(1, M.armLong);
    if (AL > 0.01) {
      for (let s = 0; s < 2; s++) {
        const hiW = AL * smoothstep(60, 95, T[ac(s, A.UEL)]), hiO = AL * smoothstep(55, 80, T[ac(1 - s, A.UEL)]);
        let ef = T[ac(s, A.EF)];
        ef += hiW * ((ef <= 30 ? ef : 30 + 16 * Math.tanh((ef - 30) / 16)) - ef);
        ef += hiW * (14 + 8 * Math.log(1 + Math.exp(Math.min(30, (ef - 14) / 8))) - ef);
        T[ac(s, A.EF)] = ef;
        T[ac(s, A.WF)] += AL * (34 * Math.tanh(T[ac(s, A.WF)] / 34) - T[ac(s, A.WF)]);
        T[ac(s, A.WA)] += AL * (22 * Math.tanh(T[ac(s, A.WA)] / 22) - T[ac(s, A.WA)]);
        const az = T[ac(s, A.UAZ)], x = -az, fl = -(x <= -12 ? x : -12 + 20 * Math.tanh((x + 12) / 20)); // soft floor near -8 deg
        T[ac(s, A.UAZ)] += hiO * (fl - az);
      }
    }
  }

  function springs(P) {
    const M = P.mods, X = P.X, V = P.V, T = P.T, om = P.omega, ze = P.zeta;
    for (let c = 0; c < NCH; c++) {
      const g = CH_G[c];
      om[c] = G_OM[g] * (1 + (M.stiff - 1) * G_STIFF[g]);
      ze[c] = Math.max(0.2, G_ZE[g] * (1 - 0.68 * M.loose * G_LOOSE[g]) + M.zetaAdd * G_LOOSE[g]);
    }
    if (P.chModOn) { const cO = P.chOm, cZ = P.chZe; for (let c = 0; c < NCH; c++) { om[c] *= cO[c]; ze[c] += cZ[c]; } }
    if (P.dtp !== 1) { const k = Math.pow(P.dtp, 0.4); for (let c = 0; c < NCH; c++) if (G_STIFF[CH_G[c]] === 1) om[c] *= k; } // a faster tempo is a quicker body (the balance springs stay)
    const dt = P.dt, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n; k++) {
      for (let c = 0; c < NCH; c++) {
        const w = om[c];
        const a = w * w * (T[c] - X[c]) - 2 * ze[c] * w * V[c];
        V[c] += a * h; X[c] += V[c] * h;
      }
    }
  }

  function feetOut(P) {
    const C = P.C, M = P.mods, F = P.feet;
    for (let s = 0; s < 2; s++) {
      const f = F[s], o = P.st.feet[s], S = f.step, gate = P.gate[s];
      let peel = (Math.max(0, C[lc(s, L.PEEL)]) * 28 + Math.max(0, C[REL]) * 34) * M.peelAllowed * P.peelGateS;
      // a foot only leaves the floor once the weight is over the other foot (gate), and its forward reach only
      // starts once it is clear of the floor (no slide on the floor)
      let lift = Math.max(0, C[lc(s, L.LIFT)]) * M.liftAllowed * gate;
      const fwd = C[lc(s, L.LFWD)] * smoothstep(0.008, 0.03, lift); // the floor-contact test is 8 mm: no forward reach below that
      o.bx = f.bx; o.bz = f.bz; o.yaw = f.yaw;
      if (S.on) {
        // heel up, ball down, weight moving to the other foot; the swing starts only when the foot is unloaded
        const lim = 0.22 * S.dur;
        if (S.t < lim && S.t + P.dt >= lim && gate < 0.98) {
          S.wait += P.dt; S.t = Math.min(S.t + P.dt, lim - 1e-4);
          // the weight never got over the other foot: the step is dropped, the foot stays planted
          if (S.wait > 1.5) { S.on = false; P.stepping = false; P.stepCool = 0.8; S.t = 0; S.wait = 0; }
        } else if (S.t >= lim && S.t < 0.88 * S.dur && gate < 0.5) {
          // the weight left the supporting foot mid swing: wait in place; if it does not come back the foot stays where it is
          S.wait += P.dt;
          if (S.wait > 1.5) {
            const w = (S.t / S.dur - 0.22) / 0.66, sm = smoother(clamp((w - 0.16) / 0.68, 0, 1));
            f.bx = S.x0 + (S.x1 - S.x0) * sm; f.bz = S.z0 + (S.z1 - S.z0) * sm; f.yaw = S.y0 + (S.y1 - S.y0) * sm;
            S.on = false; P.stepping = false; P.stepCool = 0.8; S.t = 0; S.wait = 0;
          }
        } else S.t += P.dt;
        let sp = 0;
        const u = S.on ? Math.min(1, S.t / S.dur) : 0;
        if (!S.on) { o.bx = f.bx; o.bz = f.bz; o.yaw = f.yaw; sp = f.px; }
        else if (u < 0.22) sp = 26 * smoothstep(0, 0.22, u);
        else if (u < 0.88) {
          const w = (u - 0.22) / 0.66, sm = smoother(clamp((w - 0.16) / 0.68, 0, 1)); // moves sideways only while clear of the floor
          o.bx = S.x0 + (S.x1 - S.x0) * sm; o.bz = S.z0 + (S.z1 - S.z0) * sm; o.yaw = S.y0 + (S.y1 - S.y0) * sm;
          lift += S.h * Math.pow(Math.sin(Math.PI * w), 1.6) * gate; sp = 10 + 16 * (1 - smoothstep(0.55, 1, w));
        } else {
          o.bx = S.x1; o.bz = S.z1; o.yaw = S.y1;
          sp = 10 * (1 - smoothstep(0.88, 1, u)); // the ball lands first, then the heel rolls down
        }
        peel += sp; f.px = sp;
        if (S.on && u >= 1) { S.on = false; f.bx = S.x1; f.bz = S.z1; f.yaw = S.y1; P.stepping = false; P.stepCool = 0.25 + P.rng() * 0.3; }
      }
      else if (f.px > 0.01) { f.px *= Math.exp(-P.dt / 0.3); peel += f.px; } // a dropped step lets the heel down gently
      o.peel = Math.min(44, peel);
      o.lift = lift; o.liftFwd = fwd;
      o.point = 22 * clamp(lift / 0.08, 0, 1);
      o.inv = clamp(C[lc(s, L.INV)], -5, 25);
      o.knee = clamp(C[lc(s, L.KNEE)], -30, 45);
      // toes stay flat on the floor while the foot rolls, relax as the foot leaves it (the rig keeps the tip above the floor)
      const air = smoothstep(0.004, 0.06, lift);
      o.toe = o.peel * (1 - air) + C[lc(s, L.TOE)] * (1 - 0.6 * air);
    }
  }

  // measured motion and outputs
  function measure(P) {
    const C = P.C, Cp = P.Cprev, dt = Math.max(1e-4, P.dt), RS = P.regionSpeed;
    for (const r of REGIONS) RS[r] = 0;
    let energy = 0;
    for (let c = 0; c < NCH; c++) {
      const r = CH_REGION[c]; if (!r) continue;
      const sp = Math.abs(C[c] - Cp[c]) / dt / CH_NORM[c];
      RS[r] += sp / REG_CNT[r];
      energy += sp;
    }
    Cp.set(C);
    // whole-body centre of mass and the floor contacts, for the balance controller of the next frame
    {
      let gx = 0, gy = 0, gz = 0;
      for (let i = 0; i < SEGM.length; i++) {
        const sg = SEGM[i];
        _vm.set(sg.v[0], sg.v[1], sg.v[2]).applyQuaternion(P.wq[sg.i]).add(P.wp[sg.i]);
        gx += _vm.x * sg.m; gy += _vm.y * sg.m; gz += _vm.z * sg.m;
      }
      const pp = P.wp[BONE_INDEX.pelvis];
      if (!P.comReady) { P.comOff[0] = gx - pp.x; P.comOff[1] = gz - pp.z; P.comReady = true; }
      else { const a = Math.min(1, P.dt * 25); P.comOff[0] += (gx - pp.x - P.comOff[0]) * a; P.comOff[1] += (gz - pp.z - P.comOff[1]) * a; }
      P.com[0] = gx; P.com[1] = gy; P.com[2] = gz;
      for (let s = 0; s < 2; s++) {
        const H = P.cpH[s], B = P.cpB[s], Tp = P.cpT[s], cr = P.crel[s], X_ = P.fx[s], Z_ = P.fz[s];
        let fx = B.x - H.x, fz = B.z - H.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
        const lx = -fz, lz = fx; let n = 0;
        if (cr[1] < 0.008) { X_[n] = B.x + lx * 0.045; Z_[n++] = B.z + lz * 0.045; X_[n] = B.x - lx * 0.045; Z_[n++] = B.z - lz * 0.045; }
        if (cr[2] < 0.008) { X_[n] = Tp.x; Z_[n++] = Tp.z; }
        if (cr[0] < 0.008) { X_[n] = H.x + lx * 0.03; Z_[n++] = H.z + lz * 0.03; X_[n] = H.x - lx * 0.03; Z_[n++] = H.z - lz * 0.03; }
        P.fn[s] = n; P.hn[s] = cr[0] < 0.008 ? 2 : 0;
      }
      { let n = 0; for (let s = 0; s < 2; s++) for (let i = 0; i < P.fn[s]; i++) { _ux[n] = P.fx[s][i]; _uz[n] = P.fz[s][i]; n++; } P.comD = n >= 3 ? hullQuery(buildHull(_ux, _uz, n), gx, gz) : 0; }
    }
    // upper body lean (kept for the harness)
    const wp = P.wp, pel = wp[BONE_INDEX.pelvis];
    let lx = 0, lz = 0;
    for (let i = 0; i < BIDX.length; i++) { const p = wp[BIDX[i]]; lx += (p.x - pel.x) * BW[i]; lz += (p.z - pel.z) * BW[i]; }
    P.lean[0] += (lx - P.lean[0]) * Math.min(1, P.dt * 8); P.lean[1] += (lz - P.lean[1]) * Math.min(1, P.dt * 8);
    // sleepwalker guard: both hands forward of the chest at shoulder height for more than ~0.8 s -> one arm drops
    const chQ = _qm.copy(P.wq[CHEST]).invert(), chP = P.wp[CHEST];
    let fwd = 0;
    for (let s = 0; s < 2; s++) {
      _vm.copy(P.wp[HANDS[s]]).sub(chP).applyQuaternion(chQ);
      if (_vm.z > 0.2 && Math.abs(_vm.x) < 0.4 && _vm.y > -0.22 && _vm.y < 0.32) fwd++; // forward and in front of the body (arms spread wide are not the sleepwalker pose)
    }
    if (fwd === 2 && P.thr[0].w < 0.3 && P.thr[1].w < 0.3) P.zombieT += P.dt; else P.zombieT = Math.max(0, P.zombieT - 2 * P.dt);
    if (P.zombieT > 0.8) { const s = P.arms[0].t > P.arms[1].t ? 0 : 1; P.arms[s].forceLow = true; P.zombieT = 0; P.zombieHits = (P.zombieHits || 0) + 1; }
    // activity
    const act = P.act, M = P.mods;
    for (const r of REGIONS) act.regions[r] = IDLE_REG[r];
    let tempoW = 0.2, tempoSum = 0.2 * 0.25 * M.slowScale;
    let dom = null, domT = -1, strong = null, strongV = 0;
    for (const id of QUALITY_ORDER) {
      const v = P.lv[id] || 0; if (v < 0.01) continue;
      const q = Q[id], rg = q.regions || {};
      for (const r in rg) act.regions[r] = Math.max(act.regions[r], v * rg[r]);
      const tq = q.tempo ? q.tempo(P) : 0.3;
      const scale = tq > 1 ? M.fastScale : M.slowScale;
      tempoSum += v * tq * (id === 'groove' ? 1 : scale); tempoW += v;
      const l = layers.get(id);
      if (v > 0.3 && l && l.addedAt > domT) { domT = l.addedAt; dom = id; }
      if (v > strongV) { strongV = v; strong = id; }
    }
    for (const r of REGIONS) act.regions[r] = clamp(0.55 * act.regions[r] + 0.45 * Math.min(1, RS[r] * 1.5), 0, 1);
    act.regions.flesh = clamp(0.5 * act.regions.flesh + 0.5 * M.fleshGain / 1.5, 0, 1);
    act.energy = clamp(energy / 9, 0, 1) * 0.7 + 0.3 * clamp(act.energy, 0, 1) * 0;
    act.tempo = (P.lv.groove || 0) > 0.3 ? P.grooveHz : tempoSum / tempoW;
    act.dominant = dom || (strongV > 0.05 ? strong : null);
    // flesh params for the figure: gain 0..2 (0 = rigid), stiffness ~0.3..2 (relative spring stiffness), damping 0..1
    // figure.js units: gain (offset per unit acceleration, default 0.12), stiffness (spring k, default 140), damping (default 9)
    P.flesh.gain = clamp(0.12 * M.fleshGain / 0.3, 0, 0.5);
    P.flesh.stiffness = clamp(140 * M.fleshStiff, 50, 320);
    const zf = clamp(0.38 * M.fleshDamp * (1 - 0.3 * M.loose) + 0.3 * Math.max(0, 1 - M.stiff), 0.12, 1);
    P.flesh.damping = 2 * zf * Math.sqrt(P.flesh.stiffness);
  }
  const BIDX = ['spine03', 'spine06', 'head', 'forearm_L', 'forearm_R', 'hand_L', 'hand_R', 'upperarm_L', 'upperarm_R'].map(n => BONE_INDEX[n]);
  const BW = [0.28, 0.3, 0.12, 0.06, 0.06, 0.04, 0.04, 0.05, 0.05];
  const CHEST = BONE_INDEX.spine06, HANDS = [BONE_INDEX.hand_L, BONE_INDEX.hand_R], _qm = new THREE.Quaternion(), _vm = new THREE.Vector3();
  const REG_CNT = { center: 2, pelvis: 3, spine: 18, head: 9, arms: 12, hands: 26, legs: 3, feet: 8, flesh: 1 };

  // ------------------------------------------------------------------ main
  function poseOne(P, dt, others) {
    P.dt = dt;
    // dials, eased per performer; dtm is the movement clock (tempo) for the event schedulers
    P.dsz = easeDial(P.dS, dials.size, dt); P.dtp = easeDial(P.dT, dials.tempo, dt); P.dlv = easeDial(P.dL, dials.level, dt);
    P.dtm = dt * P.dtp;
    if (P.chModOn) { P.chOm.fill(1); P.chZe.fill(0); P.chModOn = false; }
    // personal layer values
    for (const pl of P.lay.values()) {
      pl.t += dt;
      if (pl.t >= 0) { const p = Math.min(1, pl.t / Math.max(0.05, pl.dur)); pl.val = pl.from + (pl.tgt - pl.from) * smoother(p); }
      P.lv[pl.id] = pl.val;
    }
    P.floatBoost = Math.max(0, P.floatBoost - dt / 6);
    const gt = P.gt;
    if (gt) gait.begin(P, dt);
    computeMods(P);
    if (gt && gt.act) gait.mods(P);
    const M = P.mods;
    P.dts = dt * P.tempo * M.slowScale * P.dtp; P.dtf = dt * P.tempo * M.fastScale * P.dtp;
    const sz = P.dsz * (P.indSize || 1), shSz = sz === 1 ? 1 : 1 + 0.5 * (sz - 1);
    P.ts += P.dts; P.tf += P.dtf;
    const T = P.T;
    T.set(BASE); P.ACC.fill(0); P.deep = 0;
    P.thr[0].w = 0; P.thr[1].w = 0;
    // carrier shape
    for (const k in P.shapeBoost) P.shapeBoost[k] = 0;
    const shL = P.lay.get('shake');
    if (shL && shL.tgt > 0.05) P.shapeBoost[P.shakeVariant] = 7 * shL.tgt;
    if (P.floatBoost > 0.1) { P.shapeBoost.vUp = 4; P.shapeBoost.armsOut = 4; }
    let drive = 0, sumD = 0;
    for (const id of QUALITY_ORDER) {
      let v = P.lv[id] || 0; if (id === 'float') v = Math.max(v, P.floatBoost); // the idle float floor stays out of shape choice
      // use the layer target too, so the cue's shape is picked as soon as the cue is absorbed
      const pl = P.lay.get(id); if (pl && pl.tgt > v && pl.t >= 0) v = 0.5 * (v + pl.tgt);
      const d = v * (Q[id].shapeGain || 0); sumD += d; if (d > drive) drive = d;
    }
    P.shapeDrive = clamp(drive + 0.15 * (sumD - drive), 0, 1) * (1 - 0.3 * (P.lv.dolfi || 0));
    // an accent (or a silly quirk) plays out on a settled pose: while one is in flight the body shape and the arms hold their
    // postures (a new pick waits until it is over); the explosive and silly generators in turn wait while a posture change is
    // just starting
    const ex = P.q.explosive, sl = P.q.silly;
    if ((ex && ex.ev.some(e => e.on && e.t < 1.3)) || (sl && (P.lv.silly || 0) > 0.05 && sl.ev.some(e => e.on))) {
      P.shape.t = Math.min(P.shape.t, P.shape.hold - 0.05);
      for (let s = 0; s < 2; s++) P.arms[s].t = Math.min(P.arms[s].t, P.arms[s].hold - 0.05);
    }
    updateShapes(P, P.dts / M.holdMul, prefs, false);
    // posture size follows the intensity: low intensity keeps the arms close to the body, overhead needs near full
    const inten = clamp(P.shapeDrive / 0.8, 0, 1);
    const amtT = 0.45 + 0.55 * inten, armAmt = 0.3 + 0.7 * Math.pow(inten, 1.4);
    P.shapeAmt += (amtT - P.shapeAmt) * Math.min(1, P.dts * 0.7);
    const cur = P.shape.cur, amt = P.shapeAmt;
    for (let c = 0; c < NCH; c++) T[c] += cur[c] * (c === GW || c === ac(0, A.HANG) || c === ac(1, A.HANG) ? Math.min(1, amt * 1.4) : amt) * (SH_FIX[c] ? 1 : shSz);
    // each arm's own posture, unless the body shape owns the arms (folds, V up, side bend...)
    updateArms(P, P.dts / M.holdMul, armPrefs);
    const free = 1 - P.shape.own;
    for (let s = 0; s < 2; s++) { const ap = P.arms[s].cur, o = ac(s, 0); for (let k = 0; k < ARMN; k++) T[o + k] += free * armAmt * ap[k] * shSz; }
    // always-on layer
    baseLayer(P);
    // generators (size scales what they add; with engines playing, the snake and the engine run after the re-timing,
    // since they already start at the engine)
    if (sz !== 1) { P.T0.set(T); P.A0.set(P.ACC); P.deep0 = P.deep; }
    const eng = P.engW > 1e-4;
    for (const id of QUALITY_ORDER) {
      const q = Q[id];
      let v = P.lv[id] || 0;
      if (id === 'float') v = Math.max(v, 0.15 + P.floatBoost);
      if (eng && (id === 'snake' || id === 'engines')) { if (q.always) q.always(P); continue; }
      if (q.gen && v > 0.001) q.gen(P, v * M.genGain);
      if (q.always) q.always(P);
    }
    if (eng || P.rt) retime(P);
    if (eng) for (const id of ['snake', 'engines']) { const v = P.lv[id] || 0; if (Q[id].gen && v > 0.001) Q[id].gen(P, v * M.genGain); }
    if (sz !== 1) {
      const T0 = P.T0, A0 = P.A0, Ac = P.ACC;
      for (let c = 0; c < NCH; c++) { const f = 1 + (sz - 1) * SZ_K[c]; T[c] = T0[c] + (T[c] - T0[c]) * f; Ac[c] = A0[c] + (Ac[c] - A0[c]) * f; }
      P.deep = P.deep0 + (P.deep - P.deep0) * sz;
    }
    threads(P);
    coordinate(P);
    for (const id of QUALITY_ORDER) { const q = Q[id], v = P.lv[id] || 0; if (q.post && v > 0.001) q.post(P, v); }
    if (P.dlv !== 0 || P.lvRel) levelPass(P);
    impulses(P);
    if (gt && gt.act) gait.preStance(P);
    stance(P);
    if (gt && gt.act) gait.postStance(P);
    trunkChain(P);
    impulsesTrunk(P);
    gaze(P, others);
    followThrough(P);
    springs(P);
    const C = P.C, X = P.X, Ac = P.ACC;
    for (let c = 0; c < NCH; c++) {
      let v = X[c] + Ac[c];
      if (!(v === v) || Math.abs(v) > 1e4) { X[c] = BASE[c]; P.V[c] = 0; v = BASE[c]; P.nanCount = (P.nanCount || 0) + 1; } // never let a bad value through
      C[c] = v;
    }
    if (gt && gt.act) gait.post(P);
    feetOut(P);
    if (gt) gait.feet(P);
    rig.applyPose(P, C, P.st);
    if (gt) gait.root(P);
    measure(P);
  }

  function update(dt, time) {
    dt = clamp(+dt || 0, 0, 1 / 20);
    clock += dt;
    let changed = false;
    for (const l of layers.values()) {
      updateEnvelope(l, dt);
      if (l.target <= 0 && l.t >= l.dur) { l.value = 0; layers.delete(l.id); changed = true; }
    }
    for (const P of performers.values()) {
      for (const pl of P.lay.values()) if (!layers.has(pl.id) && pl.tgt <= 0 && pl.t >= pl.dur) { P.lay.delete(pl.id); P.lv[pl.id] = 0; }
    }
    // where are the other performers (for an occasional glance)? use the first other one, in this performer's local space;
    // a class member looks at the soloist's head
    let solo = null;
    for (const O of performers.values()) if (O.role === 'soloist') { solo = O; break; }
    for (const P of performers.values()) {
      let others = null;
      if (P.role === 'ensemble' && solo && solo !== P && solo.figure.object3d && P.figure.object3d && solo.wp) {
        solo.figure.object3d.updateWorldMatrix?.(true, false); P.figure.object3d.updateWorldMatrix?.(true, false);
        _v2.copy(solo.wp[BONE_INDEX.head]); if (solo.gt) gait.bodyToLocal(solo, _v2);
        solo.figure.object3d.localToWorld(_v2); P.figure.object3d.worldToLocal(_v2); if (P.gt) gait.localToBody(P, _v2);
        others = _v2;
      } else for (const O of performers.values()) {
        if (O === P || !O.figure.object3d || !P.figure.object3d) continue;
        O.figure.object3d.updateWorldMatrix?.(true, false); P.figure.object3d.updateWorldMatrix?.(true, false);
        _v2.set(0, 1.6, 0); if (O.gt) gait.bodyToLocal(O, _v2);
        O.figure.object3d.localToWorld(_v2); P.figure.object3d.worldToLocal(_v2); if (P.gt) gait.localToBody(P, _v2);
        others = _v2; break;
      }
      poseOne(P, dt, others);
    }
    if (changed) emit('layers');
  }

  // ------------------------------------------------------------------ outputs
  function getActivity(performerId) {
    const P = performerId != null ? performers.get(performerId) : performers.values().next().value;
    if (!P) return { regions: Object.fromEntries(REGIONS.map(r => [r, 0])), energy: 0, tempo: 0, dominant: null };
    return P.act;
  }
  function getFleshParams(performerId) { const P = performers.get(performerId); return P ? P.flesh : { gain: 0.12, stiffness: 140, damping: 9 }; }

  const _w = new THREE.Vector3(), _w2 = new THREE.Vector3(), _qi = new THREE.Quaternion();
  function getGlowPoints(performerId) {
    const P = performers.get(performerId); if (!P) return [];
    const out = P.glowOut; out.length = 0;
    P.glowN = 0;
    const push = P.glowPush;
    if (P.imp.active) for (const S of P.imp.slots) if (S.on && S.crestK > 0.05 && P.glowN < 3) push(NODE_BONE[S.crest], 0, 0, 0, 0.07, Math.min(1, 0.4 + S.crestK));
    const ls = getLayersCached();
    for (let i = ls.length - 1; i >= 0 && P.glowN < 8; i--) {
      const id = ls[i].id, q = Q[id]; if (!q || !q.glow) continue;
      const v = P.lv[id] || 0; if (v < 0.05 && !(id === 'countdown' || id === 'explosive')) continue;
      q.glow(P, v, push);
    }
    if (P.glowN === 0) push('spine03', 0, 0.02, 0.06, 0.12, 0.25 + 0.1 * P.breath); // idle: a soft point in the center that breathes
    return out;
  }
  function makeGlowPush(P) {
    return (bone, ox, oy, oz, radius, intensity, next, frac) => {
      if (P.glowN >= 8 || !(intensity > 0.02) || !BONE_BY_NAME[bone]) return;
      const g = P.glow[P.glowN++];
      g.bone = bone; g.radius = radius; g.intensity = clamp(intensity, 0, 1);
      if (next && BONE_BY_NAME[next] && frac > 0) {
        const bi = BONE_INDEX[bone], ni = BONE_INDEX[next];
        _w.copy(P.wp[ni]).sub(P.wp[bi]).multiplyScalar(frac).applyQuaternion(_qi.copy(P.wq[bi]).invert());
        g.offset[0] = _w.x + ox; g.offset[1] = _w.y + oy; g.offset[2] = _w.z + oz;
      } else { g.offset[0] = ox; g.offset[1] = oy; g.offset[2] = oz; }
      P.glowOut.push(g);
    };
  }
  const _lc = [], byAdded = (a, b) => a.addedAt - b.addedAt;
  function getLayersCached() {
    _lc.length = 0; for (const l of layers.values()) _lc.push(l);
    _lc.sort(byAdded); return _lc;
  }

  function on(ev, cb) { (listeners[ev] ||= []).push(cb); return () => { const a = listeners[ev]; const i = a.indexOf(cb); if (i >= 0) a.splice(i, 1); }; }

  // ------------------------------------------------------------------ travel (wave 5)
  function pick(id) {
    if (id === 'all') { const out = []; for (const P of performers.values()) if (P.role !== 'participant') out.push(P); return out; }
    const P = performers.get(id); return P ? [P] : [];
  }
  function setWorld(spec) { gait.setWorld(spec || {}); }
  function resetTravel(id) { for (const P of pick(id)) gait.reset(P); }
  function setGait(id, name) { let ok = false; for (const P of pick(id)) ok = gait.setGait(P, name) || ok; return ok; }
  function walkTo(id, target) { const P = performers.get(id); return P ? gait.walkTo(P, target) : null; }
  function steer(id, dir) { const P = performers.get(id); if (P) gait.steer(P, dir); }
  function setWander(id, on) { for (const P of pick(id)) gait.setWander(P, !!on); }
  function comeBack(id) { for (const P of pick(id)) gait.comeBack(P); }
  function getTravel(id) { const P = performers.get(id); return P ? gait.getTravel(P) : null; }

  // debug view for the harness (not part of the contract)
  function debug(performerId) {
    const P = performers.get(performerId); if (!P) return null;
    return { gait: gait.debug(P), comD: P.comD, gate: P.gate, com: P.com, balCorr: P.balCorr, fn: P.fn, fx: P.fx, fz: P.fz, crel: P.crel, C: P.C, T: P.T, arms: P.arms.map(a => a.name), zombieHits: P.zombieHits || 0, own: P.shape.own, feet: P.st.feet, plants: P.feet, ballW: P.ballW, heelW: P.heelW, airborne: P.airborne, stepping: P.stepping, shape: P.shape.name, shapeAmt: P.shapeAmt, peelGate: P.peelGate, reqPeel: P.reqPeel, collide: P.collide, reachDrop: P.reachDrop, lv: P.lv, bias: P.bias, tempo: P.tempo,
      dials: { size: P.dsz, tempo: P.dtp, level: P.dlv }, engW: P.engW, engNode: P.engNode, impActive: P.imp.active, role: P.role };
  }

  return { addPerformer, removePerformer, setSeed, setLayer, toggleLayer, releaseAll, getLayers, accent, getActivity, getGlowPoints, getFleshParams, update, on, setThread, setDials, getDials, impulse, debug,
    setWorld, resetTravel, setGait, walkTo, steer, setWander, comeBack, getTravel };
}
