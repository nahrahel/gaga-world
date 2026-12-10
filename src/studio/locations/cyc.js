// cyc.js: white cyclorama. A round infinity cove (floor curving seamlessly into the wall), one large soft key light
// that circles the dancer, a fill opposite, and nothing else. The clearest place to study shape.
import { ensureShadowPatch, aimShadowLight, bakeEnv, ensembleAround, skyEnv, skyUniforms } from './common.js';

const R = 13, COVE = 4.2, H = 15;
const QUALITY = { high: 4096, medium: 2048, low: 1024 };
const DEG = Math.PI / 180;

export function buildCyc(ctx) {
  const { THREE, renderer, scene, root, keep, add, tex, L } = ctx;
  const V3 = THREE.Vector3;

  // lathe profile: floor, quarter-circle cove, wall, then a plain white ceiling
  const prof = [];
  for (let i = 0; i <= 10; i++) prof.push(new THREE.Vector2(((R - COVE) * i) / 10, 0));
  for (let i = 1; i <= 24; i++) { const a = -Math.PI / 2 + (i / 24) * (Math.PI / 2); prof.push(new THREE.Vector2(R - COVE + COVE * Math.cos(a), COVE + COVE * Math.sin(a))); }
  for (let i = 1; i <= 6; i++) prof.push(new THREE.Vector2(R, COVE + ((H - COVE) * i) / 6));
  for (let i = 1; i <= 8; i++) prof.push(new THREE.Vector2(R * (1 - i / 8), H));
  const geo = new THREE.LatheGeometry(prof, 120);
  // tonal falloff painted into vertex colors: bright where the key lands, softly darker toward the far wall and top
  {
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i)), y = p.getY(i);
      const v = 1.0 - 0.1 * Math.min(1, Math.max(0, (r - 3) / (R - 3))) - 0.18 * Math.min(1, y / 9);
      col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 0.995;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const mat = keep(new THREE.MeshStandardMaterial({ color: L(0.55, 0.55, 0.548), vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.BackSide, envMapIntensity: 0.4 }));
  const room = add(geo, mat, { cast: false, receive: true, name: 'cyc' });
  room.userData.noAO = false;

  // soft contact shadow under the feet (a radial gradient decal), so the body sits on the white
  {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const mat = keep(new THREE.MeshBasicMaterial({ map: tex(c, { repeat: false }), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const g = new THREE.PlaneGeometry(1.5, 1.1); g.rotateX(-Math.PI / 2);
    const m = add(g, mat, { cast: false, receive: false, pos: [-1.0, 0.004, -1.35], name: 'contact' }); m.renderOrder = 1; m.userData.noAO = true;
  }
  // lights ---------------------------------------------------------------
  const center = new V3(-1.0, 1.0, -1.35);
  const key = new THREE.DirectionalLight(L(1.0, 0.985, 0.96), 9);
  key.name = 'key'; key.castShadow = true;
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 11; key.shadow.intensity = 0.62;
  const fill = new THREE.DirectionalLight(L(0.96, 0.98, 1.0), 3.0);
  fill.name = 'fill';
  const hemi = new THREE.HemisphereLight(L(0.95, 0.96, 1.0), L(0.8, 0.8, 0.78), 0.6);
  root.add(key, key.target, fill, fill.target, hemi);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const softShadows = ensureShadowPatch(THREE);

  const keyDir = new V3();
  let light = 0.37;
  function aim(l) {
    const az = (-150 + 300 * l) * DEG, el = 42 * DEG;
    keyDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    aimShadowLight(THREE, key, center, keyDir);
    const fd = new V3(-keyDir.x, 0.45, -keyDir.z).normalize();
    fill.position.copy(center).addScaledVector(fd, 10); fill.target.position.copy(center);
    fill.target.updateMatrixWorld(); fill.updateMatrixWorld();
  }
  aim(light);

  // environment: a bright, even white room with a big softbox where the key stands
  const U = skyUniforms(THREE, { zenith: [0.5, 0.51, 0.52], horizon: [0.62, 0.62, 0.62], ground: [0.55, 0.55, 0.54], sun: [1, 1, 1], sunSize: 0.00001, sunPower: 0, hazeH: 0.4 });
  let envRT = null;
  function bake() {
    const rt = bakeEnv(THREE, renderer, skyEnv(THREE, U, (env) => {
      const g = new THREE.PlaneGeometry(7, 7), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: L(1.8), side: THREE.DoubleSide }));
      m.position.copy(keyDir).multiplyScalar(8); m.lookAt(0, 0, 0); env.add(m);
    }), { sigma: 0.035 });
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture;
  }
  bake();
  scene.environmentIntensity = 0.8;
  scene.background = L(0.8);
  let rebake = null;
  const spot = new V3(-1.0, 0, -1.35);
  return {
    bounds: { minX: -8, maxX: 8, minZ: -8, maxZ: 8 }, ceilingY: 10,
    soloistSpot: spot, participantSpot: new V3(0.65, 0, 0.1),
    obstacles: [], ensembleSpots: ensembleAround(THREE, spot),
    sunDirection: keyDir, sun: key, hemi, softShadows,
    tone: 'light', figureMaterial: 'charcoal', ambience: 'room',
    grade: { saturation: 0.06, grain: 0.028, vignette: 0.16, exposure: 1.0, contrast: 0.1, tone: 'aces', bloom: 0.03, bloomThreshold: 1.6, bloomRadius: 0.4, pivot: 0.62, gamma: 1.42, lift: 0.01 },
    lightDefault: 0.37, light: 0.37,
    setQuality(level) {
      const s = QUALITY[level] || QUALITY.high;
      if (key.shadow.mapSize.x !== s) { key.shadow.mapSize.set(s, s); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    },
    setLight(v) {
      light = v; aim(v);
      clearTimeout(rebake); rebake = setTimeout(() => { rebake = null; bake(); }, 250);
    },
    update() {},
    dispose() { clearTimeout(rebake); if (envRT) envRT.dispose(); envRT = null; },
  };
}
