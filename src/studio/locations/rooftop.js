// rooftop.js: concrete deck with expansion joints, a low parapet, a few rooftop objects (vents, a unit, a water tank on
// legs), a city in three layers of boxes fading into haze, a big gradient sky and a low sun with long shadows.
// setLight = sun height: 0 near the horizon, 1 higher in the sky.
import { mulberry32, makeNoise, canvas, fillNoise, mergeGeometries, worldUV, ensureShadowPatch, aimShadowLight, bakeEnv, ensembleAround, skyUniforms, skyEnv, makeSkyDome } from './common.js';

const QUALITY = { high: 4096, medium: 2048, low: 1024 };
const DEG = Math.PI / 180;
const HALF = 12; // deck half size
const AZ = 232 * DEG; // sun azimuth (from +Z toward +X): behind and to the left of the default view

export function buildRooftop(ctx) {
  const { THREE, renderer, scene, root, keep, add, boxMM, tex, L } = ctx;
  const V3 = THREE.Vector3;
  const spot = new V3(-1.0, 0, -1.35);

  const sky = skyUniforms(THREE, { zenith: [0.2, 0.24, 0.32], horizon: [1.0, 0.92, 0.82], ground: [0.22, 0.21, 0.2], sun: [3.2, 2.5, 1.7], sunSize: 0.0009, sunPower: 24, hazeH: 0.22 });
  const fog = new THREE.Fog(new THREE.Color(), 25, 190);
  scene.fog = fog;

  // deck concrete -------------------------------------------------------
  {
    const S = 1024, n = makeNoise(31), r = mulberry32(8), c = canvas(S, S), ctx2 = c.getContext('2d');
    const rc = canvas(S / 2, S / 2);
    fillNoise(ctx2, S, S, (x, y) => {
      const big = n.fbm(x / 160, y / 160, 8, 4, 0.55) - 0.5, mid = n.fbm(x / 28, y / 28, 32, 4, 0.55) - 0.5, fine = n(x / 2, y / 2, 256) - 0.5;
      const v = 0.5 + big * 0.2 + mid * 0.13 + fine * 0.06;
      return [v * 1.0, v * 0.995, v * 0.985];
    });
    fillNoise(rc.getContext('2d'), S / 2, S / 2, (x, y) => { const v = 0.82 + (n.fbm(x / 40 + 5, y / 40, 16, 3) - 0.5) * 0.3; return [v, v, v]; });
    // expansion joints every 3 m (24 m across) and a few tar-filled cracks and stains
    const ppm = S / (HALF * 2);
    ctx2.lineCap = 'round';
    for (let i = 0; i <= 8; i++) {
      const p = i * 3 * ppm;
      ctx2.fillStyle = 'rgba(20,20,22,0.55)'; ctx2.fillRect(p - 1.6, 0, 3.2, S); ctx2.fillRect(0, p - 1.6, S, 3.2);
      ctx2.fillStyle = 'rgba(255,255,255,0.10)'; ctx2.fillRect(p + 1.6, 0, 1.2, S); ctx2.fillRect(0, p + 1.6, S, 1.2);
    }
    for (let i = 0; i < 24; i++) {
      const x = r() * S, y = r() * S, rad = (0.2 + r() * 1.1) * ppm;
      const g = ctx2.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.6; g.addColorStop(0, dark ? 'rgba(25,25,27,0.17)' : 'rgba(235,235,230,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx2.fillStyle = g; ctx2.beginPath(); ctx2.arc(x, y, rad, 0, 7); ctx2.fill();
    }
    ctx2.strokeStyle = 'rgba(15,15,17,0.5)'; ctx2.lineWidth = 1.1;
    for (let i = 0; i < 9; i++) {
      let x = r() * S, y = r() * S; ctx2.beginPath(); ctx2.moveTo(x, y);
      for (let k = 0; k < 14; k++) { x += (r() - 0.35) * 14; y += (r() - 0.5) * 12; ctx2.lineTo(x, y); }
      ctx2.stroke();
    }
    const bump = canvas(256, 256), bn = makeNoise(41);
    fillNoise(bump.getContext('2d'), 256, 256, (x, y) => { const v = 0.5 + (bn.fbm(x / 6, y / 6, 64, 4, 0.6) - 0.5) * 1.1; return [v, v, v]; });
    const map = tex(c, { srgb: true, repeat: false }), rough = tex(rc, { repeat: false }), bt = tex(bump);
    bt.repeat.set(HALF * 2, HALF * 2);
    var deckMat = keep(new THREE.MeshStandardMaterial({ color: L(0.62), map, roughnessMap: rough, roughness: 1, bumpMap: bt, bumpScale: 0.5, metalness: 0, envMapIntensity: 0.9 }));
    const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2); g.rotateX(-Math.PI / 2);
    add(g, deckMat, { cast: false, name: 'deck' });
  }
  const concrete = keep(new THREE.MeshStandardMaterial({ color: L(0.34, 0.34, 0.335), roughness: 0.92 }));
  const capMat = keep(new THREE.MeshStandardMaterial({ color: L(0.6), roughness: 0.85 }));
  const steel = keep(new THREE.MeshStandardMaterial({ color: L(0.07, 0.07, 0.075), roughness: 0.55, metalness: 0.6 }));
  const painted = keep(new THREE.MeshStandardMaterial({ color: L(0.36, 0.36, 0.37), roughness: 0.6, metalness: 0.2 }));
  const tankMat = keep(new THREE.MeshStandardMaterial({ color: L(0.12, 0.1, 0.09), roughness: 0.85 }));
  const obstacles = [];

  // parapet: low wall all round with a lighter cap
  {
    const h = 1.05, t = 0.4, c = HALF;
    boxMM(-c - t, 0, -c - t, c + t, h, -c, concrete); boxMM(-c - t, 0, c, c + t, h, c + t, concrete);
    boxMM(-c - t, 0, -c, -c, h, c, concrete); boxMM(c, 0, -c, c + t, h, c, concrete);
    boxMM(-c - t - 0.04, h, -c - t - 0.04, c + t + 0.04, h + 0.07, -c + 0.04, capMat); boxMM(-c - t - 0.04, h, c - 0.04, c + t + 0.04, h + 0.07, c + t + 0.04, capMat);
    boxMM(-c - t - 0.04, h, -c, -c + 0.04, h + 0.07, c, capMat); boxMM(c - 0.04, h, -c, c + t + 0.04, h + 0.07, c, capMat);
  }
  // vent stacks (merged), an HVAC unit, a stair bulkhead
  {
    const parts = [];
    const pipe = (x, z, h, rad) => {
      const g = new THREE.CylinderGeometry(rad, rad, h, 18); g.translate(x, h / 2, z); parts.push(g);
      const cap = new THREE.ConeGeometry(rad * 1.7, rad * 1.1, 18, 1); cap.translate(x, h + rad * 0.55 + 0.1, z); parts.push(cap);
      const stem = new THREE.CylinderGeometry(rad * 0.18, rad * 0.18, 0.2, 8); stem.translate(x, h + 0.05, z); parts.push(stem);
      const base = new THREE.CylinderGeometry(rad * 1.25, rad * 1.35, 0.14, 18); base.translate(x, 0.07, z); parts.push(base);
    };
    pipe(-9.6, 5.4, 1.5, 0.12); pipe(-9.0, 6.6, 1.9, 0.16); pipe(-9.9, 7.5, 1.2, 0.1); pipe(5.5, -10.2, 1.7, 0.14); pipe(9.6, 8.6, 1.4, 0.12);
    const m = add(mergeGeometries(parts), painted, { name: 'vents' }); parts.forEach((g) => g.dispose());
    obstacles.push({ minX: -10.3, maxX: -8.5, minZ: 4.8, maxZ: 8 }, { minX: 5.1, maxX: 5.9, minZ: -10.6, maxZ: -9.8 }, { minX: 9.1, maxX: 10.1, minZ: 8.1, maxZ: 9.1 });
    // HVAC unit with fan grille
    boxMM(6.4, 0.25, -9.2, 9.6, 1.65, -7.2, painted);
    boxMM(6.4, 0, -9.2, 9.6, 0.25, -7.2, concrete);
    const fan = add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 28), steel, { pos: [8.0, 1.68, -8.2] });
    boxMM(6.3, 1.65, -9.3, 9.7, 1.72, -7.1, steel);
    obstacles.push({ minX: 6.3, maxX: 9.7, minZ: -9.3, maxZ: -7.1 });
    // stair bulkhead
    boxMM(8.0, 0, 4.0, 11.4, 2.9, 7.2, concrete); boxMM(7.9, 2.9, 3.9, 11.5, 3.05, 7.3, capMat); boxMM(8.0, 0, 4.9, 8.04, 2.0, 5.9, steel);
    obstacles.push({ minX: 7.9, maxX: 11.5, minZ: 3.9, maxZ: 7.3 });
  }
  // water tank on legs, back left: reads as a silhouette against the haze
  {
    const cx = -10, cz = 2, legH = 3.6, rad = 1.5, th = 3.0;
    const body = add(new THREE.CylinderGeometry(rad, rad, th, 36), tankMat, { pos: [cx, legH + th / 2, cz] });
    add(new THREE.ConeGeometry(rad * 1.06, 0.95, 36), tankMat, { pos: [cx, legH + th + 0.47, cz] });
    add(new THREE.CylinderGeometry(rad * 0.98, rad * 0.98, 0.1, 36), steel, { pos: [cx, legH - 0.04, cz] });
    for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(rad + 0.012, 0.03, 6, 48), steel, { pos: [cx, legH + 0.45 + i * 0.7, cz] }).rotation.x = Math.PI / 2;
    const legs = [];
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const g = new THREE.BoxGeometry(0.1, legH, 0.1); g.translate(cx + dx * 1.15, legH / 2, cz + dz * 1.15); legs.push(g); }
    for (let k = 0; k < 2; k++) for (const [ax, az, w, d] of [[0, -1.15, 2.3, 0.05], [0, 1.15, 2.3, 0.05], [-1.15, 0, 0.05, 2.3], [1.15, 0, 0.05, 2.3]]) { const g = new THREE.BoxGeometry(w, 0.06, d); g.translate(cx + ax, 0.9 + k * 1.4, cz + az); legs.push(g); }
    add(mergeGeometries(legs), steel, { name: 'tank-legs' }); legs.forEach((g) => g.dispose());
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), steel, { pos: [cx + 0.4, legH + th + 1.4, cz] });
    obstacles.push({ minX: cx - 1.35, maxX: cx + 1.35, minZ: cz - 1.35, maxZ: cz + 1.35 });
  }
  // the city: three rings of plain boxes (some stepped), no window detail beyond the nearest ring; far rings are pale haze
  {
    const wt = canvas(512, 512), w = wt.getContext('2d'), r = mulberry32(3);
    w.fillStyle = 'rgb(150,150,152)'; w.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const lit = r() < 0.05; w.fillStyle = lit ? 'rgb(215,205,180)' : `rgb(${128 + r() * 14},${130 + r() * 14},${134 + r() * 14})`;
      w.fillRect(i * 64 + 22, j * 64 + 24, 20, 14);
    }
    const winTex = tex(wt, { srgb: true });
    winTex.repeat.set(1 / 48, 1 / 56);
    const layers = [{ rMin: 80, rMax: 105, hMin: 5, hMax: 15, v: 0.2, n: 50, win: true }, { rMin: 120, rMax: 150, hMin: 7, hMax: 26, v: 0.3, n: 60 }, { rMin: 170, rMax: 215, hMin: 10, hMax: 44, v: 0.42, n: 70 }];
    const lr = mulberry32(99);
    for (const [li, ly] of layers.entries()) {
      const geos = [];
      let a = lr() * 6;
      for (let i = 0; i < ly.n; i++) {
        a += (Math.PI * 2 / ly.n) * (0.4 + lr() * 1.2);
        const rr = ly.rMin + lr() * (ly.rMax - ly.rMin);
        const bw = 3 + Math.pow(lr(), 2.2) * 22, bd = 5 + lr() * 14, bh = ly.hMin + Math.pow(lr(), 2.2) * (ly.hMax - ly.hMin);
        const ry = a + (lr() - 0.5) * 0.6, cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
        const g = new THREE.BoxGeometry(bw, bh + 25, bd); g.rotateY(ry); g.translate(cx, bh / 2 - 12.5, cz); worldUV(g, [0, 0, 0]); geos.push(g);
        if (lr() < 0.4) { const t = new THREE.BoxGeometry(bw * (0.4 + lr() * 0.3), bh * 0.18, bd * 0.5); t.rotateY(ry); t.translate(cx, bh + bh * 0.09, cz); worldUV(t, [0, 0, 0]); geos.push(t); }
      }
      const mat = keep(new THREE.MeshBasicMaterial(ly.win ? { color: L(ly.v, ly.v * 1.02, ly.v * 1.06), map: winTex } : { color: L(ly.v, ly.v * 1.02, ly.v * 1.06) }));
      add(mergeGeometries(geos), mat, { cast: false, receive: false, name: 'skyline' + li }); geos.forEach((g) => g.dispose());
    }
    const g = new THREE.PlaneGeometry(900, 900); g.rotateX(-Math.PI / 2);
    add(g, keep(new THREE.MeshBasicMaterial({ color: L(0.05) })), { cast: false, receive: false, pos: [0, -24, 0] });
  }
  // sky
  const dome = makeSkyDome(THREE, sky); root.add(dome); keep(dome.geometry); keep(dome.material);

  // lights ---------------------------------------------------------------
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const softShadows = ensureShadowPatch(THREE);
  const sun = new THREE.DirectionalLight(L(1.0, 0.86, 0.7), 11);
  sun.name = 'sun'; sun.castShadow = true; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
  const hemi = new THREE.HemisphereLight(L(0.75, 0.82, 1.0), L(0.35, 0.33, 0.3), 0.5);
  root.add(sun, sun.target, hemi);
  const sunDirection = new V3(), target = new V3(-1, 0.6, -2);
  let envRT = null, rebake = null, light = 0.3;
  function apply(l) {
    const el = (2.5 + 32 * l) * DEG;
    sunDirection.set(Math.cos(el) * Math.sin(AZ), Math.sin(el), Math.cos(el) * Math.cos(AZ));
    sky.uSunDir.value.copy(sunDirection);
    const warm = 1 - Math.min(1, l * 1.6); // low sun is orange, higher is whiter
    sun.color.setRGB(1.0, 0.8 + 0.18 * (1 - warm), 0.6 + 0.35 * (1 - warm));
    sun.intensity = 5 + 9 * Math.sin(el) ** 0.5;
    sky.uSunColor.value.setRGB(4.2, 3.0 + 0.9 * (1 - warm), 1.9 + 1.6 * (1 - warm));
    sky.uHorizon.value.setRGB(1.0, 0.86 + 0.08 * (1 - warm), 0.72 + 0.18 * (1 - warm)).multiplyScalar(0.85 + 0.3 * l);
    sky.uZenith.value.setRGB(0.18 + 0.12 * l, 0.22 + 0.15 * l, 0.3 + 0.2 * l);
    fog.color.copy(sky.uHorizon.value).multiplyScalar(0.92);
    scene.background = null;
    aimShadowLight(THREE, sun, target, sunDirection);
    scene.environmentIntensity = 1.1;
  }
  function bake() {
    const rt = bakeEnv(THREE, renderer, skyEnv(THREE, sky), { sigma: 0.035 });
    if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture;
  }
  apply(light); bake();

  return {
    farPlane: 300, bounds: { minX: -HALF + 0.8, maxX: HALF - 0.8, minZ: -HALF + 0.8, maxZ: HALF - 0.8 }, ceilingY: 20,
    soloistSpot: spot, participantSpot: new V3(0.65, 0, 0.1),
    obstacles, ensembleSpots: ensembleAround(THREE, spot),
    sunDirection, sun, hemi, softShadows,
    tone: 'light', figureMaterial: 'charcoal', ambience: 'open',
    grade: { saturation: 0.07, grain: 0.032, vignette: 0.2, exposure: 1.0, contrast: 0.12, tone: 'aces', bloom: 0.16, bloomThreshold: 1.25, bloomRadius: 0.6, pivot: 0.55, gamma: 1.3, lift: 0.008 },
    light: 0.3, lightDefault: 0.3,
    setQuality(level) {
      const s = QUALITY[level] || QUALITY.high;
      if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    },
    setLight(v) { apply(v); clearTimeout(rebake); rebake = setTimeout(() => { rebake = null; bake(); }, 250); },
    update() {},
    dispose() { clearTimeout(rebake); if (envRT) envRT.dispose(); envRT = null; },
  };
}
