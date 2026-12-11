// gait.js: travel through the room (walk, strut, run) with the words layered on top. OWNER: motion builder (wave 5).
// Two frames per performer. The gait origin (gx, gz, gh) is where the pelvis travels: it follows the path, its speed and
// turn rate are smoothed and limited. The body frame (ox, oz, h) is the root bone: the engine keeps computing the dance in
// it. Once the gait has the feet the two are the same; during the first steps the body frame trails the gait origin by
// the stance offset and facing the dancer had when the command came, and that offset fades while the upper body hands
// over, so nothing jumps.
// The gait owns the feet (planted in world space, so they never slide), the leg swing, the pelvis translation and the
// heading, and adds the arm swing and the trunk counter-rotation on top of the words.
// Feet: heel rocker (heel strike to foot flat), flat foot, forefoot rocker (heel rise to toe off), then a swing from the
// toe-off pose to the landing pose (quintic in the floor plane: a foot leaves and meets the floor without skating).
// One stride clock: the left foot lands at phase 0, the right at 0.5. Bob, sway, rotation, list and the arm swing read it.
// Navigation: walls kept at 0.45 m, obstacles padded 0.35 m (a visibility graph around them), performers 0.7 m apart.
// Deterministic for a seed and a command timeline; no allocations per frame (paths are planned when a command comes).
import { clamp, smoothstep, smoother, makeRng, cd2 } from './noise.js';
import { PX, PY, PZ, TR, A, ac, SG, BASE, FYAW } from './rig.js';
import { BONES, BONE_INDEX, LANDMARKS } from '../skeleton.js';
import { Q, QUALITY_ORDER } from './qualities.js';

const TAU = Math.PI * 2, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const T3 = (i, k) => TR + 3 * i + k;
const BI = BONE_INDEX;
const B = (n) => BONES[BI[n]];
const HIP_Y = B('thigh_L').head[1], HIP_X = Math.abs(B('thigh_L').head[0]);
const ANK_Y = B('foot_L').head[1], BALL_Y = B('toes_L').head[1];
const L1 = B('thigh_L').length, L2 = B('shin_L').length;
const legLen = (kneeDeg) => Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(kneeDeg * D2R));
const STAND_Y = HIP_Y + BASE[PY];
const SFX = ['_L', '_R'];
// per side, in the rest (foot) frame: ankle from ball joint, ankle from heel point, heel point from ball joint, toe tip from ankle
const FG = [0, 1].map(s => {
  const ft = B('foot' + SFX[s]).head, tb = B('toes' + SFX[s]), bl = tb.head, hl = LANDMARKS['heel' + SFX[s]].rest;
  return {
    afb: [ft[0] - bl[0], ft[1] - bl[1], ft[2] - bl[2]], afh: [ft[0] - hl[0], ft[1] - hl[1], ft[2] - hl[2]],
    hfb: [hl[0] - bl[0], hl[1] - bl[1], hl[2] - bl[2]], tt: [tb.tail[1] - 0.012 - bl[1], tb.tail[2] - bl[2]], tipRest: tb.tail[1] - 0.012,
  };
});
const PEL_Y = B('pelvis').head[1], HIP_DY = B('thigh_L').head[1] - PEL_Y, REACH = legLen(10) - 0.003;
const STANCE_W = BASE[FYAW - 1], BALL_Z = B('toes_L').head[2]; // half stance width (STW is the channel before FYAW)

// gait styles (m/s, steps/min, deg, m). beta: share of the stride a foot is on the floor. pc: foot pitch at contact
// (< 0 heel strike, > 0 ball first); pto: heel up at toe off; s1, s2: end of the contact rocker and start of the heel
// rise (share of stance); kMid: knee at midstance; kStr: knee kept at contact; lat: foot from the line of travel (< 0
// crosses it); mBall: ball ahead of the hip at midstance; sep: lateral room the swinging foot keeps from the planted one.
const STY = {
  walk: { v0: 1.1, cad: 105, beta: 0.61, lat: 0.056, toe: 6, pc: -15, pto: 34, s1: 0.17, s2: 0.5, clr: 0.05, pop: 0.1, sep: 0.105, kMid: 21, kStr: 5,
    swayK: 0.42, sway: 0, list: 4, prot: 4.5, thor: 3.5, arm: 16, armAz: 2, elb: 18, elbSw: 9, lean: 1.5, chest: 0, mBall: 0.045, wv: 5.2, rMin: 0.55, app: 0.25, run: 0, lag: 1, cpk: 0.4 },
  strut: { v0: 1.0, cad: 104, beta: 0.62, lat: -0.006, toe: 9, pc: -19, pto: 38, s1: 0.19, s2: 0.54, clr: 0.045, pop: 0.05, sep: 0.085, kMid: 12, kStr: 10,
    swayK: 0, sway: 0.025, list: 7.5, prot: 7, thor: 2.5, arm: 18, armAz: 4, elb: 12, elbSw: 11, lean: -1.5, chest: 1, mBall: 0.05, wv: 5, rMin: 0.6, app: 0.22, run: 0, lag: 1, cpk: 0.4 },
  run: { v0: 2.4, cad: 165, beta: 0.37, lat: 0.036, toe: 4, pc: 5, pto: 46, s1: 0.28, s2: 0.42, clr: 0.13, pop: 0.35, sep: 0.09, kMid: 44, kStr: 22,
    swayK: 0.3, sway: 0, list: 3, prot: 6, thor: 5.5, arm: 30, armAz: 9, elb: 84, elbSw: 13, lean: 8, chest: 0, mBall: 0.05, wv: 6, rMin: 1.1, app: 0.45, run: 1, lag: 1.5, cpk: 0.3 },
};
export const GAIT_NAMES = Object.keys(STY);
const KEYS = Object.keys(STY.walk);
const ST_OFF = 0, ST_PREP = 1, ST_GO = 2, ST_CLOSE = 3, ST_END = 4; // in this order (feet() compares)
const F_ST = 0, F_SW = 1;
const WALL = 0.45, OBS = 0.35, OBS_PLAN = 0.47, PERF = 0.7, ARRIVE = 0.25;
const PIV_W = 3.1, PIV_CAD = 1.0, PIV_YAW = 1.4, PIV_OUT = 1.05; // turning on the spot: rad/s, cadence share, widest foot turn between steps (rad)
const SAFE = 0.04; // the pelvis path keeps this much more room, so the pelvis with its sway stays outside the standoffs

// quintic Hermite (position and velocity at both ends, zero acceleration) and cubic Hermite
function q5(p0, v0, p1, v1, u) {
  const u3 = u * u * u, u4 = u3 * u, u5 = u4 * u;
  return (1 - 10 * u3 + 15 * u4 - 6 * u5) * p0 + (u - 6 * u3 + 8 * u4 - 3 * u5) * v0 + (10 * u3 - 15 * u4 + 6 * u5) * p1 + (-4 * u3 + 7 * u4 - 3 * u5) * v1;
}
function c3(p0, v0, p1, v1, u) {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * v1;
}
// quintic from (p0, v0 T, a0 T^2) to (p1, 0, 0) over normalized time: coefficients into K = Float64Array(6)
function q5c(K, p0, v0T, a0T2, p1) {
  const d = p1 - p0 - v0T - 0.5 * a0T2, e = -v0T - a0T2, f = -a0T2;
  K[0] = p0; K[1] = v0T; K[2] = 0.5 * a0T2; K[3] = 10 * d - 4 * e + 0.5 * f; K[4] = -15 * d + 7 * e - f; K[5] = 6 * d - 3 * e + 0.5 * f;
}
const q5p = (K, u) => K[0] + u * (K[1] + u * (K[2] + u * (K[3] + u * (K[4] + u * K[5]))));
const q5v = (K, u) => K[1] + u * (2 * K[2] + u * (3 * K[3] + u * (4 * K[4] + u * 5 * K[5])));
const wrapA = (a) => a - TAU * Math.round(a / TAU);
const frac = (x) => x - Math.floor(x);

