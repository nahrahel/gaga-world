# Gaga World: module contract

One faceless soloist dances Gaga in a daylight dance studio. The user clicks Gaga words; each word adds a movement layer to the body (layers stack like a real class; click again to release; each layer has an intensity dial). A guided "Teach" mode runs a class that stacks and releases cues over time. Camera modes: Orbit (default, walk-around), Walk (eye level), Join (first-person participant dancing beside the soloist; Gaga classes have no observers), Director (auto camera that frames the body part the active words live in).

Look: premium, high-key, monochrome (black, white, greys). Daylight studio: white walls, pale grey marley floor, tall steel windows throwing sun shafts, curtained mirror wall (Gaga classes avoid mirrors), wooden barres. The soloist is a sculpted charcoal body (think Antony Gormley cast-iron figure) that reads like ink on paper against the bright room.

## Stack and house rules
- three.js **0.170.0** only, via import map: `"three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"`, `"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"`. No other runtime libraries. ES modules, `.js` extension, browser code imports `* as THREE from 'three'`.
- Final artifact rules (CSP): runtime fetches to other hosts are blocked; fonts only from Google Fonts; all assets ship inside our own JS (base64) or as relative files. No `alert/confirm/prompt`, no iframes.
- Dev server: `python3 -m http.server 5181 --bind 127.0.0.1` from the project root (already running). URLs: `http://127.0.0.1:5181/dev/<page>.html`.
- Headless screenshots (WebGL works, Apple M4 Metal): `node dev/shot.mjs <url> <out.png> [waitMs] [WxH]`; prints console errors. View the png with the Read tool. Save shots under `dev/shots/<yourprefix>-*.png`.
- Time: drive animation from wall-clock dt clamped to [0, 1/20] s (hidden panes throttle rAF).
- Only edit files you own (see ownership). Need something from another module? Code to this contract and write `DEVIATION:` in your report if you must diverge.
- UI copy rules (also apply to any user-visible strings in any module): no em dashes; no "not X, it's Y" style reframes; sentence case; digits for numbers; no hype words (seamless, immersive, intuitive, elevate, unlock, leverage, robust, dynamic, effortless, transformative, showcase, enhance, empower, streamline, cutting-edge, innovative, vibrant).
- No git commits. No network calls at runtime other than the import map CDN and Google Fonts.

## Ownership
| Area | Files | Owner |
|---|---|---|
| Skeleton, vocab data, bootstrap, build | `src/skeleton.js`, `src/vocab.js`, `src/main.js`, `build.mjs`, `CONTRACT.md`, `dev/shot.mjs` | integrator |
| Body + figure | `tools/build-body.mjs`, `src/figure.js`, `src/assets/body-data.js`, `dev/figure-test.html` | builder A |
| Studio, post, cameras | `src/studio/studio.js`, `src/studio/post.js`, `src/studio/cameras.js`, `dev/studio-test.html` | builder B |
| Motion engine | `src/motion/*.js`, `dev/motion-test.html` | builder C |
| UI, teacher, audio, page shell | `src/index.html`, `src/styles.css`, `src/ui/*.js`, `dev/ui-test.html` | builder D |

## Skeleton (src/skeleton.js, read it, do not edit)
57 bones, names like `pelvis, spine01..spine06, neck01, neck02, head, clavicle_L, upperarm_L, forearm_L, hand_L, thumb01_L..thumb03_L, index01_L..03, middle.., ring.., pinky.., thigh_L, shin_L, foot_L, toes_L` (+ `_R`). `root` sits on the floor at the origin. Figure faces +Z, its left is +X. Rest pose is an A-pose (arms 50 deg below horizontal, palms toward thighs). Every bone has IDENTITY rest rotation; rest local position = head minus parent head.
Exports: `BONES` (name, parent, head, tail, dir, length, axes {flex, abd, twist}, limits), `BONE_INDEX`, `BONE_BY_NAME`, `SPINE_CHAIN`, `FINGERS`, `SIDES`, `LANDMARKS` (lena, biba, navel, sternum: bone + rest world point), `buildSkeleton(THREE) -> {bones, byName, root, skeleton}`, `jointQuat(THREE, name, flexDeg, abdDeg, twistDeg, out?, clamp=true) -> Quaternion` (anatomical sign conventions documented at the top of the file).

