// travel.js: the body as a graph of joints, for movement that travels from one place to the next. OWNER: motion builder.
// Used by oba (a wandering ripple), rope (hand to hand across the back), engines (initiation from far places) and the
// click impulse. A node is a joint region; the travel time between two nodes is the shortest path through the body.
// Each node turns a 3-part push (a: side, b: lift or bend, c: turn) into channel targets.
import { TR, PX, PY, A, L, ac, lc, WS, SG } from './rig.js';
import { BONES, BONE_INDEX } from '../skeleton.js';
import { clamp } from './noise.js';

export const NODES = ['pelvis', 'spine01', 'spine02', 'spine03', 'spine04', 'spine05', 'spine06', 'neck01', 'neck02', 'head',
  'clav_L', 'upper_L', 'fore_L', 'hand_L', 'fing_L', 'clav_R', 'upper_R', 'fore_R', 'hand_R', 'fing_R',
  'thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R'];
export const NN = NODES.length;
export const NI = Object.fromEntries(NODES.map((n, i) => [n, i]));
// kind per node: 0 trunk (index = trunk segment), 1 clavicle, 2 upper arm, 3 forearm, 4 hand, 5 fingers, 6 thigh, 7 shin, 8 foot
export const KIND = NODES.map((n, i) => (i < 10 ? 0 : n.startsWith('clav') ? 1 : n.startsWith('upper') ? 2 : n.startsWith('fore') ? 3 : n.startsWith('hand') ? 4 : n.startsWith('fing') ? 5 : n.startsWith('thigh') ? 6 : n.startsWith('shin') ? 7 : 8));
export const SIDE = NODES.map(n => (n.endsWith('_R') ? 1 : 0));
export const DISTAL = NODES.map(n => /^(fing|hand|head|foot)/.test(n));

// connections and their travel times (s): short steps along the spine, longer ones along the limbs
const EDGES = [
  [0, 1, 0.08], [1, 2, 0.07], [2, 3, 0.07], [3, 4, 0.07], [4, 5, 0.07], [5, 6, 0.07], [6, 7, 0.08], [7, 8, 0.07], [8, 9, 0.08],
  [6, 10, 0.1], [10, 11, 0.11], [11, 12, 0.12], [12, 13, 0.11], [13, 14, 0.08],
  [6, 15, 0.1], [15, 16, 0.11], [16, 17, 0.12], [17, 18, 0.11], [18, 19, 0.08],
  [0, 20, 0.1], [20, 21, 0.13], [21, 22, 0.12], [0, 23, 0.1], [23, 24, 0.13], [24, 25, 0.12]];
export const NEIGH = NODES.map(() => []);
for (const [a, b] of EDGES) { NEIGH[a].push(b); NEIGH[b].push(a); }
export const EDGE_T = new Float32Array(NN * NN);
for (const [a, b, t] of EDGES) { EDGE_T[a * NN + b] = t; EDGE_T[b * NN + a] = t; }
// all-pairs travel time (Floyd-Warshall on 26 nodes, once at load)
export const DIST = new Float32Array(NN * NN).fill(1e9);
for (let i = 0; i < NN; i++) DIST[i * NN + i] = 0;
for (const [a, b, t] of EDGES) { DIST[a * NN + b] = t; DIST[b * NN + a] = t; }
for (let k = 0; k < NN; k++) for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) {
  const d = DIST[i * NN + k] + DIST[k * NN + j]; if (d < DIST[i * NN + j]) DIST[i * NN + j] = d;
}
export const dist = (a, b) => DIST[a * NN + b];

