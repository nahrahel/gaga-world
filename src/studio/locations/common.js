// common.js: shared plumbing for every place (utilities, shadow patch, scene context, env baking, sky shader).
// All places share ONE soft-shadow patch. THREE.ShaderChunk is global and compiled programs are cached per material
// type, so the penumbra constants cannot change per place: every PCSS light uses the same canonical shadow frustum
// (CANON) and the patch is applied once.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { mergeGeometries };

export const CANON = { frustumW: 19, depthRange: 32 };

// ---------------------------------------------------------------- small utils
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function smooth(t) { return t * t * (3 - 2 * t); }
// Periodic value noise; periods must be powers of two <= 256 so octaves tile.
export function makeNoise(seed) {
  const r = mulberry32(seed), N = 256, tab = new Float32Array(N * N);
  for (let i = 0; i < tab.length; i++) tab[i] = r();
  const n = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const a = tab[y0 * N + x0], b = tab[y0 * N + x1], c = tab[y1 * N + x0], d = tab[y1 * N + x1];
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
  n.fbm = (x, y, p, oct = 4, gain = 0.5) => {
    let s = 0, amp = 1, norm = 0, f = 1;
    for (let o = 0; o < oct; o++) { s += amp * n(x * f, y * f, Math.min(256, p * f)); norm += amp; amp *= gain; f *= 2; }
    return s / norm;
  };
  return n;
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function fillNoise(ctx, w, h, fn) {
  const img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y), i = (y * w + x) * 4;
    const r = Array.isArray(v) ? v : [v, v, v];
    d[i] = Math.max(0, Math.min(255, r[0] * 255)); d[i + 1] = Math.max(0, Math.min(255, r[1] * 255));
    d[i + 2] = Math.max(0, Math.min(255, r[2] * 255)); d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
// UVs in meters from position + dominant normal axis (consistent texel density on any box/plane).
export function worldUV(geo, offset = [0, 0, 0]) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + offset[0], y = p.getY(i) + offset[1], z = p.getZ(i) + offset[2];
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else if (ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
  }
  geo.setAttribute('uv', new p.constructor(uv, 2));
  return geo;
}

