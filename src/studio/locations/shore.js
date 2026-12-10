// shore.js: wet sand at dawn. Damp-to-dry gradient with a slow tide line, a soft sheen that reflects the sky, a slow
// sea of gentle shader waves fading into horizon haze, a few stones and a driftwood log. The sea lies behind the
// soloist (toward -Z), so the dawn sky sits behind the body. setLight = dawn brightness and sun height.
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, makeNoise, canvas, fillNoise, mergeGeometries, ensureShadowPatch, aimShadowLight, bakeEnv, ensembleAround, skyUniforms, skyEnv, makeSkyDome, SKY_GLSL } from './common.js';

const QUALITY = { high: 4096, medium: 2048, low: 1024 };
const DEG = Math.PI / 180;
const AZ = 196 * DEG;
const SEA_Y = -0.2;
// The beach profile, shared by JS (geometry) and GLSL (water depth): flat dry sand, then a gentle slope into the sea.
const sandH = (z) => -0.55 * Math.pow(Math.max((-4 - z) / 12, 0), 1.5);

export function buildShore(ctx) {
  const { THREE, renderer, scene, root, keep, add, tex, L } = ctx;
  const V3 = THREE.Vector3;
  const spot = new V3(-1.0, 0, -1.35);
  const sky = skyUniforms(THREE, { zenith: [0.26, 0.32, 0.46], horizon: [0.95, 0.84, 0.76], ground: [0.5, 0.5, 0.5], sun: [3.0, 2.2, 1.5], sunSize: 0.0008, sunPower: 22, hazeH: 0.26 });
  const fog = new THREE.Fog(new THREE.Color(), 25, 260);
  scene.fog = fog;
  const U = { uTime: { value: 0 }, uTide: { value: 0 } };

  // sand ---------------------------------------------------------------
  {
    const n = makeNoise(13), S = 512, c = canvas(S, S), b = canvas(S, S);
    fillNoise(c.getContext('2d'), S, S, (x, y) => {
      const v = 0.5 + (n.fbm(x / 80, y / 80, 8, 4, 0.55) - 0.5) * 0.18 + (n(x / 1.5, y / 1.5, 256) - 0.5) * 0.1 + (n(x / 5, y / 5, 128) - 0.5) * 0.08;
      return [v * 1.04, v, v * 0.93];
    });
    fillNoise(b.getContext('2d'), S, S, (x, y) => {
      const rip = Math.sin((y + n.fbm(x / 60, y / 60, 8, 3) * 90) / 7) * 0.5 + 0.5; // faint wind ripples
      return 0.5 + (n.fbm(x / 3, y / 3, 128, 3, 0.6) - 0.5) * 0.7 + (rip - 0.5) * 0.25;
    });
    const map = tex(c, { srgb: true }), bump = tex(b);
    const W = 220, D0 = -50, D1 = 90, segX = 110, segZ = 90;
    const g = new THREE.PlaneGeometry(W, D1 - D0, segX, segZ); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2), dn = makeNoise(77);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i) + (D0 + D1) / 2;
      let y = sandH(z);
      const dune = Math.max(0, Math.min(1, (z - 22) / 40)); // low dunes far behind the camera side
      y += dune * (dn.fbm(x / 40 + 3, z / 40, 16, 3) * 5.5 - 0.9);
      p.setXYZ(i, x, y, z); uv[i * 2] = x / 3; uv[i * 2 + 1] = z / 3;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals();
    const mat = keep(new THREE.MeshStandardMaterial({ color: L(0.8, 0.71, 0.58), map, bumpMap: bump, bumpScale: 0.35, roughness: 0.92, metalness: 0, envMapIntensity: 1.7 }));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uTide = U.uTide;
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      sh.fragmentShader = 'varying vec3 vWP; uniform float uTime, uTide;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float zf = -3.4 + uTide + 1.3 * sin( vWP.x * 0.21 + 1.3 ) + 0.6 * sin( vWP.x * 0.57 + uTime * 0.12 );
          float gWet = 1.0 - smoothstep( zf - 3.0, zf + 3.6, vWP.z );
          float gLine = exp( - pow( ( vWP.z - zf - 0.4 ) / 0.22, 2.0 ) );
          diffuseColor.rgb *= mix( 1.0, 0.52, gWet ) * ( 1.0 - 0.3 * gLine );`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix( roughnessFactor, 0.14, smoothstep( 0.3, 0.95, gWet ) );`);
    };
    mat.customProgramCacheKey = () => 'gaga-shore-sand';
    var sand = add(g, mat, { cast: false, name: 'sand' });
  }

  // sea ----------------------------------------------------------------
  const seaU = { ...sky, uTime: U.uTime, uSeaY: { value: SEA_Y }, uTide: U.uTide, uFogColor: { value: new THREE.Color() }, uFogNear: { value: fog.near }, uFogFar: { value: fog.far } };
  {
    const g = new THREE.PlaneGeometry(500, 250, 160, 100); g.rotateX(-Math.PI / 2); g.translate(0, 0, -125 - 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: seaU, transparent: true, depthWrite: true, fog: false,
      vertexShader: `uniform float uTime; uniform float uTide; varying vec3 vW; varying vec2 vG;
        vec3 waves( vec2 p ) { // height, dh/dx, dh/dz of a few slow swells moving toward the beach
          float h = 0.0; vec2 g = vec2( 0.0 );
          vec4 w[4]; w[0] = vec4( 0.04, 0.35, 0.18, 0.55 ); w[1] = vec4( 0.025, 0.7, -0.25, 0.8 ); w[2] = vec4( 0.015, 1.3, 0.35, 1.2 ); w[3] = vec4( 0.01, 2.1, -0.1, 1.7 );
          for ( int i = 0; i < 4; i ++ ) {
            vec2 d = normalize( vec2( w[ i ].z, 1.0 ) );
            float ph = dot( d, p ) * w[ i ].y - uTime * w[ i ].w;
            h += w[ i ].x * sin( ph ); g += d * w[ i ].x * w[ i ].y * cos( ph );
          }
          return vec3( h, g );
        }
        void main() {
          vec3 wv = waves( position.xz );
          vec3 p = position + vec3( 0.0, ${SEA_Y.toFixed(3)} + uTide * 0.2 + wv.x, 0.0 );
          vG = wv.yz; vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
        }`,
      fragmentShader: `${SKY_GLSL}
        uniform float uTime, uSeaY, uTide, uFogNear, uFogFar; uniform vec3 uFogColor;
        varying vec3 vW; varying vec2 vG;
        float sandH( float z ) { return -0.55 * pow( max( ( -4.0 - z ) / 12.0, 0.0 ), 1.5 ); }
        float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        void main() {
          vec3 V = normalize( cameraPosition - vW );
          vec2 rp = vW.xz * 2.2 + vec2( uTime * 0.25, uTime * 0.4 );
          vec2 rip = vec2( vnoise( rp ) - 0.5, vnoise( rp + 17.0 ) - 0.5 ) * 0.2 + vec2( vnoise( vW.xz * 0.8 + uTime * 0.1 ) - 0.5, vnoise( vW.xz * 0.8 + 9.0 - uTime * 0.12 ) - 0.5 ) * 0.14;
          vec3 N = normalize( vec3( -vG.x + rip.x, 1.0, -vG.y + rip.y ) );
          vec3 R = reflect( -V, N ); R.y = abs( R.y );
          vec3 sky = gagaSky( normalize( R ) );
          float fres = 0.02 + 0.98 * pow( 1.0 - max( dot( N, V ), 0.0 ), 5.0 );
          float depth = vW.y - sandH( vW.z );
          vec3 deep = vec3( 0.012, 0.022, 0.03 ), shallow = vec3( 0.12, 0.13, 0.12 );
          vec3 body = mix( shallow, deep, smoothstep( 0.05, 1.6, depth ) );
          vec3 col = mix( body, sky, clamp( fres * 1.15 + 0.06, 0.0, 1.0 ) );
          float alpha = pow( clamp( depth / 0.42, 0.0, 1.0 ), 0.8 );
          float lineN = vnoise( vW.xz * vec2( 0.45, 1.3 ) + uTime * 0.05 );
          float foam = smoothstep( 0.14 + 0.06 * lineN, 0.0, depth ) * smoothstep( -0.005, 0.02, depth ) * ( 0.55 + 0.45 * vnoise( vW.xz * 3.0 ) );
          float lace = smoothstep( 0.012, 0.0, abs( depth - 0.17 - 0.1 * sin( uTime * 0.4 + vW.x * 0.3 ) ) ) * 0.35;
          float mu = max( dot( R, uSunDir ), 0.0 );
          col += uSunColor * ( 0.45 * pow( mu, 10.0 ) + 0.4 * pow( mu, 45.0 ) ) * ( 0.4 + 0.6 * clamp( depth, 0.0, 1.0 ) );
          col = mix( col, vec3( 0.9, 0.9, 0.88 ), clamp( foam + lace, 0.0, 1.0 ) );
          alpha = max( alpha, clamp( foam + lace, 0.0, 1.0 ) * 0.92 );
          float d = length( cameraPosition - vW );
          col = mix( col, uFogColor, smoothstep( uFogNear, uFogFar, d ) );
          gl_FragColor = vec4( col, alpha );
        }`,
    });
    keep(mat);
    var sea = add(g, mat, { cast: false, receive: false, name: 'sea' });
    sea.renderOrder = 1; sea.frustumCulled = false;
    const noAO = scene.userData.gagaNoAO || (scene.userData.gagaNoAO = new Set()); noAO.add(sea);
    var noAOset = noAO;
  }

  // stones and driftwood -------------------------------------------------
  const obstacles = [];
  {
    const stoneMat = keep(new THREE.MeshStandardMaterial({ color: L(0.07, 0.065, 0.06), roughness: 0.8, metalness: 0 }));
    const woodMat = keep(new THREE.MeshStandardMaterial({ color: L(0.26, 0.23, 0.2), roughness: 0.9 }));
    const rn = makeNoise(5);
    const stone = (x, z, r, sy) => {
      let g = new THREE.IcosahedronGeometry(r, 3); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 + (rn(p.getX(i) * 2 + x, p.getZ(i) * 2 + z, 64) - 0.5) * 0.28; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k); }
      g.computeVertexNormals();
      add(g, stoneMat, { pos: [x, Math.max(sandH(z), SEA_Y) - r * sy * 0.25, z] });
      obstacles.push({ minX: x - r * 0.95, maxX: x + r * 0.95, minZ: z - r * 0.95, maxZ: z + r * 0.95 });
    };
    stone(6.8, -3.4, 0.5, 0.42); stone(7.9, -4.3, 0.34, 0.4); stone(-9.5, 0.5, 0.42, 0.4);
    const log = new THREE.CylinderGeometry(0.17, 0.22, 3.4, 12); log.rotateZ(Math.PI / 2 - 0.1); log.rotateY(-0.5);
    add(log, woodMat, { pos: [6.2, 0.14, 2.6] });
    const br = new THREE.CylinderGeometry(0.04, 0.07, 1.1, 8); br.rotateZ(0.9); br.rotateY(-0.5);
    add(br, woodMat, { pos: [5.9, 0.4, 2.2] });
    obstacles.push({ minX: 4.6, maxX: 7.8, minZ: 1.6, maxZ: 3.6 });
  }
  const dome = makeSkyDome(THREE, sky); root.add(dome); keep(dome.geometry); keep(dome.material);

  // lights ---------------------------------------------------------------
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const softShadows = ensureShadowPatch(THREE);
  const sun = new THREE.DirectionalLight(L(1.0, 0.86, 0.72), 6);
  sun.name = 'sun'; sun.castShadow = true; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight(L(0.8, 0.85, 1.0), L(0.5, 0.46, 0.4), 0.45);
  root.add(sun, sun.target, hemi);
  const sunDirection = new V3(), target = new V3(-1, 0.4, -3);
  let envRT = null, rebake = null, light = 0.35;
  function apply(l) {
    const el = (1.5 + 18 * l) * DEG;
    sunDirection.set(Math.cos(el) * Math.sin(AZ), Math.sin(el), Math.cos(el) * Math.cos(AZ));
    sky.uSunDir.value.copy(sunDirection);
    const warm = 1 - Math.min(1, l * 1.5);
    const b = 0.55 + 0.7 * l; // overall dawn brightness
    sun.color.setRGB(1.0, 0.82 + 0.15 * (1 - warm), 0.68 + 0.28 * (1 - warm));
    sun.intensity = 2.5 + 8 * Math.sin(el) ** 0.5 * (0.5 + 0.5 * l);
    sky.uSunColor.value.setRGB(3.0, 2.2 + 0.8 * (1 - warm), 1.5 + 1.5 * (1 - warm));
    sky.uHorizon.value.setRGB(0.95, 0.86 + 0.06 * (1 - warm), 0.78 + 0.14 * (1 - warm)).multiplyScalar(b);
    sky.uZenith.value.setRGB(0.24, 0.3, 0.44).multiplyScalar(0.6 + 0.8 * l);
    sky.uGround.value.copy(sky.uHorizon.value).multiplyScalar(0.7);
    fog.color.copy(sky.uHorizon.value).multiplyScalar(0.95);
    seaU.uFogColor.value.copy(sky.uHorizon.value).multiplyScalar(0.8); // a slightly darker sea makes the horizon line
    scene.background = null;
    aimShadowLight(THREE, sun, target, sunDirection);
    scene.environmentIntensity = 1.0;
  }
  function bake() {
    const rt = bakeEnv(THREE, renderer, skyEnv(THREE, sky), { sigma: 0.035 });
    if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture;
  }
  apply(light); bake();

  return {
    farPlane: 300,
    bounds: { minX: -26, maxX: 26, minZ: -9.5, maxZ: 26 }, ceilingY: 20,
    soloistSpot: spot, participantSpot: new V3(0.65, 0, 0.1),
    obstacles, ensembleSpots: ensembleAround(THREE, spot),
    sunDirection, sun, hemi, softShadows,
    tone: 'light', figureMaterial: 'charcoal', ambience: 'sea',
    grade: { saturation: 0.07, grain: 0.032, vignette: 0.18, exposure: 1.0, contrast: 0.1, tone: 'aces', bloom: 0.2, bloomThreshold: 1.1, bloomRadius: 0.65, pivot: 0.55, gamma: 1.3, lift: 0.01 },
    light: 0.35, lightDefault: 0.35,
    setQuality(level) {
      const s = QUALITY[level] || QUALITY.high;
      if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    },
    setLight(v) { apply(v); clearTimeout(rebake); rebake = setTimeout(() => { rebake = null; bake(); }, 250); },
    update(dt, tt) { U.uTime.value = tt; U.uTide.value = 0.35 * Math.sin(tt * 0.09); },
    dispose() { clearTimeout(rebake); if (envRT) envRT.dispose(); envRT = null; noAOset.delete(sea); },
  };
}
