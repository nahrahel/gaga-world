// extras.js: the Wave 4 controls (places, light, class size, body dials, echoes, replay, photo, share, touch hints).
// Built by createUI, which hands over its small helpers. Everything talks to the integrator's `app` API (CONTRACT.md, "App API").
// Defensive by design: a missing or failing part of the API only disables its own control.

const PLACE_LOOK = {
  studio: { tone: 'light', veil: '#e8e7e2' },
  cyc: { tone: 'light', veil: '#f1f1ef' },
  blackbox: { tone: 'dark', veil: '#09090a' },
  rooftop: { tone: 'dark', veil: '#5f5560' },
  shore: { tone: 'light', veil: '#aeb8b6' },
};
const DIALS = [
  { k: 'size', label: 'Size', min: 0.5, max: 1.6, def: 1, fmt: (v) => `${v.toFixed(1)}×`, tip: 'How large every movement is. 1 is the default.' },
  { k: 'tempo', label: 'Tempo', min: 0.6, max: 1.6, def: 1, fmt: (v) => `${v.toFixed(1)}×`, tip: 'How fast the movement itself runs. Playback speed in the study bar is a separate control.' },
  { k: 'level', label: 'Level', min: -1, max: 1, def: 0, fmt: levelWord, ends: ['Low', 'High'], tip: 'From close to the floor, deep in the knees, to tall and reaching up.' },
];
function levelWord(v) { return v <= -0.66 ? 'low' : v < -0.15 ? 'lower' : v <= 0.15 ? 'middle' : v < 0.66 ? 'higher' : 'high'; }
const CLASS_SIZES = [[1, 0, '1'], [3, 2, '3'], [6, 5, '6']];
const HINT_KEY = 'gaga-world:touch-hint:v1';
const BODY_KEY = 'gaga-world:body-open:v1';
const KAGAMI_TIP = 'In class you watch the teacher and catch the quality, each body in its own way. Each body here is its own take on the same words.';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pad2 = (n) => String(n).padStart(2, '0');
const clock = (s) => `${Math.floor(s / 60)}:${(Math.max(0, s) % 60).toFixed(1).padStart(4, '0')}`;

// A part of the body in plain words, from a bone name.
export function partName(bone) {
  const b = String(bone || '');
  const side = /_L$/.test(b) ? 'left' : /_R$/.test(b) ? 'right' : '';
  const base = b.replace(/_[LR]$/, '').toLowerCase();
  const of = (w) => (side ? `${side} ${w}` : w);
  if (/^(hand|palm|wrist)/.test(base) || /(thumb|index|middle|ring|pinky|pinkie|finger)/.test(base)) return of('hand');
  if (/^(foot|ankle|toe|ball|heel)/.test(base)) return of('foot');
  if (/^(forearm|lowerarm)/.test(base)) return of('forearm');
  if (/^(upperarm|arm|elbow)/.test(base)) return of('upper arm');
  if (/^(clavicle|shoulder)/.test(base)) return of('shoulder');
  if (/^(shin|calf|knee)/.test(base)) return of('shin');
  if (/^(thigh|hip|leg)/.test(base)) return of('thigh');
  if (/^head/.test(base)) return 'head';
  if (/^(neck|jaw)/.test(base)) return 'neck';
  if (/^pelvis/.test(base)) return 'pelvis';
  const sp = /^spine0?(\d)/.exec(base);
  if (sp) { const n = +sp[1]; return n <= 2 ? 'lower back' : n <= 4 ? 'chest' : 'upper back'; }
  if (/^(spine|chest|torso)/.test(base)) return 'chest';
  return 'body';
}