// ---------------------------------------------------------------- soft sun shadows (PCSS with receiver-plane bias)
let ORIGINAL_SHADOW_CHUNK = null, PATCHED = null;
function patchShadowChunk(THREE, frustumW, depthRange) {
  const SC = THREE.ShaderChunk;
  if (ORIGINAL_SHADOW_CHUNK === null) ORIGINAL_SHADOW_CHUNK = SC.shadowmap_pars_fragment;
  const src = ORIGINAL_SHADOW_CHUNK;
  const start = src.indexOf('float getShadow(');
  const endMarker = 'return mix( 1.0, shadow, shadowIntensity );';
  const end = src.indexOf(endMarker, start);
  if (start < 0 || end < 0) return false;
  const close = src.indexOf('}', end + endMarker.length);
  const original = src.slice(start, close + 1);
  const f = (v) => v.toFixed(8);
  const penScale = depthRange * Math.tan(0.0047 * 1.15) / frustumW;
  const mine = /* glsl */`
#define GAGA_PEN_SCALE ${f(penScale)}
#define GAGA_MAX_PEN ${f(0.055 / frustumW)}
#define GAGA_SLOPE_EPS ${f(0.012 / depthRange)}
const vec2 gagaDisk[ 16 ] = vec2[ 16 ](
  vec2( -0.94201624, -0.39906216 ), vec2( 0.94558609, -0.76890725 ), vec2( -0.09418410, -0.92938870 ), vec2( 0.34495938, 0.29387760 ),
  vec2( -0.91588581, 0.45771432 ), vec2( -0.81544232, -0.87912464 ), vec2( -0.38277543, 0.27676845 ), vec2( 0.97484398, 0.75648379 ),
  vec2( 0.44323325, -0.97511554 ), vec2( 0.53742981, -0.47373420 ), vec2( -0.26496911, -0.41893023 ), vec2( 0.79197514, 0.19090188 ),
  vec2( -0.24188840, 0.99706507 ), vec2( -0.81409955, 0.91437590 ), vec2( 0.19984126, 0.78641367 ), vec2( 0.14383161, -0.14100790 ) );
float gagaIGN( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  vec3 c = shadowCoord.xyz / shadowCoord.w;
  c.z += shadowBias;
  vec3 ddx = dFdx( c ), ddy = dFdy( c );
  float det = ddx.x * ddy.y - ddx.y * ddy.x;
  vec2 grad = abs( det ) > 1e-14 ? vec2( ddy.y * ddx.z - ddx.y * ddy.z, ddx.x * ddy.z - ddy.x * ddx.z ) / det : vec2( 0.0 );
  grad = clamp( grad, vec2( -6.0 ), vec2( 6.0 ) );
  if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
  float texel = 1.0 / shadowMapSize.x;
  // Fixed rotation (no per-pixel noise): per-pixel random rotation read as a halftone stipple on the body.
  mat2 R = mat2( 1.0, 0.0, 0.0, 1.0 );
  float bSum = 0.0, bN = 0.0;
  for ( int i = 0; i < 12; i ++ ) {
    vec2 o = ( i == 0 ) ? vec2( 0.0 ) : R * gagaDisk[ i ] * GAGA_MAX_PEN;
    float d = unpackRGBAToDepth( texture2D( shadowMap, c.xy + o ) );
    if ( d < c.z + dot( grad, o ) - GAGA_SLOPE_EPS ) { bSum += d; bN += 1.0; }
  }
  if ( bN < 0.5 ) return 1.0;
  float zb = bSum / bN;
  float pen = clamp( ( c.z - zb ) * GAGA_PEN_SCALE, texel * max( shadowRadius, 0.75 ), GAGA_MAX_PEN );
  // 32-sample Vogel spiral: smooth penumbra without noise.
  float s = 0.0;
  for ( int i = 0; i < 32; i ++ ) {
    float r = sqrt( ( float( i ) + 0.5 ) / 32.0 ), th = float( i ) * 2.39996323;
    vec2 o = vec2( cos( th ), sin( th ) ) * r * pen;
    s += step( c.z + dot( grad, o ), unpackRGBAToDepth( texture2D( shadowMap, c.xy + o ) ) );
  }
  return mix( 1.0, s / 32.0, shadowIntensity );
}`;
  SC.shadowmap_pars_fragment = src.slice(0, start) +
    `#if defined( SHADOWMAP_TYPE_PCF_SOFT )\n${mine}\n#else\n${original}\n#endif\n` + src.slice(close + 1);
  return true;
}


// Applies the soft-shadow patch once; returns true when PCSS is active.
export function ensureShadowPatch(THREE) {
  if (PATCHED === null) PATCHED = /[?&]pcss=0/.test(location.search) ? false : patchShadowChunk(THREE, CANON.frustumW, CANON.depthRange);
  return PATCHED;
}

// Point a directional light at `target` from direction `dirToLight`, with the canonical shadow frustum.
export function aimShadowLight(THREE, light, target, dirToLight, { size = CANON.frustumW, depth = CANON.depthRange } = {}) {
  light.target.position.copy(target);
  light.position.copy(target).addScaledVector(dirToLight, depth / 2);
  light.target.updateMatrixWorld(); light.updateMatrixWorld();
  const cam = light.shadow.camera;
  cam.left = -size / 2; cam.right = size / 2; cam.bottom = -size / 2; cam.top = size / 2;
  cam.near = 0.05; cam.far = depth;
  cam.updateProjectionMatrix();
}

export const lin = (THREE, v, g = v, b = v) => new THREE.Color().setRGB(v, g, b);

// Shared scene context: root group, tracked disposables, mesh helpers, final teardown.
export function createContext(THREE, { renderer, scene, quality }) {
  const root = new THREE.Group(); root.name = 'studio-place';
  scene.add(root);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const L = (v, g, b) => lin(THREE, v, g, b);
  const add = (geo, mat, { cast = true, receive = true, name, pos, parent = root } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = receive; if (name) m.name = name;
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    parent.add(m); keep(geo);
    return m;
  };
  const boxMM = (x0, y0, z0, x1, y1, z1, mat, opts) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    worldUV(g, c);
    return add(g, mat, { ...opts, pos: c });
  };
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
  const tex = (c, { srgb = false, repeat = true } = {}) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    return keep(t);
  };
  const disposeMat = (m) => {
    if (!m) return;
    for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) u.value.dispose();
    m.dispose();
  };
  function dispose() {
    root.traverse((o) => {
      if (o.isLight && o.dispose) o.dispose();
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(disposeMat);
      if (o.customDepthMaterial) disposeMat(o.customDepthMaterial);
    });
    disposables.forEach((d) => { if (d.isMaterial) disposeMat(d); else if (d.dispose) d.dispose(); });
    disposables.length = 0;
    scene.remove(root);
  }
  return { THREE, renderer, scene, quality, root, keep, add, boxMM, tex, L, dispose, disposeMat };
}

