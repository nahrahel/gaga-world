// blackbox.js: a dark theater. Black marley floor, one top spotlight (soft pool, soft beam), curtains faintly
// visible at the edges. setLight goes from a tight pool to a wide one. A plaster body reads white inside the pool.
import { mulberry32, makeNoise, canvas, fillNoise, worldUV, ensureShadowPatch, bakeEnv, ensembleAround } from './common.js';

const QUALITY = { high: 2048, medium: 1536, low: 1024 };
const HALF = 8.6, HEIGHT = 9, SPOT_Y = 8.4;

export function buildBlackbox(ctx) {
  const { THREE, renderer, scene, root, keep, add, tex, L } = ctx;
  const V3 = THREE.Vector3;
  const spot = new V3(-1.0, 0, -1.35);

  // floor: black marley with faint seams and a worn centre; the roughness map gives the pool a soft sheen
  {
    const n = makeNoise(7), S = 512, c = canvas(S, S), r = canvas(S, S), b = canvas(128, 128);
    fillNoise(c.getContext('2d'), S, S, (x, y) => { const v = 0.55 + (n.fbm(x / 64, y / 64, 8, 4) - 0.5) * 0.5 + (n(x / 3, y / 90, 128) - 0.5) * 0.12; return [v, v, v]; });
    fillNoise(r.getContext('2d'), S, S, (x, y) => { const v = 0.55 + (n.fbm(x / 32 + 9, y / 32, 16, 4) - 0.5) * 0.45; return [v, v, v]; });
    const bn = makeNoise(17);
    fillNoise(b.getContext('2d'), 128, 128, (x, y) => { const v = 0.5 + (bn.fbm(x / 4, y / 4, 32, 3) - 0.5); return [v, v, v]; });
    const map = tex(c, { srgb: true }), rough = tex(r), bump = tex(b);
    for (const t of [map, rough]) t.repeat.set(2.2, 2.2);
    bump.repeat.set(30, 30);
    const mat = keep(new THREE.MeshStandardMaterial({ color: L(0.16), map, roughnessMap: rough, roughness: 0.62, bumpMap: bump, bumpScale: 0.3, metalness: 0, envMapIntensity: 1.0 }));
    const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2); g.rotateX(-Math.PI / 2);
    add(g, mat, { cast: false, receive: false, name: 'floor' }); // no spot shadow on the floor (it banded); a soft decal grounds the body instead
    const dc = canvas(128, 128), dx = dc.getContext('2d'), gr = dx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(0.4, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 128, 128);
    const dm = keep(new THREE.MeshBasicMaterial({ map: tex(dc, { repeat: false }), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const dg = new THREE.PlaneGeometry(1.7, 1.2); dg.rotateX(-Math.PI / 2);
    add(dg, dm, { cast: false, receive: false, pos: [spot.x - 0.15, 0.004, spot.z - 0.2], name: 'contact' }).renderOrder = 1;
  }
  // walls and ceiling, near black
  {
    const g = new THREE.BoxGeometry(HALF * 2 + 1.2, HEIGHT, HALF * 2 + 1.2);
    const mat = keep(new THREE.MeshStandardMaterial({ color: L(0.03), roughness: 0.95, side: THREE.BackSide }));
    add(g, mat, { cast: false, receive: false, pos: [0, HEIGHT / 2, 0], name: 'walls' });
  }
  // curtains (legs) along all four sides: deep pleats, almost black, catching a trace of light
  {
    const W = HALF * 2 + 0.2, Hc = HEIGHT - 0.4, segX = 220, n = makeNoise(5);
    const mk = () => {
      const g = new THREE.PlaneGeometry(W, Hc, segX, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.1 * Math.sin(x * 4.1 + n(x * 0.7, 1, 64) * 3) + 0.04 * Math.sin(x * 11.3)); }
      g.computeVertexNormals(); return g;
    };
    const mat = keep(new THREE.MeshStandardMaterial({ color: L(0.16, 0.16, 0.17), roughness: 0.95, side: THREE.DoubleSide }));
    const c = HALF + 0.1;
    for (const [x, z, ry] of [[0, -c, 0], [0, c, Math.PI], [-c, 0, Math.PI / 2], [c, 0, -Math.PI / 2]]) {
      const m = add(mk(), mat, { cast: false, receive: true, pos: [x, 0.2 + Hc / 2, z] }); m.rotation.y = ry;
    }
  }

  // lights ---------------------------------------------------------------
  // A perspective spot shadow does not suit the sun-tuned PCSS filter: use plain PCF here (restored on dispose).
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const softShadows = false;
  const aimPt = new V3(spot.x, 0.9, spot.z);
  const key = new THREE.SpotLight(L(1.0, 0.97, 0.93), 700, 0, 0.3, 0.88, 2);
  key.name = 'spot'; key.position.set(spot.x + 1.4, SPOT_Y, spot.z + 3.0); key.target.position.copy(aimPt);
  key.castShadow = true; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.14; key.shadow.radius = 4; key.shadow.intensity = 0.72; key.shadow.camera.near = 5.5; key.shadow.camera.far = 12.5;
  const wash = new THREE.SpotLight(L(0.92, 0.94, 1.0), 220, 0, 0.9, 1, 2); // a dim house wash so the class is not lost in the dark
  wash.name = 'wash'; wash.position.set(spot.x, SPOT_Y + 0.4, spot.z + 0.8); wash.target.position.set(spot.x, 0, spot.z + 0.6);
  const rim = new THREE.DirectionalLight(L(0.85, 0.9, 1.0), 0.9); // faint cool kicker from behind, no shadow: separates the body from the dark
  rim.position.set(spot.x + 3, 3.5, spot.z - 6); rim.target.position.set(spot.x, 1, spot.z);
  const hemi = new THREE.HemisphereLight(L(0.8, 0.85, 1.0), L(0.3), 0.05);
  root.add(key, key.target, wash, wash.target, rim, rim.target, hemi);

  // visible beam: a soft additive cone with an edge falloff, an apex-to-floor fade and slow dust
  const beamU = { uTime: { value: 0 }, uInt: { value: 0.3 }, uColor: { value: new THREE.Color().setRGB(1, 0.97, 0.92) } };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vH;
      void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = -mv.xyz; vW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vH = position.y + 0.5; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uInt; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vH;
      float h( vec3 p ) { p = fract( p * 0.3183 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float vn( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( h( i ), h( i + vec3( 1, 0, 0 ) ), f.x ), mix( h( i + vec3( 0, 1, 0 ) ), h( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                    mix( mix( h( i + vec3( 0, 0, 1 ) ), h( i + vec3( 1, 0, 1 ) ), f.x ), mix( h( i + vec3( 0, 1, 1 ) ), h( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      void main() {
        float f = abs( dot( normalize( vN ), normalize( vV ) ) );
        float edge = pow( f, 2.2 );
        float vert = mix( 0.15, 1.0, vH ) * smoothstep( 0.0, 0.14, 1.0 - ( 1.0 - vH ) * 0.0 + ( vH - 0.0 ) ) * smoothstep( 0.0, 0.16, vH );
        float dust = 0.75 + 0.5 * vn( vW * 0.9 + vec3( uTime * 0.03, uTime * 0.05, 0.0 ) );
        float a = edge * vert * dust * uInt;
        gl_FragColor = vec4( uColor * a, a );
      }`,
  });
  keep(beamMat);
  const beamGeo = new THREE.ConeGeometry(1, 1, 56, 1, true); // apex at +y/2
  const beam = add(beamGeo, beamMat, { cast: false, receive: false, name: 'beam' });
  beam.renderOrder = 5; beam.frustumCulled = false; beam.userData.noAO = true;
  const noAO = scene.userData.gagaNoAO || (scene.userData.gagaNoAO = new Set()); noAO.add(beam);

  // environment: black room with one bright disc overhead (reflects as a faint sheen on the floor and body)
  let envRT = bakeEnv(THREE, renderer, (env) => {
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.MeshBasicMaterial({ color: L(0.012), side: THREE.BackSide })));
    const d = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: L(9, 8.6, 8), side: THREE.DoubleSide }));
    d.position.set(0, 8, 0.6); d.rotation.x = Math.PI / 2; env.add(d);
  }, { sigma: 0.035 });
  scene.environment = envRT.texture; scene.environmentIntensity = 0.55;
  scene.background = L(0.004);

  let light = 0.45;
  const toFloor = SPOT_Y;
  function setLight(l) {
    const ang = 0.15 + 0.3 * l; // half angle, rad: tight to wide
    key.angle = ang; key.penumbra = 0.9 - 0.15 * l;
    const R = Math.tan(ang) * toFloor;
    beam.position.set(key.position.x, toFloor / 2, key.position.z);
    // aim the cone at the floor point under the target
    beam.scale.set(R, toFloor, R);
    // keep the lit pool roughly equally bright as it widens (tight is slightly hotter)
    key.intensity = 400 + 110 * l;
    key.shadow.normalBias = 0.14 + 0.3 * l; key.shadow.bias = -0.0005 - 0.0015 * l;
    beamU.uInt.value = 0.3 + 0.12 * (1 - l);
  }
  setLight(light);
  // the beam axis tilts a touch toward the soloist: orient the cone along apex->aim
  {
    const apex = key.position, floorPt = new V3(spot.x, 0, spot.z);
    beam.position.copy(apex).add(floorPt).multiplyScalar(0.5);
    const axis = floorPt.clone().sub(apex), len = axis.length();
    beam.quaternion.setFromUnitVectors(new V3(0, -1, 0), axis.clone().normalize());
    beam.userData.len = len;
  }
  const S0 = { y: toFloor };
  const baseSetLight = setLight;
  const setLightFull = (l) => {
    baseSetLight(l);
    const len = beam.userData.len, R = Math.tan(key.angle) * len;
    beam.scale.set(R, len, R);
    const apex = key.position, floorPt = new V3(spot.x, 0, spot.z);
    beam.position.copy(apex).add(floorPt).multiplyScalar(0.5);
  };
  setLightFull(light);

  return {
    bounds: { minX: -HALF + 0.2, maxX: HALF - 0.2, minZ: -HALF + 0.2, maxZ: HALF - 0.2 }, ceilingY: HEIGHT - 0.4,
    soloistSpot: spot, participantSpot: new V3(0.65, 0, 0.1),
    obstacles: [], ensembleSpots: ensembleAround(THREE, spot),
    sunDirection: new V3(0, 1, 0), sun: key, hemi, softShadows,
    tone: 'dark', figureMaterial: 'plaster', ambience: 'hall',
    grade: { saturation: 0.05, grain: 0.04, vignette: 0.32, exposure: 0.92, contrast: 0.06, tone: 'aces', bloom: 0.1, bloomThreshold: 1.4, bloomRadius: 0.6, pivot: 0.5, gamma: 1.25, lift: 0.0 },
    light: 0.45, lightDefault: 0.45,
    setQuality(level) {
      const s = QUALITY[level] || QUALITY.high;
      if (key.shadow.mapSize.x !== s) { key.shadow.mapSize.set(s, s); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    },
    setLight: setLightFull,
    update(dt, tt) { beamU.uTime.value = tt; },
    dispose() { renderer.shadowMap.type = THREE.PCFSoftShadowMap; noAO.delete(beam); if (envRT) envRT.dispose(); envRT = null; },
  };
}