export function createGait({ performers }) {
  // the performers as an array (rebuilt when one is added or removed), so the per-frame loops allocate nothing
  const list = []; let listDirty = true;
  function dirty() { listDirty = true; }
  function all() { if (listDirty) { list.length = 0; for (const Q of performers.values()) list.push(Q); listDirty = false; } return list; }
  // ------------------------------------------------------------------ world
  const W = { on: false, minX: -1e9, maxX: 1e9, minZ: -1e9, maxZ: 1e9, n: 0, ob: new Float64Array(0), nodes: new Float64Array(0), nn: 0 };
  let PL = mkPlan(2);
  function mkPlan(M) { return { dist: new Float64Array(M), prev: new Int32Array(M), done: new Uint8Array(M), px: new Float64Array(M), pz: new Float64Array(M) }; }
  function setWorld(spec = {}) {
    const b = spec && spec.bounds, obs = spec && Array.isArray(spec.obstacles) ? spec.obstacles : [];
    W.on = !!b && [b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite);
    W.minX = W.on ? +b.minX : -1e9; W.maxX = W.on ? +b.maxX : 1e9; W.minZ = W.on ? +b.minZ : -1e9; W.maxZ = W.on ? +b.maxZ : 1e9;
    const good = obs.filter(o => o && [o.minX, o.maxX, o.minZ, o.maxZ].every(Number.isFinite) && o.maxX > o.minX && o.maxZ > o.minZ);
    W.n = good.length; W.ob = new Float64Array(4 * W.n);
    good.forEach((o, i) => { W.ob[4 * i] = o.minX; W.ob[4 * i + 1] = o.maxX; W.ob[4 * i + 2] = o.minZ; W.ob[4 * i + 3] = o.maxZ; });
    // waypoints: the corners of the planning boxes, pushed out diagonally, kept when free
    const nd = [];
    for (let i = 0; i < W.n; i++) {
      const e = OBS_PLAN + 0.12, x0 = W.ob[4 * i] - e, x1 = W.ob[4 * i + 1] + e, z0 = W.ob[4 * i + 2] - e, z1 = W.ob[4 * i + 3] + e;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (inRoom(x, z, 0) && inObs(x, z, OBS_PLAN, -1) < 0) nd.push(x, z);
    }
    W.nodes = Float64Array.from(nd); W.nn = nd.length / 2;
    PL = mkPlan(W.nn + 2);
    for (const P of all()) if (P.gt) {
      const G = P.gt; if (G.path.length < 2 * (W.nn + 2)) G.path = new Float64Array(2 * (W.nn + 2));
      if (G.hasT) { const c = clampFree(G.tx, G.tz); G.tx = c.x; G.tz = c.z; replan(P); }
    }
  }
  function inRoom(x, z, extra) { return !W.on || (x >= W.minX + WALL + extra && x <= W.maxX - WALL - extra && z >= W.minZ + WALL + extra && z <= W.maxZ - WALL - extra); }
  function inObs(x, z, pad, skip) {
    for (let i = 0; i < W.n; i++) {
      if (i === skip) continue;
      const o = 4 * i;
      if (x > W.ob[o] - pad && x < W.ob[o + 1] + pad && z > W.ob[o + 2] - pad && z < W.ob[o + 3] + pad) return i;
    }
    return -1;
  }
  // a segment against the planning boxes (a box that holds either end is tested at the hard padding instead)
  function segFree(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    for (let i = 0; i < W.n; i++) {
      const o = 4 * i;
      let pad = OBS_PLAN - 0.005;
      const inA = ax > W.ob[o] - pad && ax < W.ob[o + 1] + pad && az > W.ob[o + 2] - pad && az < W.ob[o + 3] + pad;
      const inB = bx > W.ob[o] - pad && bx < W.ob[o + 1] + pad && bz > W.ob[o + 2] - pad && bz < W.ob[o + 3] + pad;
      if (inA || inB) pad = OBS - 0.005;
      const x0 = W.ob[o] - pad, x1 = W.ob[o + 1] + pad, z0 = W.ob[o + 2] - pad, z1 = W.ob[o + 3] + pad;
      let t0 = 0, t1 = 1, hit = true;
      for (let k = 0; k < 4 && hit; k++) {
        const p = k === 0 ? -dx : k === 1 ? dx : k === 2 ? -dz : dz, q = k === 0 ? ax - x0 : k === 1 ? x1 - ax : k === 2 ? az - z0 : z1 - az;
        if (Math.abs(p) < 1e-12) { if (q < 0) hit = false; continue; }
        const r = q / p;
        if (p < 0) { if (r > t1) hit = false; else if (r > t0) t0 = r; } else { if (r < t0) hit = false; else if (r < t1) t1 = r; }
      }
      if (hit && t1 - t0 > 1e-6) return false;
    }
    return true;
  }
  // nearest free point where a body may stand and dance: inside the room, outside every padded obstacle, with room
  // for the dance's own sway and stance wander (STAND_M beyond the 0.45 and 0.35 limits)
  const _cl = { x: 0, z: 0 }, STAND_M = 0.14;
  function clampFree(x, z, m = STAND_M) {
    if (W.on) { const e = WALL + m; x = clamp(x, W.minX + e, W.maxX - e); z = clamp(z, W.minZ + e, W.maxZ - e); }
    for (let it = 0; it < 4; it++) {
      const i = inObs(x, z, OBS + m - 0.01, -1); if (i < 0) break;
      const o = 4 * i, e = OBS + m;
      let bx = x, bz = z, bd = 1e9;
      for (let k = 0; k < 4; k++) {
        const cx = k === 0 ? W.ob[o] - e : k === 1 ? W.ob[o + 1] + e : x, cz = k === 2 ? W.ob[o + 2] - e : k === 3 ? W.ob[o + 3] + e : z;
        if (!inRoom(cx, cz, 0.01)) continue;
        const d = Math.hypot(cx - x, cz - z) + (inObs(cx, cz, OBS + m - 0.01, i) >= 0 ? 5 : 0) + (inRoom(cx, cz, m - 0.005) ? 0 : 3);
        if (d < bd) { bd = d; bx = cx; bz = cz; }
      }
      if (bd >= 1e9) break;
      x = bx; z = bz;
    }
    _cl.x = x; _cl.z = z; return _cl;
  }
  // shortest path from where the performer is to its target (visibility graph over the padded corners)
  function replan(P) {
    const G = P.gt, act = G.state === ST_GO || G.state === ST_CLOSE, sx = act ? G.gx : G.ox, sz = act ? G.gz : G.oz, tx = G.tx, tz = G.tz;
    G.pn = 0; G.pi = 0;
    if (segFree(sx, sz, tx, tz)) { G.path[0] = tx; G.path[1] = tz; G.pn = 1; return; }
    const N = W.nn, M = N + 2, S = N, T = N + 1, X = PL.px, Z = PL.pz;
    for (let i = 0; i < N; i++) { X[i] = W.nodes[2 * i]; Z[i] = W.nodes[2 * i + 1]; }
    X[S] = sx; Z[S] = sz; X[T] = tx; Z[T] = tz;
    PL.dist.fill(1e18); PL.prev.fill(-1); PL.done.fill(0); PL.dist[S] = 0;
    for (let it = 0; it < M; it++) {
      let u = -1, bd = 1e18;
      for (let i = 0; i < M; i++) if (!PL.done[i] && PL.dist[i] < bd) { bd = PL.dist[i]; u = i; }
      if (u < 0 || u === T) break;
      PL.done[u] = 1;
      for (let v = 0; v < M; v++) {
        if (PL.done[v] || v === u) continue;
        const d = PL.dist[u] + Math.hypot(X[v] - X[u], Z[v] - Z[u]);
        if (d < PL.dist[v] && segFree(X[u], Z[u], X[v], Z[v])) { PL.dist[v] = d; PL.prev[v] = u; }
      }
    }
    if (PL.prev[T] < 0) { G.path[0] = tx; G.path[1] = tz; G.pn = 1; return; } // no route: head straight; walls and boxes still hold
    let n = 0; for (let v = T; v !== S && v >= 0; v = PL.prev[v]) n++;
    let k = n; for (let v = T; v !== S && v >= 0; v = PL.prev[v]) { k--; G.path[2 * k] = X[v]; G.path[2 * k + 1] = Z[v]; }
    G.pn = n;
  }

  // ------------------------------------------------------------------ per performer state
  function home(P, G) {
    const o = P.figure && P.figure.object3d;
    G.hx = o ? o.position.x : 0; G.hz = o ? o.position.z : 0; G.hh = o ? o.rotation.y : 0;
  }
  function make(P) {
    const G = {
      hx: 0, hz: 0, hh: 0, ox: 0, oz: 0, h: 0, gx: 0, gz: 0, gh: 0, vx: 0, vz: 0, v: 0, om: 0, moved: false, dtl: 0,
      sVx: { x1: 0, v1: 0, x2: 0, v2: 0 }, sVz: { x1: 0, v1: 0, x2: 0, v2: 0 },
      style: P.gaitStyle || 'walk', sp: Object.assign({}, STY[P.gaitStyle || 'walk']), state: ST_OFF, t: 0, act: false,
      w: 0, y: 0, osc: 0, ph: 0, f: 0.875, beta: 0.64, av: 0, v0e: 1.1,
      d0x: 0, d0z: 0, f0: 0, tr0x: 0, tr0z: 0, tr0f: 0,
      mode: 'idle', tx: 0, tz: 0, hasT: false, sx: 0, sz: 0, sk: 0, faceH: null, wander: false, leg: false, pause: 0, blocked: 0, retry: 0, tries: 0, pending: false,
      path: new Float64Array(2 * (W.nn + 2)), pn: 0, pi: 0, rem: 0, hd: 0, sd: 0, want: false, faceOnly: false, pivoting: false, ndx: 0, ndz: 1,
      fx: 0, fz: 0, fh: 0, closeAt: 0, fStop: 0, ax: 0, az: 0, pv: 0, cs: { T: 1, tau: 0, x: new Float64Array(6), z: new Float64Array(6) },
      rngT: makeRng((P.seed || 1) * 15485863 + 3), wm: { speed: 1, cad: 1, drop: 0, bob: 1, light: 0, heavy: 0, hot: 0, groove: 0, app: 1, arms: 0 },
      feet: [0, 1].map(() => ({ st: F_ST, init: true, final: false, closing: false, armed: false, sig: 0, u: 0, ps: 0, phs: 0,
        bx: 0, bz: 0, yaw: 0, pc: 0, landPc: 0, tx: 0, tz: 0, tyaw: 0, rx: 0, rz: 0, ryaw: 0,
        s0x: 0, s0z: 0, v0y: 0, p0: 0, m0: 0, y0: 0, toe0: 0, bul: 0, bnx: 0, bnz: 0,
        ax: 0, ay: 0, az: 0, pitch: 0, fyaw: 0, toe: 0, air: false, lift: 0 })),
      out: { x: 0, z: 0, heading: 0, speed: 0, moving: false, gait: 'walk', mode: 'idle', target: null }, outT: { x: 0, z: 0 },
    };
    home(P, G); G.ox = G.gx = G.hx; G.oz = G.gz = G.hz; G.h = G.gh = G.hd = G.hh;
    for (let s = 0; s < 2; s++) Object.assign(P.st.feet[s], { direct: false, ax: 0, ay: 0, az: 0, pitch: 0, air: false });
    return G;
  }
  function ensure(P) { if (!P.gt) P.gt = make(P); return P.gt; }
  const active = (G) => G.state === ST_GO || G.state === ST_CLOSE;

  // body frame <-> world
  function toWorldX(G, x, z) { return G.ox + x * Math.cos(G.h) + z * Math.sin(G.h); }
  function toWorldZ(G, x, z) { return G.oz - x * Math.sin(G.h) + z * Math.cos(G.h); }
  const _pw = { x: 0, z: 0 };
  function pelvisWorld(Q) {
    const p = Q.wp ? Q.wp[BI.pelvis] : null, px = p ? p.x : 0, pz = p ? p.z : 0;
    if (Q.gt) { _pw.x = toWorldX(Q.gt, px, pz); _pw.z = toWorldZ(Q.gt, px, pz); return _pw; }
    const o = Q.figure && Q.figure.object3d, hx = o ? o.position.x : 0, hz = o ? o.position.z : 0, hh = o ? o.rotation.y : 0;
    _pw.x = hx + px * Math.cos(hh) + pz * Math.sin(hh); _pw.z = hz - px * Math.sin(hh) + pz * Math.cos(hh); return _pw;
  }
  // a planted foot's ankle (world): ball joint (bx, bz) on the floor, yaw (rad), pitch (deg; > 0 heel up about the ball,
  // < 0 toes up about the heel point)
  const _a = { x: 0, y: 0, z: 0 };
  function stanceAnkle(s, bx, bz, yaw, pDeg) {
    const g = FG[s], p = pDeg * D2R, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(yaw), sy = Math.sin(yaw);
    let x, y, z;
    if (pDeg >= 0) { x = g.afb[0]; y = g.afb[1] * cp - g.afb[2] * sp; z = g.afb[1] * sp + g.afb[2] * cp; }
    else { x = g.afh[0] + g.hfb[0]; y = g.afh[1] * cp - g.afh[2] * sp + g.hfb[1]; z = g.afh[1] * sp + g.afh[2] * cp + g.hfb[2]; }
    _a.x = bx + x * cy + z * sy; _a.y = BALL_Y + y; _a.z = bz - x * sy + z * cy;
    return _a;
  }
  const ptoNow = (G) => (16 + (G.sp.pto - 16) * clamp(G.av, 0, 1)) * (1 - 0.25 * G.wm.heavy) * (1 + 0.15 * G.wm.hot);
  function pcNow(G) {
    const k = smoothstep(0.08, 0.6, G.av), pc = G.sp.pc * k;
    return pc < 0 ? pc * (1 - 0.35 * G.wm.heavy) * (1 - 0.7 * G.wm.hot) + 5 * G.wm.hot * k : pc;
  }
  function rocker(F, G, sig) {
    const sp = G.sp;
    let p = 0;
    if (sig < sp.s1) { const x = 1 - sig / sp.s1; p = F.pc * x * x; }
    else if (sig > sp.s2) { const x = (sig - sp.s2) / (1 - sp.s2); p = ptoNow(G) * x * x; }
    if (F.init && sig < sp.s2) p = 0;
    return p;
  }
  // where a foot lands relative to the predicted pelvis, in the heading frame, at landing speed v
  function latAt(G, v) { const a = clamp(v / G.v0e, 0, 1); return G.sp.lat + (STANCE_W - G.sp.lat) * (1 - smoothstep(0, 0.55, a)); }
  function fwdAt(G, v) { const a = clamp(v / G.v0e, 0, 1); return v * G.beta / (2 * G.f) + BALL_Z + (G.sp.mBall - BALL_Z) * a; }

  // ------------------------------------------------------------------ commands
  function wake(P) {
    const G = ensure(P);
    G.retry = 0;
    if (G.state === ST_OFF) { G.state = ST_PREP; G.t = 0; G.act = true; }
    else if (G.state === ST_CLOSE) {
      G.state = ST_GO;
      for (const F of G.feet) { F.closing = false; if (F.final) { F.final = false; F.armed = true; } }
      G.sVx.x1 = G.sVx.x2 = G.v; G.sVx.v1 = G.sVx.v2 = 0;
    }
    else if (G.state === ST_END) G.pending = true;
  }
  // stopping distance: the body slows to rest over about one stride (a little less for a run)
  const stopDist = (G, v) => v * (1 - 0.2 * clamp(G.sp.run, 0, 1)) * 0.5;
  function stopReq(P) {
    const G = P.gt; if (!G) return;
    if (G.state === ST_PREP) { G.state = ST_END; G.t = 0; return; }
    if (G.state !== ST_GO) return;
    // the body comes to rest where its speed runs out (on the target when that is close), along a minimum-jerk path
    // that starts from its present velocity and acceleration; each foot's next landing places it by the other there
    const v = G.v, d0 = stopDist(G, v), ux = v > 0.02 ? G.vx / v : Math.sin(G.gh), uz = v > 0.02 ? G.vz / v : Math.cos(G.gh);
    let fx = G.gx + ux * d0, fz = G.gz + uz * d0;
    if (G.hasT && Math.hypot(G.tx - G.gx, G.tz - G.gz) < d0 + 0.3) { fx = G.tx; fz = G.tz; }
    let c = clampFree(fx, fz); fx = c.x; fz = c.z;
    let D = Math.hypot(fx - G.gx, fz - G.gz);
    const Tmin = 0.6, Dmin = v * Tmin * 0.5;
    if (D < Dmin) { fx += ux * (Dmin - D); fz += uz * (Dmin - D); c = clampFree(fx, fz); fx = c.x; fz = c.z; D = Math.hypot(fx - G.gx, fz - G.gz); }
    G.fx = fx; G.fz = fz;
    const T = clamp(2 * D / Math.max(v, 0.05), Tmin, 2.2), K = G.cs;
    K.T = T; K.tau = 0;
    q5c(K.x, G.gx, G.vx * T, G.ax * T * T, fx); q5c(K.z, G.gz, G.vz * T, G.az * T * T, fz);
    G.fh = G.faceH != null && Math.abs(wrapA(G.faceH - G.gh)) < 0.2 ? G.gh + wrapA(G.faceH - G.gh) : G.gh;
    G.state = ST_CLOSE; G.closeAt = G.t; G.fStop = G.f;
  }
  function setTarget(P, x, z) {
    const G = ensure(P);
    const c = clampFree(x, z); G.tx = c.x; G.tz = c.z; G.hasT = true; G.tries = 0;
    if (G.path.length < 2 * (W.nn + 2)) G.path = new Float64Array(2 * (W.nn + 2));
    replan(P);
    return c;
  }
  function walkTo(P, tgt) {
    const G = ensure(P);
    if (!tgt) { G.leg = false; G.hasT = false; G.faceH = null; G.mode = G.wander ? 'wander' : 'idle'; G.pause = 1.5; stopReq(P); return null; }
    const x = +tgt.x, z = +tgt.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    G.mode = 'goto'; G.leg = false; G.faceH = null; G.blocked = 0;
    const c = setTarget(P, x, z);
    wake(P);
    return { x: c.x, z: c.z };
  }
  function steer(P, dir) {
    const G = ensure(P);
    if (!dir) { if (G.mode === 'steer') { G.mode = 'idle'; G.sk = 0; stopReq(P); } return; }
    const x = +dir.x || 0, z = +dir.z || 0, l = Math.hypot(x, z);
    G.wander = false; G.leg = false; G.hasT = false; G.faceH = null; G.mode = 'steer';
    if (l < 1e-4) { G.sk = 0; return; }
    G.sx = x / l; G.sz = z / l; G.sk = Math.min(1, l);
    wake(P);
  }
  function setWander(P, on) {
    const G = ensure(P);
    G.wander = !!on;
    if (on) { if (G.mode === 'idle') { G.mode = 'wander'; G.leg = false; G.pause = 0.6 + 1.2 * G.rngT(); } }
    else if (G.mode === 'wander') { G.mode = 'idle'; if (G.leg) { G.leg = false; G.hasT = false; stopReq(P); } }
  }
  function comeBack(P) {
    const G = ensure(P);
    home(P, G);
    G.wander = false; G.mode = 'goto'; G.leg = false; G.blocked = 0;
    setTarget(P, G.hx, G.hz);
    G.faceH = G.hh;
    wake(P);
  }
  function setGait(P, name) { if (!STY[name]) return false; P.gaitStyle = name; if (P.gt) P.gt.style = name; return true; }
  function reset(P) {
    const G = P.gt; if (!G) return;
    home(P, G);
    G.ox = G.gx = G.hx; G.oz = G.gz = G.hz; G.h = G.gh = G.hd = G.hh; G.vx = G.vz = G.v = G.om = 0; G.moved = false;
    for (const S of [G.sVx, G.sVz]) S.x1 = S.v1 = S.x2 = S.v2 = 0;
    G.state = ST_OFF; G.w = 0; G.y = 0; G.osc = 0; G.act = false; G.d0x = G.d0z = G.f0 = G.tr0x = G.tr0z = G.tr0f = 0;
    G.mode = G.wander ? 'wander' : 'idle'; G.leg = false; G.hasT = false; G.faceH = null; G.pending = false; G.pause = 1.5;
    for (let s = 0; s < 2; s++) { P.st.feet[s].direct = false; const f = P.feet[s]; f.bx = SG[s] * STANCE_W; f.bz = BALL_Z; f.yaw = SG[s] * BASE[FYAW]; f.step.on = false; f.px = 0; }
    P.stepping = false; const Tr = P.travel; Tr.x = Tr.z = Tr.f = Tr.tx = Tr.tz = Tr.tf = 0;
    if (P.b && P.b[0]) { P.b[0].position.set(0, 0, 0); P.b[0].quaternion.identity(); }
  }
  function reseed(P, seed) { if (P.gt) P.gt.rngT = makeRng(seed * 15485863 + 3); }
  const _idleOut = { x: 0, z: 0, heading: 0, speed: 0, moving: false, gait: 'walk', mode: 'idle', target: null };
  function getTravel(P) {
    const G = P.gt;
    if (!G) {
      const o = _idleOut, ob = P.figure && P.figure.object3d;
      o.x = ob ? ob.position.x : 0; o.z = ob ? ob.position.z : 0; o.heading = ob ? ob.rotation.y : 0; o.speed = 0; o.moving = false;
      o.gait = P.gaitStyle || 'walk'; o.mode = 'idle'; o.target = null; return o;
    }
    const o = G.out, act = active(G);
    o.x = G.ox; o.z = G.oz; o.heading = G.h; o.speed = act ? G.v : 0; // the body frame: continuous through starts and stops
    o.moving = G.state === ST_PREP || act; o.gait = G.style; o.mode = G.mode;
    if (G.hasT && (G.mode === 'goto' || G.mode === 'wander')) { G.outT.x = G.tx; G.outT.z = G.tz; o.target = G.outT; } else o.target = null;
    return o;
  }

  // ------------------------------------------------------------------ per frame
  function wordMods(P, G) {
    const lv = P.lv, wm = G.wm;
    const heavy = clamp((lv.thick || 0) + 0.8 * (lv.weight || 0), 0, 1);
    const light = clamp(((lv.float || 0) + 0.8 * (lv.soft || 0)) * (1 - 0.5 * heavy), 0, 1);
    const hot = clamp(lv.hotfloor || 0, 0, 1), groove = clamp(lv.groove || 0, 0, 1);
    wm.heavy = heavy; wm.light = light; wm.hot = hot; wm.groove = groove;
    const tp = P.dtp || 1;
    wm.speed = (1 - 0.16 * heavy - 0.05 * light - 0.12 * hot) * Math.pow(tp, 0.25);
    wm.cad = (1 - 0.1 * heavy - 0.05 * light + 0.32 * hot) * Math.pow(tp, 0.2);
    wm.drop = 0.032 * heavy - 0.006 * light + 0.01 * hot;
    wm.bob = 1 + 0.35 * heavy - 0.45 * light + 0.9 * groove - 0.3 * hot;
    wm.app = 1 + 0.9 * heavy - 0.75 * light - 0.4 * hot;
    // how much the words are using the arms (their own region weights): those arms keep their shape while traveling
    let arms = 0;
    for (let i = 0; i < QUALITY_ORDER.length; i++) { const id = QUALITY_ORDER[i], v = lv[id] || 0; if (v > 0.01) { const r = Q[id].regions; const a = v * ((r && r.arms) || 0); if (a > arms) arms = a; } }
    wm.arms = clamp(arms, 0, 1);
  }
  function blendStyle(G, dt) {
    const tgt = STY[G.style], sp = G.sp, a = 1 - Math.exp(-dt / 0.45);
    for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i]; sp[k] += (tgt[k] - sp[k]) * a; }
  }

  // the stance hands the feet over: plants in world space, the start offset, the first foot to step
  function capture(P, G) {
    const F = P.feet, Tr = P.travel, C = P.C;
    G.d0x = C[PX]; G.d0z = C[PZ]; G.f0 = Tr.f * D2R; G.tr0x = Tr.x; G.tr0z = Tr.z; G.tr0f = Tr.f;
    G.gx = toWorldX(G, G.d0x, G.d0z); G.gz = toWorldZ(G, G.d0x, G.d0z); G.gh = G.h + G.f0;
    G.vx = G.vz = G.v = 0; G.om = 0; for (const S of [G.sVx, G.sVz]) S.x1 = S.v1 = S.x2 = S.v2 = 0;
    for (let s = 0; s < 2; s++) {
      const f = F[s], g = G.feet[s];
      g.st = F_ST; g.init = true; g.final = false; g.closing = false; g.armed = true; g.sig = 0; g.u = 0; g.ps = 0; g.pc = 0;
      g.bx = toWorldX(G, f.bx, f.bz); g.bz = toWorldZ(G, f.bx, f.bz); g.yaw = G.h + f.yaw * D2R;
    }
    // the first step: the foot further back along the way, or the one on the side of the turn
    const dx = Math.sin(G.hd), dz = Math.cos(G.hd);
    const p0 = (G.feet[0].bx - G.gx) * dx + (G.feet[0].bz - G.gz) * dz, p1 = (G.feet[1].bx - G.gx) * dx + (G.feet[1].bz - G.gz) * dz;
    const first = p0 < p1 - 0.03 ? 0 : p1 < p0 - 0.03 ? 1 : (wrapA(G.hd - G.gh) >= 0 ? 0 : 1);
    G.beta = 0.64; G.ph = frac(G.sp.s2 * G.beta + 0.005 + 0.5 * first); // the first foot starts its heel rise, the other stands
    for (let s = 0; s < 2; s++) { const g = G.feet[s]; g.phs = frac(G.ph - 0.5 * s); g.sig = s === first ? g.phs / G.beta : 0; stancePose(G, s, g, 0); }
    G.state = ST_GO; G.t = 0; G.moved = true; G.osc = 0; G.ax = G.az = 0; G.pv = 0;
  }
  // a new command while the stop hands the body back: the feet still stand where the last step put them, so the
  // gait takes them again from there (no settle and capture), the first foot starting its heel rise
  function canResume(P, G) {
    if (!G.moved || G.state !== ST_END || P.stepping) return false;
    const c = Math.cos(G.h), sn = Math.sin(G.h);
    for (let s = 0; s < 2; s++) {
      const F = G.feet[s], f = P.feet[s], o = P.st.feet[s];
      if (F.st !== F_ST || !F.final || o.lift > 0.002 || o.peel > 2) return false;
      const bx = F.bx - G.ox, bz = F.bz - G.oz;
      if (Math.hypot(bx * c - bz * sn - f.bx, bx * sn + bz * c - f.bz) > 0.012 || Math.abs(wrapA(F.yaw - G.h - f.yaw * D2R)) > 0.05) return false;
    }
    return true;
  }
  function resume(P, G) {
    nav(P, G);
    G.hd = G.gh + wrapA((G.want ? Math.atan2(G.ndx, G.ndz) : G.faceH != null ? G.faceH : G.gh) - G.gh);
    if (!G.want && !(G.faceOnly && Math.abs(wrapA(G.hd - G.gh)) > 0.08)) { G.pending = false; return; } // the command went away
    const dx = Math.sin(G.hd), dz = Math.cos(G.hd);
    const p0 = (G.feet[0].bx - G.gx) * dx + (G.feet[0].bz - G.gz) * dz, p1 = (G.feet[1].bx - G.gx) * dx + (G.feet[1].bz - G.gz) * dz;
    const first = p0 < p1 - 0.03 ? 0 : p1 < p0 - 0.03 ? 1 : (wrapA(G.hd - G.gh) >= 0 ? 0 : 1);
    G.vx = G.vz = G.v = 0; G.om = 0; G.ax = G.az = 0; G.pv = 0;
    for (const S of [G.sVx, G.sVz]) S.x1 = S.v1 = S.x2 = S.v2 = 0;
    G.beta = 0.64; G.ph = frac(G.sp.s2 * G.beta + 0.005 + 0.5 * first);
    for (let s = 0; s < 2; s++) {
      const g = G.feet[s];
      g.st = F_ST; g.init = true; g.final = false; g.closing = false; g.armed = true; g.u = 0; g.ps = 0; g.pc = 0;
      g.phs = frac(G.ph - 0.5 * s); g.sig = s === first ? g.phs / G.beta : 0; stancePose(G, s, g, 0);
    }
    G.state = ST_GO; G.t = 0; G.pending = false;
  }

  // what the mode asks for: a direction (G.ndx, G.ndz), a speed G.sd, and whether to keep going (G.want)
  function nav(P, G) {
    let dx = Math.sin(G.gh), dz = Math.cos(G.gh), s = 0, want = false, faceOnly = false;
    const x = active(G) ? G.gx : G.ox, z = active(G) ? G.gz : G.oz;
    if (G.mode === 'steer') {
      if (G.sk > 0.02) { dx = G.sx; dz = G.sz; s = G.v0e * G.sk; want = true; }
    } else if ((G.mode === 'goto' || (G.mode === 'wander' && G.leg)) && G.hasT && G.pn > 0) {
      let wx = G.path[2 * G.pi], wz = G.path[2 * G.pi + 1], d = Math.hypot(wx - x, wz - z);
      while (G.pi < G.pn - 1 && d < 0.4) { G.pi++; wx = G.path[2 * G.pi]; wz = G.path[2 * G.pi + 1]; d = Math.hypot(wx - x, wz - z); }
      let rem = d; for (let i = G.pi; i < G.pn - 1; i++) rem += Math.hypot(G.path[2 * i + 2] - G.path[2 * i], G.path[2 * i + 3] - G.path[2 * i + 1]);
      if (d > 1e-6) { dx = (wx - x) / d; dz = (wz - z) / d; }
      if (G.pi < G.pn - 1 && d < 0.9) { // aim a little past a corner as it comes close
        const nx = G.path[2 * G.pi + 2] - wx, nz = G.path[2 * G.pi + 3] - wz, nl = Math.hypot(nx, nz) || 1, k = 0.5 * (0.9 - d) / 0.9;
        dx += (nx / nl - dx) * k; dz += (nz / nl - dz) * k; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      }
      G.rem = rem;
      want = active(G) ? rem > Math.max(0.15, stopDist(G, G.v) + 0.02) : rem > ARRIVE;
      s = Math.min(G.v0e, Math.sqrt(2 * 2.5 * Math.max(0, rem - 0.05)) + 0.15);
      if (!want && G.faceH != null) faceOnly = true;
    } else if (G.mode === 'goto' && G.faceH != null) faceOnly = true;
    // performers: yield, pass keeping the other on the left, never closer than 0.7 m between pelvis centres
    if (want) {
      // bodies standing in the way: the way bends onto the tangent of a circle round them (passing with them on the
      // left unless they are already on the right), so the body curves round at a steady distance
      const wayEnd = G.mode === 'steer' ? 1e9 : G.rem + 0.6;
      for (let qi = 0, QL = all(); qi < QL.length; qi++) { const Q = QL[qi];
        if (Q === P || !occupies(Q) || !standing(Q)) continue;
        const q = pelvisWorld(Q), rx = q.x - x, rz = q.z - z, dist = Math.hypot(rx, rz);
        if (dist > 3.2 || dist < 1e-6 || rx * dx + rz * dz > wayEnd) continue;
        if (G.mode !== 'steer' && G.hasT && Math.hypot(G.tx - q.x, G.tz - q.z) < RC + 0.15) continue; // going to them: stop by them
        const aq = Math.atan2(rx, rz), aw = Math.atan2(dx, dz), del = wrapA(aw - aq);
        const perp = rx * dz - rz * dx, side = perp > -0.1 ? 1 : -1; // +1: the other stays on the left, the body bears right
        const al = Math.min(2.0, Math.asin(Math.min(1, RC / dist)) + (dist < RC ? 2 * (RC - dist) : 0));
        if (side * del > -al) { const a = aq - side * al; dx = Math.sin(a); dz = Math.cos(a); }
      }
      let turn = 0, slow = 1;
      const dx0 = dx, dz0 = dz, vs = Math.max(0.5, Math.min(s, G.v0e));
      for (let qi = 0, QL = all(); qi < QL.length; qi++) { const Q = QL[qi];
        if (Q === P || !occupies(Q)) continue;
        const q = pelvisWorld(Q), rx = q.x - x, rz = q.z - z, dist = Math.hypot(rx, rz);
        if (dist > 7) continue;
        const along = rx * dx0 + rz * dz0, perp = rx * dz0 - rz * dx0; // perp > 0: the other is on the left of the way
        if (dist < 1.35 && along > 0.1 && Math.abs(perp) < PERF + 0.1) slow = Math.min(slow, clamp((dist - 0.74) / 0.6, 0, 1));
        if (standing(Q)) continue;
        // bodies on the move: where both would be closest if each kept its way; inside PASS, bear off early and
        // gently by the angle that makes up this body's half of the miss (the other makes up its own half)
        const H = Q.gt, vrx = H.vx - vs * dx0, vrz = H.vz - vs * dz0, vr2 = vrx * vrx + vrz * vrz;
        if (vr2 < 1e-4) continue;
        const tca = -(rx * vrx + rz * vrz) / vr2;
        if (!(tca > 0 && tca < LOOK)) continue;
        const mx = rx + vrx * tca, mz = rz + vrz * tca, dmin = Math.hypot(mx, mz);
        if (dmin >= PASS) continue;
        // +1: bear right, the other passes on the left. A near tie (paths meeting dead on) goes by the side the other
        // is on now, and dead ahead both bear right, so two bodies never dodge the same way
        const cr = mx * dz0 - mz * dx0, side = Math.abs(cr) >= 0.15 ? Math.sign(cr) : Math.abs(perp) >= 0.06 ? Math.sign(perp) : 1;
        const urg = 1 - smoothstep(LOOK * 0.55, LOOK, tca);
        turn += side * Math.atan2(0.5 * (PASS - dmin), Math.max(0.35, tca) * vs) * urg;
      }
      if (turn) { const a = clamp(turn, -0.75, 0.75), c = Math.cos(a), sn = Math.sin(a); dx = dx0 * c - dz0 * sn; dz = dz0 * c + dx0 * sn; }
      // walls and boxes: slow before them, slide along them
      const t = rayClear(x, z, dx, dz), sm = Math.sqrt(2 * 2.0 * Math.max(0, t - 0.04));
      if (sm < s) s = sm;
      if (t < 0.5) {
        const n = nearNormal(x, z);
        if (n.on) { const dn = dx * n.x + dz * n.z; if (dn < 0) { dx -= dn * n.x; dz -= dn * n.z; const l = Math.hypot(dx, dz); if (l > 1e-3) { dx /= l; dz /= l; s = Math.max(s, G.v0e * G.sk * l * (G.mode === 'steer' ? 1 : 0)); } else s = 0; } }
      }
      s *= slow;
    }
    G.ndx = dx; G.ndz = dz; G.sd = want ? s : 0; G.want = want; G.faceOnly = faceOnly;
  }
  const RC = 0.95; // passing distance round a standing body (its dance sways the pelvis a little)
  const PASS = 1.05, LOOK = 3.0; // passing distance between bodies on the move, and how far ahead (s) they look
  function standing(Q) { const H = Q.gt; return !H || !active(H) || H.v < 0.25; }
  function occupies(Q) {
    if (!Q.figure || !Q.figure.object3d) return false;
    if (Q.role === 'participant') return Q.figure.object3d.visible !== false;
    return true;
  }
  // distance along a ray to the first padded wall or box
  function rayClear(x, z, dx, dz) {
    let t = 1e9;
    if (W.on) {
      const e = WALL + SAFE;
      if (dx > 1e-6) t = Math.min(t, (W.maxX - e - x) / dx); else if (dx < -1e-6) t = Math.min(t, (W.minX + e - x) / dx);
      if (dz > 1e-6) t = Math.min(t, (W.maxZ - e - z) / dz); else if (dz < -1e-6) t = Math.min(t, (W.minZ + e - z) / dz);
    }
    for (let i = 0; i < W.n; i++) {
      const o = 4 * i, e = OBS + SAFE, x0 = W.ob[o] - e, x1 = W.ob[o + 1] + e, z0 = W.ob[o + 2] - e, z1 = W.ob[o + 3] + e;
      let t0 = 0, t1 = 1e9, miss = false;
      if (Math.abs(dx) < 1e-9) { if (x < x0 || x > x1) miss = true; } else { let a = (x0 - x) / dx, b = (x1 - x) / dx; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
      if (Math.abs(dz) < 1e-9) { if (z < z0 || z > z1) miss = true; } else { let a = (z0 - z) / dz, b = (z1 - z) / dz; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
      if (!miss && t1 >= t0 && t0 < t) t = t0;
    }
    return Math.max(0, t);
  }
  const _n = { on: false, x: 0, z: 0 };
  function nearNormal(x, z) {
    _n.on = false; let best = 0.5;
    if (W.on) {
      for (let k = 0; k < 4; k++) {
        const e = WALL + SAFE, d = k === 0 ? x - (W.minX + e) : k === 1 ? W.maxX - e - x : k === 2 ? z - (W.minZ + e) : W.maxZ - e - z;
        if (d < best) { best = d; _n.on = true; _n.x = k === 0 ? 1 : k === 1 ? -1 : 0; _n.z = k === 2 ? 1 : k === 3 ? -1 : 0; }
      }
    }
    for (let i = 0; i < W.n; i++) {
      const o = 4 * i, e = OBS + SAFE, x0 = W.ob[o] - e, x1 = W.ob[o + 1] + e, z0 = W.ob[o + 2] - e, z1 = W.ob[o + 3] + e;
      const ex = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, ez = z < z0 ? z0 - z : z > z1 ? z - z1 : 0, d = Math.hypot(ex, ez);
      if (d < best && d > 1e-9) { best = d; _n.on = true; _n.x = (x < x0 ? -ex : x > x1 ? ex : 0) / d; _n.z = (z < z0 ? -ez : z > z1 ? ez : 0) / d; }
    }
    return _n;
  }
  // hard limits on the gait origin: walls 0.45, boxes 0.35, performers 0.7 (only this performer's motion is undone)
  function project(P, G) {
    if (W.on) {
      const x0 = W.minX + WALL + SAFE, x1 = W.maxX - WALL - SAFE, z0 = W.minZ + WALL + SAFE, z1 = W.maxZ - WALL - SAFE;
      if (G.gx < x0) { G.gx = x0; if (G.vx < 0) G.vx = 0; } else if (G.gx > x1) { G.gx = x1; if (G.vx > 0) G.vx = 0; }
      if (G.gz < z0) { G.gz = z0; if (G.vz < 0) G.vz = 0; } else if (G.gz > z1) { G.gz = z1; if (G.vz > 0) G.vz = 0; }
    }
    for (let i = 0; i < W.n; i++) {
      const o = 4 * i, e = OBS + SAFE, x0 = W.ob[o] - e, x1 = W.ob[o + 1] + e, z0 = W.ob[o + 2] - e, z1 = W.ob[o + 3] + e;
      if (G.gx > x0 && G.gx < x1 && G.gz > z0 && G.gz < z1) {
        const dl = G.gx - x0, dr = x1 - G.gx, db = G.gz - z0, df = z1 - G.gz, m = Math.min(dl, dr, db, df);
        if (m === dl) { G.gx = x0; if (G.vx > 0) G.vx = 0; } else if (m === dr) { G.gx = x1; if (G.vx < 0) G.vx = 0; }
        else if (m === db) { G.gz = z0; if (G.vz > 0) G.vz = 0; } else { G.gz = z1; if (G.vz < 0) G.vz = 0; }
      }
    }
    for (let qi = 0, QL = all(); qi < QL.length; qi++) { const Q = QL[qi];
      if (Q === P || !occupies(Q)) continue;
      const q = pelvisWorld(Q), rx = G.gx - q.x, rz = G.gz - q.z, d = Math.hypot(rx, rz);
      if (d < PERF + 0.06 && d > 1e-6) {
        const vin = -(G.vx * rx + G.vz * rz) / d; // closing speed: undone, so a performer already inside is let out
        if (vin > 0) { G.vx += vin * rx / d; G.vz += vin * rz / d; G.gx += vin * rx / d * G.dtl; G.gz += vin * rz / d * G.dtl; }
      }
    }
  }

  // landing target for a swinging foot: the predicted pelvis at landing plus the foot's place in the heading frame
  function target(G, s, F) {
    if (F.closing) {
      const c = Math.cos(G.fh), sn = Math.sin(G.fh), lx = SG[s] * STANCE_W, lz = BALL_Z;
      F.rx = G.fx + lx * c + lz * sn; F.rz = G.fz - lx * sn + lz * c; F.ryaw = G.fh + SG[s] * BASE[FYAW] * D2R;
      return;
    }
    const tRem = Math.max(0, (1 - Math.max(F.phs, G.beta)) / G.f);
    const vl = clamp(G.v + (G.sd - G.v) * Math.min(1, tRem * 1.5), 0, G.v0e * 1.1);
    let hl = G.gh + G.om * tRem;
    const e0 = wrapA(G.hd - G.gh), e1 = wrapA(G.hd - hl); if (e0 * e1 < 0 && Math.abs(e0) < 2) hl = G.gh + e0; // no overshoot past the wanted heading
    let px, pz;
    if (G.state === ST_CLOSE) { const K = G.cs, tp = Math.min(1, K.tau + tRem / K.T); px = q5p(K.x, tp); pz = q5p(K.z, tp); }
    else { const hm = 0.5 * (G.gh + hl), dist = 0.5 * (G.v + vl) * tRem; px = G.gx + Math.sin(hm) * dist; pz = G.gz + Math.cos(hm) * dist; }
    const lat = SG[s] * latAt(G, vl), fwd = fwdAt(G, vl), c = Math.cos(hl), sn = Math.sin(hl);
    let tx = px + lat * c + fwd * sn, tz = pz - lat * sn + fwd * c, ty = hl + SG[s] * G.sp.toe * D2R;
    // against the planted foot: no split, no crossing beyond the style's own, feet within 60 deg of each other
    const O = G.feet[1 - s];
    if (O.st === F_ST) {
      const rx = tx - O.bx, rz = tz - O.bz, lx = rx * c - rz * sn, lz = rx * sn + rz * c;
      const mn = Math.max(-0.03, Math.min(0.1, 2 * latAt(G, vl)));
      let nx = lx; const nz = clamp(lz, -0.55, 0.4 + 0.75 * G.v / G.f);
      if (SG[s] * nx < mn) nx = SG[s] * mn;
      if (nx !== lx || nz !== lz) { tx = O.bx + nx * c + nz * sn; tz = O.bz - nx * sn + nz * c; }
      const dy = wrapA(ty - O.yaw), ym = 1.05 + (PIV_YAW - 1.05) * G.pv; if (Math.abs(dy) > ym) ty = O.yaw + Math.sign(dy) * ym;
    }
    F.rx = tx; F.rz = tz; F.ryaw = ty;
  }

  // The swing moves a pivot point: the ball where the foot left the floor, the heel (or the ball for a midfoot landing)
  // where it lands. The ankle hangs from the pivot by the foot's own geometry, turned by the foot's yaw and pitch, so the
  // pivot leaves and meets the floor at rest in the floor plane (no skating) while the pitch carries on the rocker's rate.
  const UH = 0.9; // the floor-plane path ends here; the last tenth of the swing only lowers the foot
  const _sa = { x: 0, y: 0, z: 0 };
  function swingAnkle(s, px, py, pz, yaw, pDeg, wH) {
    const g = FG[s], ox = g.afb[0] + (g.afh[0] - g.afb[0]) * wH, oy = g.afb[1] + (g.afh[1] - g.afb[1]) * wH, oz = g.afb[2] + (g.afh[2] - g.afb[2]) * wH;
    const p = pDeg * D2R, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const y = oy * cp - oz * sp, z = oy * sp + oz * cp;
    _sa.x = px + ox * cy + z * sy; _sa.y = py + y; _sa.z = pz - ox * sy + z * cy;
    return _sa;
  }
  function liftoff(G, s, F) {
    // toe-off: the ball is the pivot; the pitch and its rate (per unit swing) carry on from the stance rocker
    const sp = G.sp, d = 0.02, p1 = F.ps, kk = (1 - G.beta) / G.beta;
    const rock = p1 > 0.5 && !F.final;
    const pPrev = rock ? ptoNow(G) * Math.pow(Math.max(0, (F.sig - d - sp.s2) / (1 - sp.s2)), 2) : p1;
    F.s0x = F.bx; F.s0z = F.bz;
    F.v0y = sp.pop * (0.5 + 0.5 * G.av) * (1 - G.beta) / G.f;
    F.p0 = p1; F.m0 = rock ? (p1 - pPrev) / d * kk : 0; F.y0 = F.yaw; F.toe0 = Math.max(0, p1);
    F.st = F_SW; F.u = 0; F.init = false; F.armed = false;
    target(G, s, F); F.tx = F.rx; F.tz = F.rz; F.tyaw = F.y0 + wrapA(F.ryaw - F.y0);
    // swing around the planted foot when the straight path would pass closer than the style's separation (strut,
    // crossing pivots): the path bows away from that foot, square to the path
    const O = G.feet[1 - s], dx = F.tx - F.s0x, dz = F.tz - F.s0z, L = Math.hypot(dx, dz);
    F.bul = 0;
    if (L > 0.04) {
      const nx = -dz / L, nz = dx / L, ox = O.bx - F.s0x, oz = O.bz - F.s0z, along = (ox * dx + oz * dz) / (L * L);
      let side = ox * nx + oz * nz;
      if (Math.abs(side) < 0.005) side = -SG[s] * (nx * Math.cos(G.gh) - nz * Math.sin(G.gh));
      const w = smoothstep(-0.25, 0.1, along) * (1 - smoothstep(0.9, 1.25, along));
      F.bul = Math.min(0.14, Math.max(0, sp.sep - Math.abs(ox * nx + oz * nz)) * w);
      const sg = side > 0 ? -1 : 1; F.bnx = sg * nx; F.bnz = sg * nz;
    }
  }
  function land(G, s, F) {
    F.st = F_ST; F.sig = 0; F.u = 1; F.ps = F.landPc;
    F.bx = F.tx; F.bz = F.tz; F.yaw = F.tyaw; F.pc = F.landPc; F.armed = true;
    if (F.closing) { F.final = true; F.closing = false; F.armed = false; }
  }
  function swingPose(G, s, F, dt) {
    const sp = G.sp, kk = (1 - G.beta) / G.f, u = F.u;
    if (u < 0.75 && dt > 0) {
      target(G, s, F); const a = 1 - Math.exp(-dt / 0.06);
      F.tx += (F.rx - F.tx) * a; F.tz += (F.rz - F.tz) * a; F.tyaw += wrapA(F.ryaw - F.tyaw) * a;
    }
    // landing: heel first (pc < 0) or ball first, with the pitch rate the contact rocker starts with
    const pc = F.closing ? 0 : pcNow(G), heel = pc < -0.3;
    F.landPc = pc;
    let ex = F.tx, ez = F.tz, ey = BALL_Y;
    if (heel) { const h = FG[s].hfb, cy = Math.cos(F.tyaw), sy = Math.sin(F.tyaw); ex += h[0] * cy + h[2] * sy; ez += -h[0] * sy + h[2] * cy; ey += h[1]; }
    const m1 = Math.abs(pc) > 0.3 ? -2 * pc / sp.s1 * (1 - G.beta) / G.beta : 0;
    const app = sp.app * G.wm.app * kk * (0.4 + 0.6 * G.av);
    // the pivot: in the floor plane a minimum-jerk path that is over by UH; up and down a cubic with the toe-off pop
    // and the landing approach, plus a lift that peaks early in the swing (the knee folds)
    // a run holds the foot back while the heel folds up, then brings it through (lag > 1)
    const uh0 = Math.min(1, u / UH), uh = sp.lag > 1.001 ? Math.pow(uh0, sp.lag) : uh0, h5 = uh * uh * uh * (10 - 15 * uh + 6 * uh * uh);
    let px = F.s0x + (ex - F.s0x) * h5, pz = F.s0z + (ez - F.s0z) * h5;
    let py = c3(BALL_Y, F.v0y, ey, -app, u);
    const clr = sp.clr * (0.55 + 0.45 * G.av) * (1 + 0.6 * G.wm.hot) * (F.closing ? 0.7 : 1);
    if (Math.abs(sp.cpk - 0.4) < 1e-4) py += clr * 28.94 * u * u * (1 - u) * (1 - u) * (1 - u);
    else { const pk = sp.cpk, bb = 2 * (1 - pk) / pk, x = u / pk, y = (1 - u) / (1 - pk); py += clr * x * x * Math.pow(Math.max(0, y), bb); } // lift peaking at cpk
    // the landing point stays a little above the floor while it still travels, then comes straight down (no skim)
    const hw = smoothstep(0.3, 0.5, u) * (1 - smoothstep(0.9, 1, u));
    if (hw > 0) { const need = ey + 0.012 - py; if (need > -0.03) py += hw * 0.003 * Math.log(1 + Math.exp(need / 0.003)); }
    // the bow is over before the landing: it starts once the ball is off the floor and has returned by 0.82 of the path
    if (F.bul > 0 && uh > 0.08 && uh < 0.82) { const t = (uh - 0.08) / 0.74, q = t * (1 - t), b = F.bul * 64 * q * q * q; px += b * F.bnx; pz += b * F.bnz; }
    F.fyaw = F.y0 + (F.tyaw - F.y0) * smoother(uh);
    F.pitch = c3(F.p0, F.m0, pc, m1, u);
    const a = swingAnkle(s, px, py, pz, F.fyaw, F.pitch, heel ? smoother(u) : 0);
    F.toe = F.toe0 * (1 - smoothstep(0, 0.45, u));
    // the toe tip never scrapes: mid swing the foot is lifted softly if the tip (toes as they are flexed) would come
    // within 1.6 cm of the floor; nothing at toe off and at landing
    const g = FG[s], p = F.pitch * D2R, q = (F.pitch - F.toe) * D2R;
    const ballY = a.y - (g.afb[1] * Math.cos(p) - g.afb[2] * Math.sin(p));
    const tipRel = ballY + g.tt[0] * Math.cos(q) - g.tt[1] * Math.sin(q) - g.tipRest;
    const win = smoothstep(0, 0.1, u) * (1 - smoothstep(0.8, 0.95, u));
    const need = 0.016 * smoothstep(0, 0.3, u) - tipRel;
    const lift = need > -0.04 ? win * 0.006 * Math.log(1 + Math.exp(need / 0.006)) : 0;
    F.ax = a.x; F.ay = a.y + lift; F.az = a.z;
    F.air = true; F.lift = Math.max(0, py + lift - BALL_Y);
  }
  function stancePose(G, s, F, dt) {
    let p;
    if (F.final) { F.ps *= Math.exp(-dt / 0.12); if (Math.abs(F.ps) < 0.05) F.ps = 0; p = F.ps; }
    else { p = rocker(F, G, F.sig); F.ps = p; }
    const a = stanceAnkle(s, F.bx, F.bz, F.yaw, p);
    F.ax = a.x; F.ay = a.y; F.az = a.z; F.pitch = p; F.fyaw = F.yaw; F.toe = p > 0 ? p : 0; F.air = false; F.lift = 0;
  }

  function pickWander(P, G) {
    const r = G.rngT;
    let bx = G.ox, bz = G.oz, ok = false;
    for (let it = 0; it < 16 && !ok; it++) {
      const a = r() * TAU, d = 1.5 + 2.8 * r();
      let x = G.ox + Math.sin(a) * d, z = G.oz + Math.cos(a) * d;
      const hx = x - G.hx, hz = z - G.hz, hd = Math.hypot(hx, hz); if (hd > 5) { x = G.hx + hx / hd * 5; z = G.hz + hz / hd * 5; }
      if (!inRoom(x, z, 0.1) || inObs(x, z, OBS_PLAN + 0.1, -1) >= 0 || Math.hypot(x - G.ox, z - G.oz) < 1.0) continue;
      let clear = true;
      for (let qi = 0, QL = all(); qi < QL.length; qi++) { const Q = QL[qi];
        if (Q === P || !occupies(Q)) continue;
        const q = pelvisWorld(Q); if (Math.hypot(q.x - x, q.z - z) < 1.2) { clear = false; break; }
        if (Q.gt && Q.gt.hasT && Math.hypot(Q.gt.tx - x, Q.gt.tz - z) < 1.2) { clear = false; break; }
      }
      if (clear) { bx = x; bz = z; ok = true; }
    }
    if (!ok) { G.pause = 1 + r(); return; }
    G.leg = true; G.blocked = 0;
    setTarget(P, bx, bz);
    wake(P);
  }
  // a leg is over: arrived (or given up); the wander pauses, dances in place, then goes on
  function legDone(G) {
    G.hasT = false; G.faceH = null;
    if (G.wander) { G.mode = 'wander'; G.leg = false; G.pause = 1.5 + 3.5 * G.rngT(); } else G.mode = 'idle';
  }

  // the start of every frame, before the words: commands, navigation, the body, the stride clock and the feet (world)
  function begin(P, dt) {
    const G = P.gt;
    home(P, G);
    if (!G.moved) { G.ox = G.gx = G.hx; G.oz = G.gz = G.hz; G.h = G.gh = G.hh; }
    G.dtl = dt; G.t += dt;
    wordMods(P, G);
    if (dt > 0) blendStyle(G, dt);
    const sp = G.sp;
    G.v0e = sp.v0 * G.wm.speed;
    if (G.state === ST_OFF) {
      if (G.pending) { G.pending = false; G.state = ST_PREP; G.t = 0; }
      else if (dt > 0) {
        if ((G.mode === 'goto' || (G.mode === 'wander' && G.leg)) && G.hasT) {
          const d = Math.hypot(G.tx - G.ox, G.tz - G.oz);
          if (d < ARRIVE + 0.05 && (G.faceH == null || Math.abs(wrapA(G.faceH - G.h)) < 0.08)) legDone(G);
          else { G.retry -= dt; if (G.retry <= 0) { G.tries++; if (G.tries > 2) legDone(G); else { replan(P); G.state = ST_PREP; G.t = 0; } } }
        } else if (G.mode === 'goto' && G.faceH != null) { if (Math.abs(wrapA(G.faceH - G.h)) < 0.08) legDone(G); else { G.state = ST_PREP; G.t = 0; } }
        else if (G.mode === 'wander' && !G.leg) { G.pause -= dt; if (G.pause <= 0) pickWander(P, G); }
        else if (G.mode === 'steer' && G.sk > 0.02) { G.state = ST_PREP; G.t = 0; }
      }
      if (G.state === ST_OFF) { G.act = G.w > 0 || G.y > 0; frame(G); return; }
    }
    G.act = true;
    // ramps: the feet words yield first; the upper body hands over during the first steps
    const back = G.state === ST_END && G.pending && canResume(P, G);
    const yT = G.state === ST_END && !back ? 0 : 1, wT = active(G) ? 1 : 0;
    if (dt > 0) {
      G.y += (yT - G.y) * (1 - Math.exp(-dt / (yT > G.y ? 0.08 : 0.25)));
      G.w += (wT - G.w) * (1 - Math.exp(-dt / (wT > G.w ? 0.2 : 0.22)));
      if (Math.abs(G.y - yT) < 1e-3) G.y = yT; if (Math.abs(G.w - wT) < 1e-3) G.w = wT;
    }
    if (G.state === ST_PREP) {
      const f0 = P.st.feet[0], f1 = P.st.feet[1];
      const settled = !P.stepping && f0.lift < 0.002 && f1.lift < 0.002 && f0.peel < 2 && f1.peel < 2;
      nav(P, G); G.hd = G.h + wrapA((G.want ? Math.atan2(G.ndx, G.ndz) : G.faceH != null ? G.faceH : G.h) - G.h);
      if (!G.want && !(G.faceOnly && Math.abs(wrapA(G.hd - G.h)) > 0.08)) { G.state = ST_END; G.t = 0; frame(G); return; }
      if ((settled && G.y > 0.97) || G.t > 1.2) capture(P, G); else { frame(G); return; }
    }
    if (back && G.y > 0.97) resume(P, G);
    if (G.state === ST_END) {
      if (G.w <= 0 && G.y <= 0) { G.state = ST_OFF; G.act = false; G.retry = G.mode === 'goto' && G.faceH != null ? 0.3 : 1.2; }
      frame(G); syncPlants(P, G); return;
    }
    // ---- go / close
    nav(P, G);
    G.av = clamp(G.v / G.v0e, 0, 1.2);
    const tgtH = G.state === ST_CLOSE ? G.fh : G.want ? Math.atan2(G.ndx, G.ndz) : (G.faceOnly && G.faceH != null ? G.faceH : G.gh);
    G.hd = G.gh + wrapA(tgtH - G.gh);
    const err = G.hd - G.gh;
    if (G.state === ST_GO) {
      if (!G.want && !(G.faceOnly && Math.abs(err) > 0.07 && G.v < 0.25)) stopReq(P); // arriving at speed: stop, then turn in place
      else if (G.want && G.sd < 0.04 && G.mode !== 'steer') { G.blocked += dt; if (G.blocked > 0.9) { G.blocked = 0; stopReq(P); } }
      else G.blocked = 0;
    }
    // heading: rate limited (paths curve); a target far behind turns in place first
    G.pivoting = G.state === ST_GO && (Math.abs(err) > 1.75 || (G.pivoting && Math.abs(err) > PIV_OUT) || (!G.want && G.faceOnly));
    if (dt > 0) G.pv += ((G.pivoting ? 1 : 0) - G.pv) * (1 - Math.exp(-dt / 0.12));
    const wmax0 = Math.min(2.3, Math.max(0.6, G.v) / sp.rMin + (G.v < 0.3 ? 1.2 : 0)), wmax = wmax0 + (PIV_W - wmax0) * G.pv;
    const omT = clamp(3.2 * err, -wmax, wmax);
    if (dt > 0) G.om += (omT - G.om) * (1 - Math.exp(-dt / 0.13));
    // body velocity: smoothed in two stages while going (no kick in the acceleration); a minimum-jerk path to the
    // final spot while stopping
    if (dt > 0) {
      const vx0 = G.vx, vz0 = G.vz;
      if (G.state === ST_CLOSE) {
        const K = G.cs; K.tau = Math.min(1, K.tau + dt / K.T);
        G.gx = q5p(K.x, K.tau); G.gz = q5p(K.z, K.tau); G.vx = q5v(K.x, K.tau) / K.T; G.vz = q5v(K.z, K.tau) / K.T;
      } else {
        // the body goes where it faces (no sideways drift); its speed is smoothed, its path curves with the heading
        const s = G.pivoting ? 0 : G.sd * Math.pow(clamp(Math.cos(err), 0, 1), 1.5);
        const spd = Math.max(0, cd2(G.sVx, s, sp.wv, dt)), hm = G.gh + 0.5 * G.om * dt, x0 = G.gx, z0 = G.gz;
        G.vx = Math.sin(hm) * spd; G.vz = Math.cos(hm) * spd;
        G.gx += G.vx * dt; G.gz += G.vz * dt;
        project(P, G);
        G.vx = (G.gx - x0) / dt; G.vz = (G.gz - z0) / dt;
        const got = Math.hypot(G.vx, G.vz);
        if (got < spd - 0.02) { G.sVx.x1 = G.sVx.x2 = got; G.sVx.v1 = G.sVx.v2 = 0; } // held back by a wall or a performer
      }
      G.ax = (G.vx - vx0) / dt; G.az = (G.vz - vz0) / dt;
      G.gh += G.om * dt;
      G.v = Math.hypot(G.vx, G.vz);
    }
    G.av = clamp(G.v / G.v0e, 0, 1.2);
    // stride clock and duty factor
    G.beta = 0.64 + (sp.beta - 0.64) * smoothstep(0.15, 0.85, G.av);
    G.f = sp.cad / 120 * G.wm.cad * Math.max(0.74 + (PIV_CAD - 0.74) * G.pv, Math.sqrt(Math.min(1.15, G.av)));
    if (G.state === ST_CLOSE) G.f = Math.max(G.f, G.fStop); // stopping keeps the cadence; the steps get shorter
    if (dt > 0) G.ph = frac(G.ph + G.f * dt);
    // feet: stance progress, toe off, swing, landing
    for (let s = 0; s < 2; s++) {
      const F = G.feet[s], O = G.feet[1 - s];
      F.phs = frac(G.ph - 0.5 * s);
      if (F.st === F_ST) {
        if (!F.final) F.sig = Math.max(F.sig, Math.min(1, F.phs < (G.beta + 1) / 2 ? F.phs / G.beta : 0));
        if (!F.final && F.armed && O.st === F_ST && dt > 0) {
          // a foot left behind the body (slowing down, stopping) hurries its heel rise and steps
          const back = -((F.bx - G.gx) * Math.sin(G.gh) + (F.bz - G.gz) * Math.cos(G.gh));
          if ((G.state === ST_CLOSE && O.final) || back > G.v * G.beta / (2 * G.f) + 0.25) F.sig = Math.min(1, F.sig + dt / (0.14 + 0.12 * (1 - clamp(sp.run, 0, 1))));
        }
        if (F.armed && !F.final && F.sig >= 1 && (O.st === F_ST || G.beta < 0.5) && dt > 0) {
          stancePose(G, s, F, 0);
          if (G.state === ST_CLOSE) {
            // closing: by the other foot at the final spot (a foot already there just settles)
            const c = Math.cos(G.fh), sn = Math.sin(G.fh), lx = SG[s] * STANCE_W, lz = BALL_Z;
            const cx = G.fx + lx * c + lz * sn, cz = G.fz - lx * sn + lz * c;
            if (Math.hypot(cx - F.bx, cz - F.bz) < 0.035 && Math.abs(wrapA(G.fh + SG[s] * BASE[FYAW] * D2R - F.yaw)) < 0.12) { F.final = true; F.armed = false; }
            else { F.closing = true; liftoff(G, s, F); }
          } else liftoff(G, s, F);
        }
      }
      if (F.st === F_SW && dt > 0) {
        // the swing lands when the clock says so; it speeds up or slows to meet that moment
        if (F.phs < G.beta * 0.5) F.u = Math.min(1, F.u + dt * 6);
        else F.u = Math.min(1, F.u + dt * (1 - F.u) * G.f / Math.max(0.02, 1 - F.phs));
        if (F.u >= 0.999) { swingPose(G, s, F, 0); land(G, s, F); }
      }
    }
    // the stop is over when both feet stand by each other and the body has settled over them
    if (G.state === ST_CLOSE) {
      const both = G.feet[0].final && G.feet[1].final && G.feet[0].ps === 0 && G.feet[1].ps === 0;
      if (both && ((G.cs.tau >= 1 && Math.abs(G.om) < 0.05 && Math.abs(wrapA(G.fh - G.gh)) < 0.05) || G.t - G.closeAt > 4)) { G.state = ST_END; G.t = 0; G.om = 0; }
    }
    for (let s = 0; s < 2; s++) { const F = G.feet[s]; if (F.st === F_SW) swingPose(G, s, F, dt); else stancePose(G, s, F, dt); }
    frame(G); syncPlants(P, G);
  }
  // the stance plants follow the gait's planted feet (body frame) once the upper body has handed over, so the stance
  // takes them back exactly where they stand (run at the start of the frame, before the stance reads them)
  function syncPlants(P, G) {
    if (G.state < ST_GO || G.w < 0.98) return;
    const c = Math.cos(G.h), sn = Math.sin(G.h);
    for (let s = 0; s < 2; s++) {
      const F = G.feet[s], f = P.feet[s]; if (F.st !== F_ST) continue;
      const bx = F.bx - G.ox, bz = F.bz - G.oz; f.bx = bx * c - bz * sn; f.bz = bx * sn + bz * c; f.yaw = (F.yaw - G.h) * R2D;
      f.step.on = false; f.px = 0;
    }
  }
  // the body frame: the gait origin, minus the stance offset and facing of the start while they fade (with w)
  function frame(G) {
    if (G.state === ST_OFF || G.state === ST_PREP) return;
    if (G.w >= 1 && (G.d0x || G.d0z || G.f0)) { G.d0x = G.d0z = G.f0 = 0; G.tr0x = G.tr0z = G.tr0f = 0; }
    const k = 1 - G.w;
    G.h = G.gh - k * G.f0;
    const c = Math.cos(G.h), sn = Math.sin(G.h), dx = k * G.d0x, dz = k * G.d0z;
    G.ox = G.gx - (dx * c + dz * sn); G.oz = G.gz - (-dx * sn + dz * c);
  }

  // ------------------------------------------------------------------ engine passes
  // after computeMods: the feet words yield while the body travels
  function mods(P) { const k = 1 - P.gt.y, M = P.mods; M.stepAllowed *= k; M.liftAllowed *= k; M.peelAllowed *= k; }
  // before stance(): the idle wander of the stance place fades out; remember the pelvis targets the words wrote
  const _pre = new Float32Array(3);
  function preStance(P) {
    const G = P.gt, Tr = P.travel, T = P.T;
    if (G.state !== ST_OFF && G.state !== ST_PREP) {
      const k = 1 - G.w;
      Tr.x = G.tr0x * k; Tr.z = G.tr0z * k; Tr.f = G.tr0f * k; Tr.tx = Tr.x; Tr.tz = Tr.z; Tr.tf = Tr.f;
    }
    else if (G.state === ST_OFF && W.on && G.moved) {
      // after a journey the stance place's own wander keeps clear of walls and boxes (it moves only when it would not)
      const c = Math.cos(G.h), sn = Math.sin(G.h), wx = G.ox + Tr.tx * c + Tr.tz * sn, wz = G.oz - Tr.tx * sn + Tr.tz * c;
      const q = clampFree(wx, wz, STAND_M - 0.02);
      if (Math.abs(q.x - wx) > 1e-9 || Math.abs(q.z - wz) > 1e-9) { const X = q.x - G.ox, Z = q.z - G.oz; Tr.tx = X * c - Z * sn; Tr.tz = X * sn + Z * c; }
    }
    _pre[0] = T[PX]; _pre[1] = T[PY]; _pre[2] = T[PZ];
    if (G.state >= ST_GO) { P.st.feet[0].lift = 0; P.st.feet[1].lift = 0; } // the gait moves the weight itself
  }
  // after stance(): the stance's own pelvis placement fades as the gait takes over (the words keep part of theirs)
  function postStance(P) {
    const G = P.gt, T = P.T, w = G.w;
    if (w <= 0) return;
    const kw = 1 - 0.5 * w;
    T[PX] = _pre[0] * kw + (T[PX] - _pre[0]) * (1 - w);
    T[PZ] = _pre[2] * kw + (T[PZ] - _pre[2]) * (1 - w);
    T[PY] = _pre[1] + (T[PY] - _pre[1]) * (1 - w);
  }
  // after the springs: pelvis bob, sway, rotation and list, the thorax turning against the pelvis, the head steady,
  // the lean, the arm swing
  const TW = [0.08, 0.1, 0.14, 0.2, 0.23, 0.25];
  function post(P) {
    const G = P.gt, C = P.C, sp = G.sp, w = G.w;
    if (w <= 0 || G.state === ST_OFF || G.state === ST_PREP) return;
    const ph = G.ph, b = G.beta, av = clamp(G.av, 0, 1), wm = G.wm;
    const stepping = G.state === ST_GO || !(G.feet[0].final && G.feet[1].final);
    if (P.dt > 0) G.osc += ((stepping ? 1 : 0) - G.osc) * (1 - Math.exp(-P.dt / 0.25));
    const o = w * G.osc;
    // pelvis height: from the leg geometry at midstance and at contact; the bob passes through both
    const kMid = 12 + (sp.kMid - 12) * av, yM = ANK_Y + legLen(kMid) - wm.drop;
    const vl = G.v, fwd = fwdAt(G, vl), pc = pcNow(G), lat = latAt(G, vl);
    const a = stanceAnkle(0, 0, fwd, 0, pc), dz = a.z, dx = HIP_X - (lat + FG[0].afb[0]);
    const kS = 12 + (sp.kStr - 12) * av, Lr = legLen(kS);
    const yS = a.y + Math.sqrt(Math.max(0.05, Lr * Lr - dz * dz - dx * dx)) - wm.drop;
    let yC = Math.min(yS, yM + 0.05);
    if (b >= 0.5) yC = Math.min(yC, yM - 0.004 * av);
    const den = 1 - Math.cos(TAU * b);
    const g = (1 - Math.cos(2 * TAU * (ph - b / 2))) / (den > 1e-3 ? den : 1e-3);
    let y = yM + (yC - yM) * g * (b >= 0.5 ? wm.bob : 1);
    y -= 0.012 * wm.groove * av * Math.pow(Math.max(0, Math.cos(2 * TAU * (ph - 0.06))), 3); // groove: a bounce on each step
    C[PY] += o * (y - STAND_Y);
    // sway toward the stance foot (peaks at midstance), rotation, list
    const swA = Math.max(sp.swayK * lat, sp.sway * av) * (b >= 0.5 ? 1 : 0.6);
    C[PX] += o * swA * Math.cos(TAU * (ph - b / 2));
    const rot = -sp.prot * av * Math.cos(TAU * ph), list = -sp.list * Math.sqrt(av) * Math.cos(TAU * (ph - b / 2 + 0.05));
    C[T3(0, 2)] += o * rot; C[T3(0, 1)] += o * list;
    // the spine: the lumbar keeps the chest level against the list, the thorax turns against the pelvis, the head stays
    const thor = sp.thor * av * Math.cos(TAU * (ph - 0.02));
    for (let i = 1; i <= 6; i++) { C[T3(i, 2)] += o * (thor - rot) * TW[i - 1]; if (i <= 3) C[T3(i, 1)] -= o * list * 0.33; }
    C[T3(7, 2)] -= o * thor * 0.3; C[T3(8, 2)] -= o * thor * 0.3; C[T3(9, 2)] -= o * thor * 0.4;
    // lean: forward with speed and while speeding up, into a turn
    const lean = sp.lean * av + (G.state === ST_GO ? 2.5 * clamp((G.sd - G.v) / 2, -0.5, 0.6) : 0);
    C[T3(0, 0)] += o * lean * 0.35; for (let i = 1; i <= 3; i++) C[T3(i, 0)] += o * lean * 0.2;
    C[T3(8, 0)] -= o * lean * 0.25; C[T3(9, 0)] -= o * lean * 0.3;
    const turn = clamp(0.5 * Math.atan(G.v * G.om / 9.81) * R2D, -7, 7);
    for (let i = 1; i <= 6; i++) C[T3(i, 1)] += o * turn / 6;
    // strut: the chest lifted, the shoulders back, the chin level
    if (sp.chest > 0.01) { const k = o * sp.chest; for (let i = 4; i <= 6; i++) C[T3(i, 0)] -= k * 2.2; C[T3(9, 0)] += k * 2.4; C[ac(0, A.CLF)] -= k * 5; C[ac(1, A.CLF)] -= k * 5; }
    // both legs stay within reach: the hip never rises above what the planted feet (and a foot about to land) allow,
    // eased in so the knees never snap straight
    {
      const c = Math.cos(G.h), sn = Math.sin(G.h), tw = C[T3(0, 2)] * D2R, ls = C[T3(0, 1)] * D2R;
      let red = 0;
      for (let s = 0; s < 2; s++) {
        const F = G.feet[s], wS = F.st === F_ST ? 1 : Math.max(smoothstep(0.6, 1, F.u), 1 - smoothstep(0, 0.3, F.u));
        if (wS <= 0) continue;
        const dx = F.ax - G.ox, dz = F.az - G.oz, ax = dx * c - dz * sn, az = dx * sn + dz * c;
        const hx = C[PX] + SG[s] * HIP_X * Math.cos(tw), hz = C[PZ] - SG[s] * HIP_X * Math.sin(tw);
        const hy = PEL_Y + C[PY] + HIP_DY - SG[s] * HIP_X * Math.sin(ls);
        const h2 = (hx - ax) * (hx - ax) + (hz - az) * (hz - az);
        const ex = hy - (F.ay + Math.sqrt(Math.max(0.01, REACH * REACH - h2)));
        const r = wS * 0.006 * Math.log(1 + Math.exp(Math.min(40, ex / 0.006)));
        if (r > red) red = r;
      }
      C[PY] -= red; G.reach = red;
    }
    // arms: against the legs (the left arm forward with the right foot), less when the words are using the arms. The
    // swing turns the arm about the shoulder's side axis, so a hanging arm and a lifted arm both swing forward and back.
    const cA = Math.cos(TAU * (ph - 0.05));
    for (let s = 0; s < 2; s++) {
      const oE = ac(s, A.UEL), oZ = ac(s, A.UAZ), oF = ac(s, A.EF), sg = s === 0 ? -1 : 1;
      const k = o * (1 - 0.88 * smoothstep(32, 77, C[oE]));
      if (k < 1e-4) continue;
      // arms the words leave free settle toward a loose hang while the body travels (a little out and forward), so
      // the swing passes the body's sides instead of reaching ahead
      const rlx = 0.85 * k * av * (1 - wm.arms);
      if (rlx > 1e-4) {
        const e0 = C[oE] * D2R, z0 = C[oZ] * D2R, s0 = Math.sin(e0);
        let lx = s0 * Math.cos(z0), fz = s0 * Math.sin(z0), dn = Math.cos(e0);
        lx += (0.15 - lx) * rlx; fz += (0.06 - fz) * rlx; dn += (0.987 - dn) * rlx;
        const n = Math.hypot(lx, fz, dn); C[oE] = Math.acos(clamp(dn / n, -1, 1)) * R2D; C[oZ] = Math.atan2(fz, lx) * R2D;
      }
      // the swing reaches a little further back than forward
      const th = sp.arm * Math.pow(av, 0.8) * (sg * cA - 0.3) * D2R * k, fw = 0.5 + 0.5 * sg * cA; // fw: 1 with the arm forward
      const e = C[oE] * D2R, z = C[oZ] * D2R, se = Math.sin(e);
      const dxA = SG[s] * se * Math.cos(z), dyA0 = -Math.cos(e), dzA0 = se * Math.sin(z);
      const ct = Math.cos(th), st = Math.sin(th);
      let dyA = dyA0 * ct + dzA0 * st, dzA = -dyA0 * st + dzA0 * ct; // forward is +th
      // a hanging arm swings a little out from the side, so the hand passes the hip instead of brushing it
      let lat = SG[s] * dxA;
      const lMin = Math.sin((4 + 5 * av) * D2R) * k, gl = lMin - lat;
      if (gl > -0.08) {
        lat += 0.02 * Math.log(1 + Math.exp(gl / 0.02));
        const n = Math.hypot(lat, dyA, dzA); lat /= n; dyA /= n; dzA /= n;
      }
      const el = Math.acos(clamp(-dyA, -1, 1)) * R2D;
      C[oE] = el;
      C[oZ] += (Math.atan2(dzA, lat) * R2D + sp.armAz * k * (fw - 0.5) - C[oZ]) * smoothstep(2, 10, el);
      const base = sp.elb * av, gap = base - C[oF];
      // the elbow is bent at least to the style's angle (an elbow the words already bend keeps its own), then swings
      C[oF] += k * (0.5 * (gap + Math.sqrt(gap * gap + 25)) + sp.elbSw * av * (fw - 0.5));
      C[ac(s, A.WF)] += k * 4 * av * Math.cos(TAU * (ph - 0.15)) * sg;
    }
  }
  // the feet the gait owns, into the stance outputs (body frame) for the rig
  function feet(P) {
    const G = P.gt, own = active(G);
    const c = Math.cos(G.h), sn = Math.sin(G.h);
    for (let s = 0; s < 2; s++) {
      const o = P.st.feet[s], F = G.feet[s], f = P.feet[s];
      if (!own) {
        o.direct = false;
        // handing the feet over (before the first step, after the last): the words' own foot shaping fades with y
        if (G.y > 0) { const k = 1 - G.y; o.inv *= k; o.knee *= k; o.toe = o.peel + (o.toe - o.peel) * k; }
        continue;
      }
      const dx = F.ax - G.ox, dz = F.az - G.oz;
      o.direct = true;
      o.ax = dx * c - dz * sn; o.az = dx * sn + dz * c; o.ay = F.ay;
      o.yaw = (F.fyaw - G.h) * R2D; o.pitch = F.pitch; o.inv = 0; o.air = F.air; o.lift = F.lift; o.toe = F.toe; o.knee = 0;
      o.peel = Math.max(0, F.pitch); o.liftFwd = 0; o.point = 0;
      f.step.on = false; f.px = 0;
    }
    if (own) P.stepping = false;
  }
  // the body frame onto the root bone, relative to the figure's own placement
  function root(P) {
    const G = P.gt, b0 = P.b && P.b[0];
    if (!b0 || !G.moved) return;
    const dx = G.ox - G.hx, dz = G.oz - G.hz, c = Math.cos(G.hh), sn = Math.sin(G.hh);
    b0.position.set(dx * c - dz * sn, 0, dx * sn + dz * c);
    const hy = (G.h - G.hh) * 0.5; b0.quaternion.set(0, Math.sin(hy), 0, Math.cos(hy));
  }
  // a body-frame point into the figure's local space, and back
  function bodyToLocal(P, v) {
    const G = P.gt; if (!G || !G.moved) return v;
    const wx = toWorldX(G, v.x, v.z), wz = toWorldZ(G, v.x, v.z), dx = wx - G.hx, dz = wz - G.hz, c = Math.cos(G.hh), sn = Math.sin(G.hh);
    v.x = dx * c - dz * sn; v.z = dx * sn + dz * c; return v;
  }
  function localToBody(P, v) {
    const G = P.gt; if (!G || !G.moved) return v;
    const c0 = Math.cos(G.hh), s0 = Math.sin(G.hh), wx = G.hx + v.x * c0 + v.z * s0, wz = G.hz - v.x * s0 + v.z * c0;
    const dx = wx - G.ox, dz = wz - G.oz, c = Math.cos(G.h), sn = Math.sin(G.h);
    v.x = dx * c - dz * sn; v.z = dx * sn + dz * c; return v;
  }
  // where the eyes go while traveling: ahead along the way (body frame), with a weight
  const _look = { x: 0, y: 1.5, z: 4, w: 0 };
  function lookAhead(P) {
    const G = P.gt; _look.w = 0;
    if (!G || G.w <= 0 || !active(G)) return _look;
    const e = clamp(wrapA(G.hd - G.h), -1.1, 1.1);
    _look.x = Math.sin(e) * 4; _look.z = Math.cos(e) * 4; _look.y = 1.45 - 0.15 * G.sp.run; _look.w = G.w * (G.state === ST_GO ? 0.6 : 0.3);
    return _look;
  }
  function debug(P) {
    const G = P.gt; if (!G) return null;
    return { state: G.state, mode: G.mode, w: G.w, y: G.y, ph: G.ph, beta: G.beta, f: G.f, v: G.v, av: G.av, gh: G.gh, h: G.h, gx: G.gx, gz: G.gz,
      feet: G.feet.map(F => ({ st: F.st, sig: F.sig, u: F.u, final: F.final, pitch: F.pitch, bx: F.bx, bz: F.bz })) };
  }

  return { dirty, setWorld, ensure, walkTo, steer, setWander, comeBack, setGait, reset, reseed, getTravel, begin, mods, preStance, postStance, post, feet, root,
    bodyToLocal, localToBody, lookAhead, pelvisWorld, clampFree, debug, W, STY };
}