// Prefiltered environment from a small radiance scene. build(envScene) adds meshes; they are disposed afterwards.
export function bakeEnv(THREE, renderer, build, { sigma = 0.035, near = 0.05, far = 60 } = {}) {
  const env = new THREE.Scene();
  build(env);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, sigma, near, far);
  pm.dispose();
  env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return rt;
}

// ---------------------------------------------------------------- sky shader (dome, env bake and sea reflection share it)
export const SKY_GLSL = /* glsl */`
uniform vec3 uZenith, uHorizon, uGround, uSunDir, uSunColor;
uniform float uSunSize, uSunPower, uHazeH;
vec3 gagaSky( vec3 d ) {
  float h = d.y;
  float t = pow( clamp( h, 0.0, 1.0 ), 0.55 );
  vec3 c = mix( uHorizon, uZenith, t );
  float ha = exp( -max( h, 0.0 ) / max( uHazeH, 1e-3 ) );
  c = mix( c, uHorizon * 1.08, ha * 0.5 );
  c = mix( c, uGround, smoothstep( 0.0, -0.18, h ) );
  float mu = max( dot( d, uSunDir ), 0.0 );
  c += uSunColor * ( pow( mu, 6.0 ) * 0.22 + pow( mu, 60.0 ) * 0.7 );
  c += uSunColor * uSunPower * smoothstep( 1.0 - uSunSize, 1.0 - uSunSize * 0.3, mu );
  return c;
}
`;
export function skyUniforms(THREE, o) {
  return {
    uZenith: { value: new THREE.Color().setRGB(...o.zenith) }, uHorizon: { value: new THREE.Color().setRGB(...o.horizon) },
    uGround: { value: new THREE.Color().setRGB(...(o.ground || o.horizon)) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color().setRGB(...o.sun) }, uSunSize: { value: o.sunSize ?? 0.0006 }, uSunPower: { value: o.sunPower ?? 30 },
    uHazeH: { value: o.hazeH ?? 0.18 },
  };
}
// Never-clipped sky dome (depth pinned to the far plane, no depth write).
export function makeSkyDome(THREE, uniforms) {
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4( position * 100.0 + cameraPosition, 1.0 ); gl_Position = p.xyww; }`,
    fragmentShader: `${SKY_GLSL}\nvarying vec3 vDir; void main() { gl_FragColor = vec4( gagaSky( normalize( vDir ) ), 1.0 ); }`.replace(/\\n/g, '\n'),
  });
  const geo = new THREE.SphereGeometry(1, 32, 20);
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -100; m.name = 'sky';
  m.castShadow = false; m.receiveShadow = false;
  return m;
}
// Environment scene made of the same sky (for IBL).
export function skyEnv(THREE, uniforms, extra) {
  return (env) => {
    const mat = new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `${SKY_GLSL}\nvarying vec3 vDir; void main() { gl_FragColor = vec4( gagaSky( normalize( vDir ) ), 1.0 ); }`.replace(/\\n/g, '\n'),
    });
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat));
    if (extra) extra(env);
  };
}

// 5 class spots flanking the soloist (60..150 degrees either side of its facing), staggered depths, each facing the soloist.
const ENSEMBLE_ARC = [[-72, 2.6], [-112, 3.2], [-148, 2.5], [76, 3.0], [124, 3.4]];
export function ensembleAround(THREE, spot, fix) {
  return ENSEMBLE_ARC.map(([deg, r]) => {
    const a = (deg * Math.PI) / 180;
    const pos = new THREE.Vector3(spot.x + Math.sin(a) * r, 0, spot.z + Math.cos(a) * r);
    if (fix) fix(pos);
    return { pos, facing: Math.atan2(spot.x - pos.x, spot.z - pos.z) };
  });
}