## Figure API (src/figure.js, builder A)
```js
export async function createFigure(THREE, { material = 'charcoal', role = 'soloist' } = {}) -> Figure
Figure = {
  object3d,            // THREE.Group; contains the SkinnedMesh and the root bone. Place/rotate this for world placement.
  mesh,                // THREE.SkinnedMesh (castShadow + receiveShadow on)
  bones, byName,       // from buildSkeleton(THREE): the engine writes bone.quaternion / pelvis+root position
  setMaterial(name),   // 'charcoal' | 'plaster' | 'graphite'
  setFlesh({ gain, stiffness, damping }), // secondary flesh motion; gain 0 = rigid
  setGlow(points),     // [{ bone, offset:[x,y,z] (bone-local meters), radius, intensity 0..1 }]; [] clears. Sensation map.
  setHeadVisible(bool),// false in first-person Join mode (hides head + neck verts to avoid clipping)
  update(dt),          // call once per frame AFTER the engine posed the bones (flesh springs, glow uniforms)
  dispose(),
}
```

## Motion engine API (src/motion/engine.js, builder C)
```js
export function createEngine(THREE, { vocab }) -> Engine
Engine = {
  addPerformer(figure, { seed = 1, role = 'soloist', variation = 0.5 }) -> id   // participant gets its own seed: same cues, own interpretation
  removePerformer(id),
  setLayer(id, target),   // target 0..1. 0 releases with that quality's release envelope. Unknown ids are ignored.
  toggleLayer(id, defaultIntensity = 0.7),
  releaseAll(),
  getLayers() -> [{ id, target, value, addedAt }], // value = current enveloped intensity; ordered by addedAt
  accent(id),             // one-shot accent for kind 'accent' words (e.g. quick/explosive)
  getActivity(performerId?) -> { regions: { center, pelvis, spine, arms, hands, legs, feet, head, flesh }, energy, tempo, dominant },
                          // all 0..1 except tempo (Hz-ish) and dominant (vocab id or null); used by cameras, audio, UI meters
  getGlowPoints(performerId) -> [...] // feed to figure.setGlow when the sensation map is on
  getFleshParams(performerId) -> { gain, stiffness, damping } // feed to figure.setFlesh
  update(dt, time),       // poses every performer's bones
  on(event, cb),          // 'layers' (array as getLayers) whenever targets change
}
```
The body never fully stops (Gaga classes never stop): with zero layers there is still breath and a quiet listening sway.

## Vocabulary data (src/vocab.js, integrator)
```js
export const VOCAB = [{ id, word, tier /*1 intro, 2 extended*/, region /*center|pelvis|spine|extremities|flesh|whole|texture*/,
  kind /*'generator'|'modifier'|'accent'*/, gloss /*<=8 words*/, meaning /*1-3 sentences*/, cue /*paraphrased teacher cue*/,
  sensation /*where you feel it*/, bodyMap /*landmark ids: lena|biba|luna|spine|flesh|feet|head|hands*/, key /*shortcut or null*/ }]
export const CLASS_SCRIPTS = [{ id, title, minutes, steps: [{ t /*sec*/, say, set: { [id]: intensity }, release: [id] }] }]
```
`src/vocab.js` starts as a provisional list and gets replaced with researched content; code to the schema, never hardcode words.

## Studio / Post / Cameras API (src/studio/*, builder B)
```js
export function createStudio(THREE, { renderer, scene, quality = 'high' }) -> Studio
Studio = { update(dt, time), bounds: { minX, maxX, minZ, maxZ }, floorY: 0, soloistSpot: Vector3, participantSpot: Vector3, sunDirection: Vector3, setQuality(level) }

export function createPost(THREE, { renderer, scene, camera, quality = 'high' }) -> Post
Post = { render(dt), setSize(w, h), setCamera(cam), setQuality('high'|'medium'|'low'), setGrade({ saturation /*0..1, default 0.08*/, grain, vignette }) }

export function createCameraRig(THREE, { camera, dom, studio }) -> Cameras
Cameras = {
  mode, setMode('orbit'|'walk'|'join'|'director'), cycle(),
  update(dt, { activity, soloist /*Figure*/, participant /*Figure or null*/ }),
  focus(boneName),        // orbit target eases to that bone of the soloist (click-to-follow)
  on('mode', cb),
}
```