// skeleton bone -> node: the bone itself or its nearest sensible ancestor (fingers -> fingers, toes -> foot, root -> pelvis)
const DIRECT = { pelvis: 0, spine01: 1, spine02: 2, spine03: 3, spine04: 4, spine05: 5, spine06: 6, neck01: 7, neck02: 8, head: 9, root: 0 };
for (const s of ['_L', '_R']) {
  DIRECT['clavicle' + s] = NI['clav' + s]; DIRECT['upperarm' + s] = NI['upper' + s]; DIRECT['forearm' + s] = NI['fore' + s]; DIRECT['hand' + s] = NI['hand' + s];
  DIRECT['thigh' + s] = NI['thigh' + s]; DIRECT['shin' + s] = NI['shin' + s]; DIRECT['foot' + s] = NI['foot' + s]; DIRECT['toes' + s] = NI['foot' + s];
}
export function nodeOfBone(name) {
  if (typeof name !== 'string') return 0;
  if (name in DIRECT) return DIRECT[name];
  if (/^(thumb|index|middle|ring|pinky)\d*_([LR])$/.test(name)) return NI['fing_' + name.slice(-1)];
  let i = BONE_INDEX[name];
  if (i !== undefined) { // walk up the parents
    for (let g = 0; g < 8 && i !== undefined; g++) { const b = BONES[i]; if (b.name in DIRECT) return DIRECT[b.name]; i = b.parent ? BONE_INDEX[b.parent] : undefined; }
    return 0;
  }
  // names from outside the skeleton (mesh pick names and the like): match by part and side
  const lo = name.toLowerCase(), side = /(_r|right|\.r)\b|_r$/.test(lo) ? '_R' : '_L';
  if (/finger|thumb|index|middle|ring|pinky/.test(lo)) return NI['fing' + side];
  if (/hand|wrist|palm/.test(lo)) return NI['hand' + side];
  if (/fore|elbow/.test(lo)) return NI['fore' + side];
  if (/arm|shoulder/.test(lo)) return NI['upper' + side];
  if (/clav/.test(lo)) return NI['clav' + side];
  if (/toe|foot|ankle|heel/.test(lo)) return NI['foot' + side];
  if (/shin|knee|calf/.test(lo)) return NI['shin' + side];
  if (/thigh|leg|hip/.test(lo)) return NI['thigh' + side];
  if (/head|face|skull/.test(lo)) return 9;
  if (/neck/.test(lo)) return 8;
  if (/chest|rib|spine|back|torso/.test(lo)) return 5;
  return 0;
}
// the bone a node is drawn at (for glow, gaze and the like)
export const NODE_BONE = NODES.map(n => n.replace(/^clav_/, 'clavicle_').replace(/^upper_/, 'upperarm_').replace(/^fore_/, 'forearm_').replace(/^fing_/, 'middle01_'));

// a traveling pulse as one joint feels it: rises over the first part of D, swings through zero into a smaller counter
// swing (follow-through, larger at the free ends), settles by about 1.65 D. Each lobe is two smootherstep halves (as
// wide as a raised cosine), so it starts and ends with zero velocity and zero acceleration: no kick at the onset.
const sms = (x) => x * x * x * (x * (6 * x - 15) + 10);
const lobe = (u) => (u <= 0 || u >= 1 ? 0 : u < 0.5 ? sms(2 * u) : sms(2 - 2 * u));
export function pulse(t, D, whip) {
  if (!(t > 0)) return 0;
  const u = t / D;
  if (u >= 1.65) return 0;
  return lobe(u) - whip * lobe(u - 0.65);
}

// node gains (deg per unit push, meters for the pelvis offsets)
const TRUNK_G = [[7, 9, 10], [2.6, 3.2, 2.4], [2.6, 3.2, 2.4], [2.6, 3.2, 2.6], [2.8, 3.2, 2.8], [2.8, 3.2, 2.8], [2.8, 3.4, 3], [3.5, 4, 5], [3.5, 4, 5], [6, 5, 10]]; // [flex, side, twist]
// Apply a push (a side, b lift or bend, c turn) of size k at node n. T is the channel target vector; peel is the
// performer's peel permission (0..1). Signs: a trunk push bends toward the figure's left; an arm push lifts (b) and
// swings forward (a); a leg push bends the knee (b) and turns it out (a).
export function nodeApply(T, n, a, b, c, k, peel = 1) {
  if (!(k > 1e-5 || k < -1e-5)) return;
  a *= k; b *= k; c *= k;
  const kind = KIND[n], s = SIDE[n];
  switch (kind) {
    case 0: {
      const g = TRUNK_G[n], o = TR + 3 * n;
      T[o] -= g[0] * b; T[o + 1] += g[1] * a; T[o + 2] += g[2] * c;
      if (n === 0) { T[PX] += 0.022 * a; T[PY] -= 0.012 * Math.abs(b); }
      break;
    }
    case 1: T[ac(s, A.CLA)] += 9 * b; T[ac(s, A.CLF)] += 7 * a; break;
    case 2: T[ac(s, A.UEL)] += 30 * b; T[ac(s, A.UAZ)] += 26 * a; T[ac(s, A.UTW)] += 22 * c; break;
    case 3: T[ac(s, A.EF)] += 32 * b; T[ac(s, A.FTW)] += 40 * c; break;
    case 4: T[ac(s, A.WF)] -= 38 * b; T[ac(s, A.WA)] += 16 * a; T[ac(s, A.FTW)] += 14 * c; break;
    case 5: for (let f = 0; f < 5; f++) { T[ac(s, A.CURL + f)] += 0.28 * b * (0.7 + 0.12 * f); T[ac(s, A.SPR + f)] += 0.45 * a; } break;
    case 6: T[lc(s, L.KNEE)] += 12 * a; T[WS] += 0.35 * SG[s] * Math.abs(a); T[PX] += 0.008 * SG[s] * Math.abs(a); break;
    case 7: T[lc(s, L.KNEE)] += 5 * a; T[PY] -= 0.022 * Math.max(0, b); break;
    case 8: T[lc(s, L.PEEL)] += 0.8 * Math.max(0, b) * peel; T[lc(s, L.INV)] += 7 * a; T[lc(s, L.TOE)] += 16 * c; break;
  }
}