export function createExtras(c) {
  const { host, chrome, app, el, icon, svg, store, safe, toast, reduced, compact, bus } = c;
  const x = {};
  const touch0 = host.classList.contains('is-touch');
  const R = app.replay || {};
  const locations = () => (Array.isArray(app.locations) ? app.locations : []);
  const lookOf = (id) => PLACE_LOOK[id] || { tone: app.tone || 'light', veil: app.tone === 'dark' ? '#09090a' : '#e8e7e2' };
  const placeById = (id) => locations().find((p) => p.id === id);

  // ---- veil, flash, tone --------------------------------------------------------------------------
  const veil = el('div', { class: 'veil', 'aria-hidden': 'true' });
  const flash = el('div', { class: 'flash', 'aria-hidden': 'true' });
  host.prepend(veil);
  host.append(flash);
  function syncTone() { host.dataset.tone = app.tone === 'dark' ? 'dark' : 'light'; }
  syncTone();

  // ---- share (settings popover and photo sheet) ---------------------------------------------------
  function makeShare() {
    const input = el('input', { class: 'share-input', type: 'text', readonly: true, 'aria-label': 'Link, select and copy by hand' });
    const row = el('div', { class: 'share-fallback', hidden: true }, el('span', { class: 'share-note', text: 'Copy this link by hand:' }), input);
    const btn = el('button', {
      class: 'btn btn-line btn-share', type: 'button', 'data-tip': 'Copy a link that restores this place, these words, the body dials and the class size.',
      onclick: async () => {
        const url = safe(() => app.shareUrl());
        if (!url) { toast('The link could not be made.'); return; }
        try { await navigator.clipboard.writeText(url); row.hidden = true; toast('Link copied'); } catch {
          input.value = url; row.hidden = false;
          requestAnimationFrame(() => { input.focus(); input.select(); });
        }
      },
    }, icon('link'), 'Copy link');
    return { node: el('div', { class: 'share' }, btn, row), hide: () => { row.hidden = true; } };
  }
  const settingsShare = makeShare();
  x.settingsShare = settingsShare.node;

  // ---- place picker -------------------------------------------------------------------------------
  const placeName = el('span', { class: 'place-name' });
  const placeBtn = el('button', {
    class: 'btn-top btn-place', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'Place',
    'data-tip': 'Choose the place, the light, how many dancers and how they travel. N goes to the next place.', onclick: () => c.togglePanel('places'),
  }, icon('place'), placeName);
  x.placeBtn = placeBtn;

  const cardList = el('div', { class: 'place-list' });
  const lightLabel = el('span', { class: 'eyebrow', text: 'Light' });
  const lightVal = el('span', { class: 'set-val' });
  const lightInput = el('input', { class: 'dial-input', type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Light', 'data-tip': 'Move the light in this place.' });
  const lightDial = el('div', { class: 'dial vol-dial' }, el('span', { class: 'dial-track' }), lightInput);
  lightInput.addEventListener('input', () => { const v = Number(lightInput.value) / 100; lightDial.style.setProperty('--vt', v.toFixed(3)); safe(() => app.setLight(v)); });

  const classBtns = CLASS_SIZES.map(([n, extra, label]) => {
    const b = el('button', { class: 'seg-btn', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-tip': KAGAMI_TIP, onclick: () => setClass(extra) }, label);
    b.dataset.value = String(extra);
    return b;
  });
  const classSeg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Dancers' }, classBtns);
  let classBusy = false;
  async function setClass(extra) {
    if (classBusy || extra === app.ensemble) return;
    classBusy = true; classSeg.classList.add('is-busy'); classSeg.setAttribute('aria-busy', 'true');
    try { await app.setEnsemble(extra); } catch (e) { console.error(e); toast('The class could not be made. Try again in a moment.'); }
    classBusy = false; classSeg.classList.remove('is-busy'); classSeg.removeAttribute('aria-busy'); syncClass();
  }
  function syncClass() {
    const n = app.ensemble;
    for (const b of classBtns) { const on = Number(b.dataset.value) === n; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }
  }

  // ---- travel: gait chips, wander, come back ------------------------------------------------------
  const GAITS = [['walk', 'Walk'], ['strut', 'Strut'], ['run', 'Run']];
  const gaitBtns = GAITS.map(([id, label]) => {
    const b = el('button', { class: 'seg-btn', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-tip': `${label}: the way the dancer travels. G goes to the next gait.`, onclick: () => x.setGait(id) }, label);
    b.dataset.value = id;
    return b;
  });
  const gaitSeg = el('div', { class: 'seg gait-seg', role: 'radiogroup', 'aria-label': 'Gait' }, gaitBtns);
  const wanderSwitch = el('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': 'Wander', 'data-tip': 'Let the dancer choose where to go. X does the same.', onclick: () => x.toggleWander(true) }, el('span', { class: 'switch-knob' }));
  const comeBackBtn = el('button', { class: 'btn btn-line btn-comeback', type: 'button', 'data-tip': 'Walk back to the starting spot and face front.', onclick: () => safe(() => app.comeBack?.()) }, 'Come back');
  const travelHint = el('p', { class: 'set-desc travel-hint', text: touch0 ? 'Tap the floor to send the dancer.' : 'Click the floor to send the dancer. W A S D or arrows to steer, Shift to run.' });
  const travelState = el('span', { class: 'set-val travel-state' });
  const travelGroup = el('div', { class: 'set-group travel-group', role: 'group', 'aria-label': 'Travel' },
    el('div', { class: 'set-line' }, el('span', { class: 'eyebrow', text: 'Travel' }), travelState),
    gaitSeg,
    el('div', { class: 'travel-row' }, el('span', { class: 'set-title', text: 'Wander' }), wanderSwitch, comeBackBtn),
    travelHint);
  x.travelGroup = travelGroup;
  const gaitNow = () => (GAITS.some((g) => g[0] === app.gait) ? app.gait : 'walk');
  const gaitLabel = (id) => (GAITS.find((g) => g[0] === id) || GAITS[0])[1];
  function syncTravel(t) {
    const g = GAITS.some((q) => q[0] === t?.gait) ? t.gait : gaitNow();
    for (const b of gaitBtns) { const on = b.dataset.value === g; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }
    const w = t && 'wander' in t ? !!t.wander : !!app.wander;
    wanderSwitch.classList.toggle('is-on', w); wanderSwitch.setAttribute('aria-checked', w ? 'true' : 'false');
    const mode = t?.mode || safe(() => app.travel?.()?.mode) || 'idle';
    const moving = t && 'moving' in t ? !!t.moving : mode !== 'idle';
    travelState.textContent = moving ? (mode === 'wander' ? 'Wandering' : mode === 'steer' ? 'Steering' : 'Walking there') : 'Standing';
    travelGroup.classList.toggle('is-moving', moving);
  }
  // ---- steering arrows on screen: hold to walk; they light up with the arrow keys too ----------------
  const STEER = [['f', 'Forward', 'Hold to walk away from the camera.'], ['l', 'Left', 'Hold to walk to the left.'], ['b', 'Back', 'Hold to walk toward the camera.'], ['r', 'Right', 'Hold to walk to the right.']];
  const steerBtns = STEER.map(([dir, label, tip]) => {
    const b = el('button', { class: `steer-btn steer-${dir}`, type: 'button', 'aria-label': label, 'data-tip': tip }, icon('chevup'));
    const up = (e) => { if (b.dataset.held !== String(e.pointerId)) return; delete b.dataset.held; safe(() => app.steerPress?.(dir, false)); };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
      b.dataset.held = String(e.pointerId);
      safe(() => app.steerPress?.(dir, true));
    });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.dataset.dir = dir;
    return b;
  });
  const steerPad = el('div', { class: 'steer-pad', role: 'group', 'aria-label': 'Steer the dancer', 'data-tip': touch0 ? 'Hold an arrow to walk that way.' : 'Hold an arrow to walk that way. The arrow keys and W A S D do the same; Shift runs.' }, ...steerBtns);
  x.steerPad = steerPad;
  const syncSteer = (keys) => { const on = new Set(keys || []); for (const b of steerBtns) b.classList.toggle('is-on', on.has(b.dataset.dir)); };
  const syncSteerable = (on) => { steerPad.classList.toggle('is-off', !on); steerPad.inert = !on; if (!on) syncSteer([]); };
  safe(() => app.on?.('steer', syncSteer));
  safe(() => app.on?.('steerable', syncSteerable));
  syncSteerable(safe(() => app.canSteer?.()) !== false);

  x.setGait = (id) => { safe(() => app.setGait?.(id)); syncTravel({ gait: id }); };
  x.nextGait = () => {
    const i = GAITS.findIndex((g) => g[0] === gaitNow());
    const id = GAITS[(i + 1) % GAITS.length][0];
    x.setGait(id);
    toast(gaitLabel(id), 1200);
  };
  x.toggleWander = (quiet) => {
    const on = !app.wander;
    safe(() => app.setWander?.(on));
    syncTravel({ gait: gaitNow(), wander: on });
    if (!quiet) toast(on ? 'Wander on' : 'Wander off', 1200);
  };

  const placePop = el('div', { class: 'pop places', role: 'dialog', 'aria-label': 'Place, light, dancers and travel', tabindex: '-1' },
    el('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    el('div', { class: 'pop-head' }, el('p', { class: 'eyebrow ink', text: 'Place' }),
      el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'Close', 'data-tip': 'Close. Esc also works.', onclick: () => c.closePanels() }, icon('close'))),
    cardList,
    el('div', { class: 'set-group' }, el('div', { class: 'set-line' }, lightLabel, lightVal), lightDial),
    el('div', { class: 'set-group' },
      el('div', { class: 'set-line' }, el('span', { class: 'eyebrow', text: 'Dancers', 'data-tip': KAGAMI_TIP }), el('span', { class: 'set-val', text: 'Each is its own take' })),
      classSeg,
      el('p', { class: 'set-desc', text: 'Kagami, the mirror: in class you catch the teacher’s quality, each body in its own way.' })),
    travelGroup);
  x.placePop = placePop;

  function renderCards() {
    cardList.replaceChildren(...locations().map((p) => el('button', { class: 'place-card', type: 'button', 'data-id': p.id, 'aria-pressed': 'false', onclick: () => choose(p.id) },
      el('span', { class: 'place-sw', 'data-place': p.id, 'aria-hidden': 'true' }),
      el('span', { class: 'place-text' }, el('span', { class: 'place-title', text: p.name }), el('span', { class: 'place-blurb', text: p.blurb || '' })),
      el('span', { class: 'place-here', text: 'Here' }))));
  }
  function syncPlace() {
    const p = placeById(app.location);
    const name = p?.name || 'Place';
    if (placeName.textContent !== name) placeName.textContent = name;
    placeBtn.setAttribute('aria-label', `Place: ${name}`);
    for (const b of cardList.children) { const on = b.dataset.id === app.location; b.classList.toggle('is-here', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    const label = app.lightLabel || 'Light';
    if (lightLabel.textContent !== label) lightLabel.textContent = label;
    lightInput.setAttribute('aria-label', label);
    const v = app.light;
    if (document.activeElement !== lightInput) lightInput.value = String(Math.round(v * 100));
    lightDial.style.setProperty('--vt', Number(v).toFixed(3));
    lightVal.textContent = '';
    syncClass();
    syncTone();
  }
  renderCards();

  let placeBusy = false;
  async function choose(id) {
    if (placeBusy || id === app.location || !placeById(id)) return;
    placeBusy = true;
    const target = placeById(id);
    const stayName = placeById(app.location)?.name || 'this place';
    host.classList.add('is-changing-place');
    veil.style.background = lookOf(id).veil;
    veil.classList.add('is-on');
    try {
      await wait(reduced() ? 0 : 360);
      await app.setLocation(id);
      toast(target.name, 1600);
    } catch (err) {
      console.error(err);
      toast(`That place could not load, so you are still in ${stayName.toLowerCase()}.`, 3600);
    }
    syncPlace();
    await wait(reduced() ? 0 : 80);
    veil.classList.remove('is-on');
    host.classList.remove('is-changing-place');
    placeBusy = false;
    if (compact()) c.closePanels('places');
  }
  x.nextPlace = () => {
    const list = locations();
    if (list.length < 2) { toast('Only one place is open right now.', 1800); return; }
    const i = list.findIndex((p) => p.id === app.location);
    choose(list[(i + 1) % list.length].id);
  };

  // ---- body dials (inside "Now in the body") ------------------------------------------------------
  const dialRows = DIALS.map((d) => {
    const input = el('input', { class: 'dial-input', type: 'range', min: String(d.min), max: String(d.max), step: '0.01', value: String(d.def), 'aria-label': d.label, 'data-tip': d.tip });
    const val = el('span', { class: 'set-val' });
    const dial = el('div', { class: 'dial vol-dial', style: `--dt:${((d.def - d.min) / (d.max - d.min)).toFixed(3)}` }, el('span', { class: 'dial-track' }), el('span', { class: 'dial-tick', 'aria-hidden': 'true' }), input);
    input.addEventListener('input', () => safe(() => app.setDials({ [d.k]: Number(input.value) })));
    const row = el('div', { class: 'body-row' },
      el('div', { class: 'set-line' }, el('span', { class: 'eyebrow', text: d.label }), val), dial,
      d.ends ? el('div', { class: 'body-ends', 'aria-hidden': 'true' }, el('span', { text: d.ends[0] }), el('span', { text: d.ends[1] })) : null);
    return { d, input, val, dial, row };
  });
  const bodySummary = el('span', { class: 'body-summary' });
  const bodyReset = el('button', { class: 'btn-text', type: 'button', 'data-tip': 'Back to size 1, tempo 1 and a middle level.', onclick: () => safe(() => app.resetDials()) }, 'Reset');
  const bodyHead = el('button', { class: 'body-head', type: 'button', 'aria-expanded': 'false', 'data-tip': 'Size, tempo and level: shape how the same words move.', onclick: () => setBodyOpen(!bodySec.classList.contains('is-open')) },
    el('span', { class: 'eyebrow ink', text: 'Body' }), bodySummary, icon('chev', 'body-chev'));
  const bodySec = el('section', { class: 'body-sec', 'aria-label': 'Body' }, bodyHead,
    el('div', { class: 'body-panel' }, el('div', { class: 'body-inner' }, dialRows.map((r) => r.row), el('div', { class: 'body-foot' }, el('span', { class: 'stack-note', text: 'These shape every word at once.' }), bodyReset))));
  x.bodySection = bodySec;
  function setBodyOpen(on) {
    bodySec.classList.toggle('is-open', on);
    bodyHead.setAttribute('aria-expanded', on ? 'true' : 'false');
    store.set(BODY_KEY, on ? '1' : '0');
    c.queueInsets();
    setTimeout(c.queueInsets, 500);
  }
  function syncDials(d = app.dials) {
    let changed = false;
    for (const r of dialRows) {
      const v = Number(d?.[r.d.k]);
      if (!Number.isFinite(v)) continue;
      if (document.activeElement !== r.input || Math.abs(Number(r.input.value) - v) > 0.011) r.input.value = String(v);
      r.dial.style.setProperty('--vt', ((v - r.d.min) / (r.d.max - r.d.min)).toFixed(3));
      const t = r.d.fmt(v);
      if (r.val.textContent !== t) r.val.textContent = t;
      if (Math.abs(v - r.d.def) > 0.005) changed = true;
    }
    bodySec.classList.toggle('is-changed', changed);
    bodyReset.disabled = !changed;
    bodySummary.textContent = changed ? dialRows.map((r) => `${r.d.label.toLowerCase()} ${r.d.fmt(Number(r.input.value))}`).join(', ') : 'Default';
  }
  syncDials();
  if (store.get(BODY_KEY) === '1' && !compact()) setBodyOpen(true);

  // ---- study bar: echoes, replay ------------------------------------------------------------------
  const echoesBtn = el('button', { class: 'sb-btn sb-toggle', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Echoes', 'data-tip': 'Echoes: frozen copies of the dancer fade behind each move, like a multiple exposure. E key.', onclick: () => toggleEchoes() }, icon('echoes'), el('span', { class: 'sb-text', text: 'Echoes' }));
  const replayBtn = el('button', { class: 'sb-btn sb-toggle', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Replay', disabled: true, onclick: () => toggleReplay() }, icon('replay'), el('span', { class: 'sb-text', text: 'Replay' }));
  x.echoesBtn = echoesBtn; x.replayBtn = replayBtn;
  function toggleEchoes() {
    Promise.resolve(safe(() => app.setEchoes(!app.echoes))).catch(() => {});
    syncEchoes(true);
    toast(app.echoes ? 'Echoes on' : 'Echoes off', 1200);
  }
  let lastEchoes = null;
  function syncEchoes(force) {
    const on = !!app.echoes;
    if (!force && on === lastEchoes) return;
    lastEchoes = on;
    echoesBtn.classList.toggle('is-on', on); echoesBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  // Replay bar
  const rbPlay = el('button', { class: 'rb-btn', type: 'button', 'aria-label': 'Play or pause the replay', 'data-tip': 'Play or pause the replay. Space does the same.', onclick: () => x.replayPlayPause() }, icon('pause'));
  const rbCur = el('span', { class: 'rb-time', text: '0:00.0' });
  const rbDur = el('span', { class: 'rb-time rb-dur', text: '0:00.0' });
  const rbInput = el('input', { class: 'dial-input rb-input', type: 'range', min: '0', max: '0', step: '1', value: '0', 'aria-label': 'Replay position', 'data-tip': 'Drag to move through the recorded seconds.' });
  const rbBand = el('span', { class: 'rb-band', 'aria-hidden': 'true' });
  const rbDial = el('div', { class: 'dial vol-dial rb-dial' }, el('span', { class: 'dial-track' }), rbBand, rbInput);
  let rbDrag = false;
  rbInput.addEventListener('pointerdown', () => { rbDrag = true; });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) rbInput.addEventListener(ev, () => { rbDrag = false; });
  rbInput.addEventListener('input', () => safe(() => R.seek(Number(rbInput.value) / 100)));
  const rbLoop = el('button', { class: 'btn btn-line rb-loop', type: 'button', 'aria-pressed': 'false', 'data-tip': 'Loop 2 seconds around this moment. L key.', onclick: () => x.replayLoop() }, icon('loop'), 'Loop 2 s');
  const rbLive = el('button', { class: 'btn btn-solid rb-live', type: 'button', 'data-tip': 'Return to the live dancer. Esc also works.', onclick: () => x.exitReplay() }, 'Back to live');
  const replayBar = el('section', { class: 'replaybar panel', 'aria-label': 'Replay', inert: true },
    el('p', { class: 'rb-note', text: 'The dancer is replaying. Words you change take effect when you are back to live.' }),
    el('div', { class: 'rb-row' }, rbPlay, rbCur, rbDial, rbDur),
    el('div', { class: 'rb-actions' }, rbLoop, rbLive));
  x.replayBar = replayBar;

  function syncReplayState() {
    const on = !!R.active;
    host.classList.toggle('is-replaying', on);
    replayBar.inert = !on;
    replayBar.classList.toggle('is-open', on);
    replayBtn.classList.toggle('is-on', on); replayBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      const d = R.duration || 0;
      rbInput.max = String(Math.max(1, Math.round(d * 100)));
      rbDur.textContent = clock(d);
      rbPlay.replaceChildren(icon(R.playing ? 'pause' : 'play'));
      rbPlay.setAttribute('aria-label', R.playing ? 'Pause the replay' : 'Play the replay');
      const loop = R.loop;
      rbLoop.classList.toggle('is-on', !!loop); rbLoop.setAttribute('aria-pressed', loop ? 'true' : 'false');
      if (loop && d > 0) { rbBand.style.setProperty('--la', (loop[0] / d).toFixed(4)); rbBand.style.setProperty('--lb', (loop[1] / d).toFixed(4)); rbBand.classList.add('is-on'); } else rbBand.classList.remove('is-on');
    }
    c.queueInsets();
    setTimeout(c.queueInsets, 500);
    bus.emit?.('replay', on);
  }
  safe(() => R.on?.('change', syncReplayState));

  x.replayActive = () => !!R.active;
  x.enterReplay = () => {
    if (R.active) return;
    if (!(R.available >= 1)) { toast('Move for a moment first, then replay.', 2000); return; }
    safe(() => R.enter());
    syncReplayState();
  };
  x.exitReplay = () => { if (!R.active) return; safe(() => R.exit()); syncReplayState(); };
  const toggleReplay = () => (R.active ? x.exitReplay() : x.enterReplay());
  x.toggleReplay = toggleReplay;
  x.replayPlayPause = () => { if (!R.active) return; safe(() => (R.playing ? R.pause() : R.play())); };
  x.replayStep = () => { if (!R.active) return; safe(() => { R.pause(); R.seek(Math.min(R.duration, R.position + 1 / 30)); }); };
  x.replayLoop = () => {
    if (!R.active) return;
    if (R.loop) { safe(() => R.clearLoop()); return; }
    const d = R.duration, pos = R.position;
    let a = pos - 1, b = pos + 1;
    if (a < 0) { b -= a; a = 0; }
    if (b > d) { a = Math.max(0, a - (b - d)); b = d; }
    safe(() => R.setLoop(a, b));
  };

  // ---- photo --------------------------------------------------------------------------------------
  const photoBtn = el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'Take a photo', 'data-tip': 'Photo: keep this frame as an image, without the interface. P key.', onclick: () => x.takePhoto() }, icon('camera'));
  x.photoBtn = photoBtn;
  const photoImg = el('img', { class: 'photo-img', alt: 'The frame you just took' });
  const saveLink = el('a', { class: 'btn btn-solid', href: '#', download: 'gaga-world.png' }, icon('down'), 'Save image');
  const photoShare = makeShare();
  const photoSheet = el('div', { class: 'sheet-modal photo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Photo', tabindex: '-1' },
    el('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    el('div', { class: 'pop-head' }, el('p', { class: 'eyebrow', text: 'Photo' }),
      el('button', { class: 'btn-icon', type: 'button', 'aria-label': 'Close', 'data-tip': 'Close. Esc also works.', onclick: () => c.closePanels() }, icon('close'))),
    el('div', { class: 'photo-frame' }, photoImg),
    el('div', { class: 'photo-actions' }, saveLink, photoShare.node));
  x.photoSheet = photoSheet;
  let photoUrl = null, photoBusy = false, photoBlob = null;
  // Inside the Claude artifact viewer a plain download link does nothing; its downloads capability saves instead.
  // Elsewhere (GitHub Pages) window.claude is absent and the link downloads as usual.
  let viewerDownloads = null;
  try { window.claude?.use?.('downloads')?.then((d) => { viewerDownloads = d || null; }, () => {}); } catch { /* not in the viewer */ }
  saveLink.addEventListener('click', (e) => {
    if (!viewerDownloads || !photoBlob) return;
    e.preventDefault();
    viewerDownloads.save({ filename: saveLink.download || 'gaga-world.png', data: photoBlob }).then(
      () => toast('Image saved.', 1800),
      (err) => { if (err?.code !== 'declined') toast('This view cannot save files. Open the page in a browser to keep the image.', 3600); });
  });
  const dropPhoto = () => { photoBlob = null; if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = null; } photoImg.removeAttribute('src'); saveLink.removeAttribute('href'); };
  x.takePhoto = async () => {
    if (photoBusy) return;
    photoBusy = true;
    c.closePanels();
    host.classList.add('is-capturing');
    try {
      const blob = await app.capture();
      host.classList.remove('is-capturing');
      flash.classList.remove('is-on'); void flash.offsetWidth; flash.classList.add('is-on');
      dropPhoto();
      photoUrl = URL.createObjectURL(blob); photoBlob = blob;
      const d = new Date();
      saveLink.href = photoUrl;
      saveLink.download = `gaga-world-${app.location}-${pad2(d.getHours())}${pad2(d.getMinutes())}.png`;
      photoImg.src = photoUrl;
      setTimeout(() => c.showPanel('photo'), reduced() ? 0 : 260);
    } catch (err) {
      console.error(err);
      host.classList.remove('is-capturing');
      toast('The image could not be made. Try again.', 2800);
    }
    photoBusy = false;
  };

  // ---- touch the dancer: one-time hint and a caption naming the part ------------------------------
  const touch = host.classList.contains('is-touch');
  const touchHint = el('div', { class: 'hint hint-touch', role: 'status', 'aria-live': 'polite', text: touch ? 'Tap the dancer to start a movement there. Tap the floor to walk there.' : 'Click the dancer to start a movement there. Click the floor to walk there.' });
  const cap = el('div', { class: 'touch-cap', role: 'status', 'aria-live': 'polite' });
  host.append(touchHint, cap);
  let hintT = 0, capT = 0, hintShown = false;
  const hideHint = () => { clearTimeout(hintT); touchHint.classList.remove('is-on'); };
  bus.on?.('enter', () => {
    if (store.get(HINT_KEY) === 'done') return;
    hintT = setTimeout(() => {
      if (hintShown || host.dataset.cam === 'join' || host.classList.contains('is-pre')) return;
      hintShown = true; store.set(HINT_KEY, 'done');
      touchHint.classList.add('is-on');
      hintT = setTimeout(hideHint, 7500);
    }, reduced() ? 1200 : 3200);
  });
  bus.on?.('home', () => hideHint()); // back on the landing screen: a pending or showing hint goes
  safe(() => app.on('impulse', (e) => {
    hideHint(); store.set(HINT_KEY, 'done'); hintShown = true;
    const part = partName(e?.bone);
    cap.textContent = `Starting at the ${part}`;
    cap.classList.add('is-on');
    clearTimeout(capT);
    capT = setTimeout(() => cap.classList.remove('is-on'), 2000);
  }));

  // ---- events from the app ------------------------------------------------------------------------
  safe(() => app.on('place', () => { syncPlace(); x.onPlace?.(); }));
  safe(() => app.on('dials', (d) => syncDials(d)));
  safe(() => app.on('ensemble', () => syncClass()));
  safe(() => app.on('echoes', () => syncEchoes(true)));
  safe(() => app.on('travel', (t) => syncTravel(t)));
  syncTravel();
  syncPlace();
  syncClass();
  syncEchoes(true);

  // ---- panels and per-frame ----------------------------------------------------------------------
  x.panels = { places: placePop, photo: photoSheet };
  x.toggles = { places: placeBtn };
  x.onShow = (name) => { if (name === 'places') { renderCards(); syncPlace(); } hideHint(); };
  x.onHide = (name) => { if (name === 'photo') { dropPhoto(); photoShare.hide(); } if (name === 'settings') settingsShare.hide(); };
  x.busy = () => placeBusy;

  let lastAvail = -1, lastTip = '';
  x.update = () => {
    const avail = Number(R.available) || 0;
    const ready = avail >= 1 || !!R.active;
    if (replayBtn.disabled === ready) replayBtn.disabled = !ready;
    const t = ready ? `Replay the last ${Math.round(avail)} seconds, then loop a moment. B key.` : 'Replay is ready after a second of movement.';
    if (t !== lastTip) { lastTip = t; replayBtn.setAttribute('data-tip', t); }
    if (Math.round(avail) !== lastAvail) lastAvail = Math.round(avail);
    syncEchoes(false);
    if (R.active) {
      const d = R.duration || 0, pos = R.position || 0;
      if (!rbDrag) rbInput.value = String(Math.round(pos * 100));
      rbDial.style.setProperty('--vt', (d > 0 ? Math.min(1, pos / d) : 0).toFixed(4));
      const s = clock(pos);
      if (s !== rbCur.textContent) rbCur.textContent = s;
      if (R.playing !== (rbPlay.dataset.playing === '1')) { rbPlay.dataset.playing = R.playing ? '1' : '0'; syncReplayState(); }
    }
  };
  x.syncAll = () => { syncPlace(); syncDials(); syncEchoes(true); };
  return x;
}