## UI / Teacher / Audio (src/ui/*, builder D)
```js
export function createUI({ vocab, scripts, engine, cameras, audio, figures, post, studio }) -> UI   // builds DOM over the canvas
UI = { update(dt), settings /* { sensationMap, sound, material, quality } */, on('settings', cb) }
export function createTeacher({ engine, scripts }) -> Teacher  // subtitles only, no voice (user decision)  // { start(scriptId), pause(), resume(), stop(), update(dt), state, on('cue'|'end', cb) }
export function createAudio() -> Audio // { start() (after a user gesture), setEnabled(bool), setVolume(0..1), update(dt, activity, layers) }  // music only
```

## Frame order (src/main.js, integrator)
dt (wall clock, clamped) -> ui.update -> teacher (inside ui) -> engine.update -> figure.update (each) -> studio.update -> cameras.update -> post.render -> audio.update.

## Builder report format (return to integrator, 150-300 words)
Files touched with line counts; API `DEVIATION:` notes; screenshot paths that prove it works; known issues; what you'd do next.

## Training layer (v2, added after the user's "make it a 10/10 training product" brief)
Goal: a learner can watch any word from the angle and speed where its detail is visible, understand what to look for, and get prompts to explore in their own body. The app never claims to assess the learner. The dancer is labelled as an illustration (`ILLUSTRATION_NOTE`), never as correct form.
- Vocab additions (src/vocab.js): each entry has `lookFor[]` (what the animation shows), `explore[]` (questions for the learner's body), `confidence` ('A'|'B'|'C' research grade), `show: { view, speed, trails?, map? }` ("Show me" preset). New exports: `ILLUSTRATION_NOTE`, `GAGA_VS_CLASS` ([{ gaga, typical }]).
- `app` object (src/main.js, integrator) passed to `createUI({ ..., app })`:
  `app.setSpeed(x)` (0.25 | 0.5 | 1; slows the dancer, flesh and trails, never the camera or UI), `app.speed`, `app.setPaused(bool)`, `app.paused`, `app.step()` (advance 1/30 s of dancer time while paused), `app.setTrails(bool)`, `app.trails`, `app.study(view)` (calls `cameras.study`), `app.show(id)` (applies a word's `show` preset: view, speed, trails, sensation map).
- Cameras (builder B): `cameras.study(view)` with views `front | side | back | three | hands | feet | spine | pelvis | overhead`. Switches to orbit mode, eases (about 1.2 s) to a framing that tracks the soloist's bones for that view, then the user can keep orbiting from there. `cameras.studyViews` = [{ id, label }]. `cameras.on('study', cb)`.
- Trails (builder B, new file `src/studio/trails.js`): `createTrails(THREE, { scene, figure, bones = ['hand_L','hand_R','head','pelvis','foot_L','foot_R'] })` -> `{ setEnabled(bool), enabled, update(dt), clear() }`. Thin ink-coloured ribbons showing the last ~1.5 s of each bone's path, fading out; must read on the bright floor and stay subtle. dt passed in is dancer time (so trails slow down with speed).
- Round 3: `cameras.setInsets({ top, right, bottom, left })` (CSS px of screen covered by UI; framings centre the dancer in the visible remainder). UI calls it on every panel change. Figure gains dancewear material zones (shorts, tank top).

## Wave 4 (2026-12-09): places, new words, dials, class, echoes, replay, hardening
Ownership this wave:
| Area | Files | Owner |
|---|---|---|
| Places, light, echoes, trails tone, camera re-targeting | `src/studio/*.js` (studio, post, cameras, trails), new `src/studio/locations/*.js`, new `src/studio/echoes.js`, `src/figure.js` (ghost material only), `dev/studio-test.html` | studio builder |
| New words, dials, impulse, ensemble role | `src/motion/*.js`, `dev/motion-lab.mjs`, `dev/motion-lab.html`, `dev/lab/metrics.js`, the NEW entries and the new class script in `src/vocab.js` (append only; do not edit existing entries) | motion builder |
| UI for all of the above, audio ambience | `src/ui/*.js` (may add new files under `src/ui/`), `src/styles.css`, `src/index.html` | UI builder |
| Bootstrap, app API, replay, capture, share URL, pointer, hardening, transcript aliases | `src/main.js`, new `src/replay.js`, `src/transcript.js`, `build.mjs`, `CONTRACT.md`, `dev/*` not listed above | integrator |

### Places (studio builder)
```js
// src/studio/studio.js
export const LOCATIONS = [ // order = picker order
  { id: 'studio',   name: 'Daylight studio', blurb: 'Tall windows, sun on the floor, curtained mirrors.', lightLabel: 'Sun' },
  { id: 'cyc',      name: 'White room',      blurb: 'A white cyclorama curving from floor to wall. The body and its shadow.', lightLabel: 'Key light' },
  { id: 'blackbox', name: 'Black box',       blurb: 'A dark theater and one light from above.', lightLabel: 'Spotlight' },
  { id: 'rooftop',  name: 'Rooftop at dusk', blurb: 'Concrete deck, low sun, a city in haze.', lightLabel: 'Sun height' },
  { id: 'shore',    name: 'Shore at dawn',   blurb: 'Wet sand, slow water, first light.', lightLabel: 'Dawn' },
];
export function createStudio(THREE, { renderer, scene, quality = 'high', location = 'studio' }) -> Studio
Studio = { ...everything it has today (bounds, floorY, ceilingY, soloistSpot, participantSpot, sunDirection, sun, hemi, shafts, softShadows, obstacles, time, quality, setQuality, update, dispose),
  location,            // id
  tone,                // 'light' | 'dark' (dark surroundings: trails, echoes and UI chrome switch to chalk on dark)
  figureMaterial,      // 'charcoal' | 'plaster' | 'graphite': what reads best here (black box: 'plaster')
  grade,               // object for post.setGrade (saturation, grain, vignette, exposure, contrast, tone)
  ambience,            // 'room' | 'hall' | 'open' | 'sea' (audio hint)
  ensembleSpots,       // 5 x { pos: Vector3, facing: radians (rotation.y so the dancer faces the soloist) }, inside bounds, clear of obstacles, 1.3 m+ apart
  light, lightLabel,   // current light value 0..1 (default per place), label for the slider
  setLight(v),         // 0..1, must be cheap enough to call every pointermove (defer heavy rebakes to ~250 ms after the last call)
  dispose(),           // removes every object, light, texture, env map, fog and background it added; restores scene.environment/background/fog to null
}
// cameras.js
cameras.setStudio(studio) // re-read bounds, ceiling, soloistSpot, participantSpot, obstacles; clamp the current camera into the new room; keep the mode
// trails.js, echoes.js
trails.setTone('light' | 'dark'); echoes.setTone('light' | 'dark')
// src/studio/echoes.js (new): multiple exposure, Marey-style frozen copies of the soloist fading out
export async function createEchoes(THREE, { scene, figure, count = 7, interval = 0.18 }) -> Echoes
Echoes = { enabled, setEnabled(bool), setCount(n /*0..12*/), setInterval(s), setTone(t), update(dt /*dancer time*/), clear(), dispose() }
```
Swapping places: main calls `old.dispose()`, then `createStudio(..., { location })`, then `cameras.setStudio`, `post.setGrade(studio.grade)`, figure material, trails/echoes tone, `audio.setAmbience?.(studio.ambience)`. Post keeps reading `scene.userData.gagaStudio` (the new studio sets it). A place that has no sun shafts sets `shafts.enabled = false`.

### Motion (motion builder)
```js
engine.setDials({ size, tempo, level })   // size 0.5..1.6 (default 1): amplitude of every generator; tempo 0.6..1.6 (default 1): rate of the movement itself (NOT playback speed); level -1..1 (default 0): -1 = low, deep knees and reaches toward the floor, +1 = high, long legs, reaches up. Eased over ~0.8 s, never a pose jump.
engine.getDials() -> { size, tempo, level }
engine.impulse(performerId, boneName, strength = 1) -> boolean // a movement that starts at that bone and travels through the body (toward the center, then out through the other limbs) over ~1.5-2.5 s, then dissolves into whatever is playing. Works with zero layers. Unknown bone: nearest sensible ancestor. Returns false if the performer is unknown.
engine.addPerformer(fig, { seed, role: 'ensemble', variation }) // a class member: same layers, own interpretation; gaze favors the soloist (kagami: catch the teacher's quality, each body in its own way)
```
New words (VOCAB entries appended with the full schema used by existing entries: lookFor, explore, confidence, show, etc., written from research/vocabulary.md, never invented): `oba` (traveling stuff, ripple segment to segment), `rope` (rope of the arms: one line across the back, impulse travels hand to hand), `engines` (far-away engines: initiation migrates to shoulder, rib, hip, head), `weight` (sense the weight of parts: weighted parts bound and sustained, others light), `space` (space between body parts: joints open, small articulations in odd places), `soft` (texture opposite of thick: free flow, light, sustained). Plus one class script that teaches them. Each new word passes the motion lab bar (no snaps added, penetration 0, slide under 3.5 mm, COM outside under 6%, its own generator share visible) and existing scenario numbers stay within noise.

### App API (integrator, src/main.js, passed to createUI as `app`)
```js
app.locations            // LOCATIONS
app.location, app.tone   // current place id, 'light'|'dark'
app.setLocation(id) -> Promise   // resolves after the swap; rejects and keeps the old place on failure. UI shows its own veil before calling and hides it after.
app.light, app.setLight(v)       // 0..1 for the current place
app.dials, app.setDials(partial), app.resetDials()
app.ensemble, app.setEnsemble(n /*0..5 extra dancers*/) -> Promise
app.echoes, app.setEchoes(bool)
app.replay = { active, duration /*s recorded, up to 30*/, position /*s*/, playing, loop /*[a,b]|null*/, enter(), exit(), seek(s), play(), pause(), setLoop(a, b), clearLoop(), on('change', cb) }
app.capture() -> Promise<Blob>   // PNG of the current frame; UI adds .is-capturing to hide chrome first and removes it after
app.shareUrl() -> string         // ?place=&words=id:level,...&dials=size,tempo,level ; main applies these params on load
app.on('impulse', cb)            // { bone } after a click starts a movement
Pointer: click (or tap) on the soloist = engine.impulse at the nearest bone; double-click = cameras.focus (the old click behavior).
```

## Wave 5 (2026-12-09): travel through the room (walk, strut, run) with words layered on top

Ownership: motion builder owns src/motion/* and dev/lab/*, dev/motion-lab.*; UI builder owns src/ui/* and src/styles.css; integrator owns src/main.js, src/studio/cameras.js follow, dev/selftest.mjs, CONTRACT.md.

### Motion (engine additions, world space, metres; heading in radians with the three.js convention, 0 faces +Z, same as object3d.rotation.y)

- `engine.setWorld({ bounds:{minX,maxX,minZ,maxZ}, obstacles:[{minX,maxX,minZ,maxZ}] })`: the room from the studio, called by main on every place change.
- Each performer's home frame is its `figure.object3d` world placement. main may move object3d (place change, class resize) and then calls `engine.resetTravel(id)`, which snaps the performer back to its home spot and facing.
- `engine.setGait(id | 'all', 'walk' | 'strut' | 'run')`: the style used while traveling. Default 'walk'.
- `engine.walkTo(id, {x,z} | null)`: world target. Returns the target actually used (clamped out of walls and obstacles) or null. null cancels. Arrival within 0.25 m; the last step closes the feet into the dance stance and the words carry on at the new spot.
- `engine.steer(id, {x,z} | null)`: world direction; its length (0..1) is the fraction of the gait's speed. Cancels walkTo and wander for that performer. null releases: slow down and stop within 2 steps.
- `engine.setWander(id | 'all', bool)`: the performer picks its own destinations around the room and dances in place 1.5 to 5 s between legs. Deterministic per seed.
- `engine.comeBack(id | 'all')`: walkTo the home spot, then turn to the home facing.
- `engine.getTravel(id)` -> `{ x, z, heading, speed, moving, gait, mode: 'idle'|'goto'|'steer'|'wander', target }` (may reuse one object).
- Gait owns foot placement, leg swing, pelvis translation and heading. Words keep the trunk, arms, head and flesh. Arm swing and trunk counter-rotation ride on top, scaled down when the word is using the arms. Words shape the gait (thick and weight heavier, float and soft lighter, groove bounces, shake rides on top, hotfloor quick and light). Foot words yield while moving and come back when the body stops.
- Planted feet do not slide. The root bone may move (replay records every bone); figure.object3d is never moved by the engine.
- Walls are kept at 0.45 m, obstacles padded 0.35 m, performers keep 0.7 m between pelvis centres, the Join figure counts as an obstacle.
- No travel command means no change: every older lab scenario stays bit-identical. Same seed plus the same command timeline gives the same motion. Reseed keeps position and heading.

### App API (integrator)

- `app.gait`, `app.setGait(name)` (soloist and class), `app.wander`, `app.setWander(bool)`, `app.walkTo({x,z})`, `app.comeBack()`, `app.travel()` (soloist travel state), event `'travel'` `{ gait, wander, moving, mode }`.
- main.js: a click or tap on the floor (not on a body) sends the soloist there and drops a floor marker; W A S D and arrow keys steer relative to the camera in orbit and director views (not in walk or join, not while typing); Shift held runs. Share link carries `gait=` and `wander=1`.
- UI: a Travel group with Walk, Strut and Run chips, a Wander toggle, a Come back button and a one-line hint; keys G (next gait) and X (wander); help panel lists the steering keys.

### Wave 5 as built
- `walkTo` returns the clamped spot (0.59 m from walls, 0.49 m from boxes) and keeps wander on: a wandering dancer resumes after arriving. The app leaves `app.wander` as it was.
- `steer` and `comeBack` turn wander off; the app turns it off for the class too when steering starts.
- `getTravel` reports the root position and an unwrapped heading; `moving` is true while preparing the first step; `speed` is 0 until stepping.
- `'all'` skips the participant, who counts as an obstacle only while visible. `resetTravel('all')` works; `setGait` returns a bool.
- A blocked `walkTo` stops by the body in the way and gives up after 3 retries.
- Starting takes about 0.3 s to settle, then the first toe off about 0.5 s later (0.3 m covered in about 1.2 s walking, 0.9 s running).
- Turning on the spot (heading error over 100 deg) pivots at up to 3.1 rad/s with quicker steps (cadence floor 1.0) and feet up to 80 deg apart; the walk takes over below 60 deg. Turn around and cover 0.3 m: about 2.2 s walking, 1.8 s running.
- A command that arrives while a stop hands the body back resumes from the planted feet in about 0.25 s (canResume/resume in gait.js); otherwise it waits for the handover and settles as before. Restart sideways after a stop: about 1.5 s to 0.3 m.
- Steering arrows: `app.steerPress(dir, down)` ('f' away from the camera, 'b' toward it, 'l', 'r') shares the keyboard's set; `app.canSteer()`; events 'steer' (the pressed set) and 'steerable' (orbit or director, no replay). A slider grabbed with the pointer never keeps the arrow keys. UI: `.steer-pad` (extras.js), lower left, above the word strip on phones.
- Passing between bodies on the move (gait.js nav): each predicts the closest approach if both keep their way (LOOK 3 s) and, under PASS 1.05 m, bears off by the angle that makes up its half of the miss, eased in by urgency. Near ties go by the side the other is on now; dead ahead both bear right. Head on: the sidestep starts about 3.7 m apart (was 1.3), closest 0.86 m (was 0.74); crossing: 1.7 m (was 0.8), closest 0.9 m (was 0.71).

## Wave 6 (2026-12-10): continuous waves
- DelayLine (qualities.js) resamples onto an exact 1/60 s grid in dancer time (each sample interpolated between the last two pushes) and `read(age)` is evaluated at the current dancer time minus age with a Catmull-Rom cubic. Before, a read only moved on frames that pushed a sample, so at slow dancer tempo every delayed copy (snake, lena, rope, engines) moved, held, then jumped. Spine jerk p99 in the snake fell from about 400 to about 90 deg/s^3.
- Snake: pure sines (the 0.5 Hz noise riding on the wave is gone; rate and size still drift over tens of seconds), 0.34 s per spine segment (about half a wavelength on the trunk, phase 0.45 to 0.53), then 0.2 s per segment through neck01, neck02 and the head with smaller gains (5, 4.2, 3.4 side; 7, 6, 5 front), so the head finishes the wave instead of lolling with the chest. The chest's tilt feeds a second delay line and reaches the upper arm (0.22 s), the elbow and forearm (0.45 s) and the wrist (0.7 s). Read delays glide through two critically damped stages (w 1.6/s), so an engine change re-roots the wave over a few seconds without replaying history backwards.
- pulse() (travel.js, used by rope flicks, body clicks and step pulses) builds each lobe from two minimum-jerk (smootherstep) halves as wide as the old raised cosine: zero velocity and zero acceleration at the onset and the end.
- First screen: 01 Explore the World of Gaga (primary, 'Start here'), 02 Start a guided class, 03 Study one word, 04 Play a transcript. Path buttons carry `data-path` (explore, class, study, transcript).
- Hands-on pass (2026-12-11, driving a real browser): the first screen scrolls instead of clipping and fits 1280x800 (smaller title, tighter rows on desktop screens under 900 px tall); the tour card and the class captions sit above the steering arrows on desktop (`--col-bottom-l`, placeCoach), and on phones the arrows sit above the caption card during a class; the orbit camera remembers the distance the viewer chose (`prefDist`, changed only by a zoom or a focus) and eases back out to it after a wall squeezed it while following; Shift pressed with or just before an arrow now runs (main.js tracks `shiftDown`).
- Upper-arm twist pass (2026-12-11): three sources of a sudden twist in the upper arm, found with per-channel jerk traces. (1) engine.js switched the raised-arm roll limit on at 90 deg elevation, so the roll target jumped; it now fades in between 82 and 98 deg, and the elbow cap below 60 deg rises continuously (it jumped from 85 to no cap). (2) rig.js limited the final roll with softClamp, whose corner at 66 deg changed the roll's acceleration in one frame; it now uses `rollLimit` (x / (1 + |x/92|^6)^(1/6)), with a third derivative 7x smaller and continuous. (3) the arm collision follower engaged at 48, so an arm swinging back past the hip was stopped in about 2 frames; it now senses the body 2 cm early with a soft push (`COL_AHEAD`, `COL_SOFT`) and engages at 36, lets go at 16, blended. Upper-arm max jerk: float 25058 to 6145, rope 26675 to 17319, lena 19970 to 12219 deg/s^3; arm jerk kurtosis float 34.5 to 27.2, snake+float 25.6 to 11.4, soft+float 56.6 to 39.3. Deepest arm overlap with the torso volumes rises about 5 mm (31 to 36 mm in rope); resting hand positions are unchanged. Lab baseline dev/lab/wave7.json: soft+float now passes the bar, the 2 remaining bar failures are the pre-existing ones, travel 56/56.
- Addresses and landing pass (2026-12-11): every way in has a path under the bare address: `explore`, `class/<id>` (bare `class` starts the first class), `study/<word>` (an open study card shows as its word; closing it returns to the section), `transcript`. Entering from the first screen pushes the path; class start, class end and cards replace it; the browser back button and the logo (`.brand`, now a link to the bare address) return to the first screen with only the landing word on (`goHome` in ui.js). build.mjs writes a small page per path (explore.html, transcript.html, class/*.html, study/*.html) with its own title, description and og tags, which hands the path to the app as `?route=`; 404.html does the same for anything else. Addresses are off in the artifact build (`GAGA_ROUTES = false`) and on the unbundled /src/ and /dev/ pages. Test the built page with `node dev/serve.mjs` (port 5182, answers like GitHub Pages) and `node dev/selftest.mjs http://127.0.0.1:5182/`. The landing word is groove (was float, the first word of the first class); a guided class releases it unless the class starts with it. The word list shows every word by default; 'Collapse list' keeps the first-class words and is remembered (`gaga-world:words-more:v1`). Phones get a wash that follows the first-screen text. The self test steering step now steers toward the middle of the room (it used to steer into the wall the step before walked to).
