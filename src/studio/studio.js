// studio.js: the places. createStudio builds one of five locations (see LOCATIONS) behind one Studio API.
// Each place lives in src/studio/locations/*.js and returns a spec; this file wraps it with the shared fields and
// a full dispose (every object, light, texture, env map, fog and background a place added goes away).
import * as common from './locations/common.js';
import { buildDaylight } from './locations/daylight.js';
import { buildCyc } from './locations/cyc.js';
import { buildBlackbox } from './locations/blackbox.js';
import { buildRooftop } from './locations/rooftop.js';
import { buildShore } from './locations/shore.js';

export const LOCATIONS = [ // order = picker order
  { id: 'studio', name: 'Daylight studio', blurb: 'Tall windows, sun on the floor, curtained mirrors.', lightLabel: 'Sun' },
  { id: 'cyc', name: 'White room', blurb: 'A white cyclorama curving from floor to wall. The body and its shadow.', lightLabel: 'Key light' },
  { id: 'blackbox', name: 'Black box', blurb: 'A dark theater and one light from above.', lightLabel: 'Spotlight' },
  { id: 'rooftop', name: 'Rooftop at dusk', blurb: 'Concrete deck, low sun, a city in haze.', lightLabel: 'Sun height' },
  { id: 'shore', name: 'Shore at dawn', blurb: 'Wet sand, slow water, first light.', lightLabel: 'Dawn' },
];
const BUILDERS = { studio: buildDaylight, cyc: buildCyc, blackbox: buildBlackbox, rooftop: buildRooftop, shore: buildShore };

export function createStudio(THREE, { renderer, scene, quality = 'high', location = 'studio' } = {}) {
  const def = LOCATIONS.find((l) => l.id === location) || LOCATIONS[0];
  const ctx = common.createContext(THREE, { renderer, scene, quality });
  const reset = () => { scene.environment = null; scene.background = null; scene.fog = null; scene.environmentIntensity = 1; };
  let spec;
  try { spec = BUILDERS[def.id](ctx); } catch (e) { try { ctx.dispose(); } catch (e2) { /* keep the first error */ } reset(); throw e; }
  const V3 = THREE.Vector3;
  const shafts = spec.shafts || { enabled: false, intensity: 0, density: 0, steps: 8, scale: 0.34, color: new THREE.Color(1, 1, 1), toSun: new V3(0, 1, 0), boxMin: new V3(), boxMax: new V3() };
  if (!spec.shafts) shafts.enabled = false;
  let curQuality = null, light = spec.light ?? spec.lightDefault ?? 0.5, disposed = false;
  function setQuality(level) {
    if (curQuality === level) return;
    curQuality = ['high', 'medium', 'low'].includes(level) ? level : 'high';
    if (spec.setQuality) spec.setQuality(curQuality);
  }
  setQuality(quality);
  const studio = {
    location: def.id,
    tone: spec.tone, figureMaterial: spec.figureMaterial, grade: spec.grade, ambience: spec.ambience,
    farPlane: spec.farPlane || 0,
    bounds: spec.bounds, floorY: 0, ceilingY: spec.ceilingY,
    soloistSpot: spec.soloistSpot, participantSpot: spec.participantSpot,
    ensembleSpots: spec.ensembleSpots,
    sunDirection: spec.sunDirection, sun: spec.sun, hemi: spec.hemi, shafts, softShadows: !!spec.softShadows,
    obstacles: spec.obstacles || [],
    lightLabel: def.lightLabel,
    time: 0,
    get light() { return light; },
    get quality() { return curQuality; },
    setQuality,
    setLight(v) {
      if (disposed || !(v === v)) return;
      light = Math.min(1, Math.max(0, v));
      if (spec.setLight) spec.setLight(light);
    },
    update(dt, time) {
      if (disposed) return;
      const tt = time ?? (studio.time + (dt || 0));
      studio.time = tt;
      if (spec.update) spec.update(dt || 0, tt, studio);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try { if (spec.dispose) spec.dispose(); } finally {
        ctx.dispose();
        reset();
        if (scene.userData.gagaStudio === studio) delete scene.userData.gagaStudio;
      }
    },
  };
  scene.userData.gagaStudio = studio;
  return studio;
}
