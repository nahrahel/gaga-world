// transcript.js: turns a pasted Gaga class transcript into a guided-class script for the teacher.
// Each kept line becomes a subtitle; Gaga words found in a line become layer changes (set, release or keep).
// Pure text in, script out: no DOM, and nothing leaves the browser.

// Words and plain-language images that point to each vocab id. Matched case-insensitively on word boundaries.
const ALIASES = {
  float: [/\bfloat(?:s|ing)?\b/, /\bin (?:the )?water\b/],
  lunas: [/\blunas?\b/, /\bmoons?\b/],
  biba: [/\bbiba\b/, /\bsit ?bones?\b/],
  lena: [/\blena\b/],
  snake: [/\bsnakes?\b/, /\bseaweed\b/],
  flesh: [/\bflesh\b/],
  balls: [/\b(?:traveling|travelling|small|little) balls?\b/, /\ba (?:small |little )?ball\b/],
  curves: [/\bcurves?\b/, /\bcircles?\b/],
  shake: [/\bshak(?:e|es|ing)\b/],
  quake: [/\bquak(?:e|es|ing)\b/],
  boil: [/\bboil(?:s|ing)?\b/, /\bspaghetti\b/],
  thick: [/\bthick\b/],
  time: [/\bplenty of time\b/, /\ball the time in the world\b/, /\bno (?:rush|hurry)\b/],
  groove: [/\bgroov(?:e|es|ing)\b/],
  silly: [/\bsilly\b/, /\bsilliness\b/],
  explosive: [/\bexplo(?:sive|sions?|de|ding)\b/, /\bbursts?\b/],
  collapse: [/\bcollaps(?:e|es|ing)\b/],
  melt: [/\bmelt(?:s|ing)?\b/],
  tashi: [/\btashi\b/, /\bglued?\b/],
  ashi: [/\bashi\b/],
  grab: [/\bgrab(?:s|bing)?\b/],
  forces: [/\bother forces\b/, /\b(?:pushed|pulled) by\b/],
  dolfi: [/\bdolfi\b/, /\bavailable\b/],
  hotfloor: [/\bhot floor\b/],
  countdown: [/\bcount(?:ing)? ?down\b/],
  oba: [/\boba\b/, /\btravel(?:l)?ing stuff\b/, /\bsomething travel(?:s|l?ing)\b/],
  rope: [/\bropes?\b/],
  // "the engine" alone is Lena's image; plural or far-away engines are their own word
  engines: [/\bengines\b/, /\b(?:far[- ]?away|other|another|new|second|small|different) engines?\b/],
  weight: [/\bweights?\b/, /\bheaviness\b/, /\bdead flesh\b/],
  space: [/\bspaces? between\b/, /\b(?:find|open|make) (?:the |some )?space\b/],
  soft: [/\bsoft(?:ness)?\b/],
};

const RELEASE = /\b(?:let go(?: of)?|release|releasing|drop|stop|no more|without|forget(?: about)?|lose)\b/g;
const NEGATED = /\b(?:don'?t|do not|never|without)\s+(?:stop|stopping)\b/;
const KEEP = /\bkeep(?:ing)?\b/;
const EVERYTHING = /\b(?:everything|all of it|all the (?:words|layers))\b/;
const UP = /\b(?:more|bigger|stronger|faster|fully|full|maximum|max|increase|everything you have)\b/;
const DOWN = /\b(?:less|smaller|softer|gentle|gently|a little|tiny|subtle|quiet|quieter|small)\b/; // 'soft' is a word of its own
const PERCENT = /\b(\d{1,3})\s?(?:%|percent)/;
const ROLE = /^(?:teacher|instructor|facilitator|ohad|t|student|participant|dancer|audience|q|a|speaker\s*\d+|s\d*)$/i;
const TEACHER = /^(?:teacher|instructor|facilitator|ohad|t)$/i;

const DEFAULT_ON = 0.6, MAX_ACTIVE = 6, SUB_MAX = 140, COUNTDOWN_HOLD = 12;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round2 = (v) => Math.round(v * 100) / 100;

// "1:23", "01:23:45", "[00:01:23.5]", "(4:05)" at the start of a line -> seconds
const STAMP = /^\s*[[(]?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,]\d{1,3})?\s*[\])]?\s*[-–:|]?\s*/;
const CUE_RANGE = /^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})(?:[.,]\d{1,3})?\s*-->/;
function stampSeconds(m) { const a = +m[1], b = +m[2]; return m[3] != null ? a * 3600 + b * 60 + +m[3] : a * 60 + b; }
function clockSeconds(s) { const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }

// Raw text -> [{ t|null, speaker|null, text }]. Handles plain lines, leading timestamps, speaker labels, SRT and WebVTT.
function readLines(text) {
  const out = [];
  let title = null, cueT = null;
  for (let raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.trim();
    if (!line) { cueT = null; continue; }
    if (/^WEBVTT\b/i.test(line) || /^NOTE\b/.test(line) || /^\d+$/.test(line)) continue;
    const range = line.match(CUE_RANGE);
    if (range) { cueT = clockSeconds(range[1]); continue; }
    const head = line.match(/^(?:#+\s*|title:\s*)(.+)$/i);
    if (head && title == null && !out.length) { title = head[1].trim(); continue; }
    let t = cueT; cueT = null;
    const st = line.match(STAMP);
    if (st && st[0].length < line.length) { t = stampSeconds(st); line = line.slice(st[0].length); }
    let speaker = null;
    const lab = line.match(/^([A-Za-z][A-Za-z0-9 .'-]{0,23}):\s+(.+)$/);
    if (lab) { speaker = lab[1].trim(); line = lab[2].trim(); }
    line = line.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (line) out.push({ t, speaker, text: line });
  }
  return { title, lines: out };
}

// Speaker labels only count when they look like roles or repeat; the teacher is the role named so, else the most frequent label.
function filterSpeakers(lines, vocabWords) {
  const counts = new Map();
  for (const l of lines) if (l.speaker) counts.set(l.speaker.toLowerCase(), (counts.get(l.speaker.toLowerCase()) || 0) + 1);
  const isLabel = (s) => !vocabWords.has(s) && (ROLE.test(s) || (counts.get(s) || 0) >= 2);
  const labels = [...counts.keys()].filter(isLabel);
  if (!labels.length) return { kept: lines.map((l) => (l.speaker ? { ...l, text: `${l.speaker}: ${l.text}` } : l)), dropped: 0 };
  const teacher = labels.find((s) => TEACHER.test(s)) || labels.sort((a, b) => counts.get(b) - counts.get(a))[0];
  const kept = []; let dropped = 0, cur = null;
  for (const l of lines) {
    const s = l.speaker && isLabel(l.speaker.toLowerCase()) ? l.speaker.toLowerCase() : null;
    if (s) cur = s;
    if (cur && cur !== teacher) { dropped++; continue; }
    kept.push(l.speaker && !s ? { ...l, text: `${l.speaker}: ${l.text}` } : l);
  }
  return { kept, dropped };
}

// Long lines become several subtitles, split at sentence ends and kept under SUB_MAX characters.
function chunk(text) {
  if (text.length <= SUB_MAX) return [text];
  const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text], out = [];
  let cur = '';
  for (const p of parts) {
    if (cur && (cur + p).length > SUB_MAX) { out.push(cur.trim()); cur = ''; }
    cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Every alias match in a lower-cased line, grouped by id (ordered by first mention). "Your bones float inside your
// flesh" is the float image, so flesh is skipped in a clause that also floats.
function findWords(lower, ids) {
  const hits = [];
  for (const id of ids) {
    const ms = [];
    for (const re of ALIASES[id] || []) for (const m of lower.matchAll(new RegExp(re.source, 'g'))) ms.push({ index: m.index, end: m.index + m[0].length });
    const keep = id === 'flesh' ? ms.filter((m) => { const [a, b] = clauseAround(lower, m.index, m.end); return !/\bfloat/.test(lower.slice(a, b)); }) : ms;
    if (keep.length) hits.push({ id, matches: keep.sort((x, y) => x.index - y.index) });
  }
  return hits.sort((x, y) => x.matches[0].index - y.matches[0].index);
}

// The clause a match sits in: from the last sentence or semicolon break before it to the next one after it.
function clauseAround(lower, i, j) {
  let a = i; while (a > 0 && !/[.;!?]/.test(lower[a - 1])) a--;
  let b = j; while (b < lower.length && !/[.;!?]/.test(lower[b])) b++;
  return [a, b];
}

function actionFor(lower, hit) {
  const [a, b] = clauseAround(lower, hit.index, hit.end);
  const before = lower.slice(a, hit.index), near = lower.slice(Math.max(a, hit.index - 28), hit.index), after = lower.slice(hit.end, Math.min(b, hit.end + 24));
  let release = false;
  for (const m of before.matchAll(RELEASE)) { if (!NEGATED.test(before.slice(Math.max(0, m.index - 10)))) release = true; }
  if (release) return { action: 'release' };
  if (KEEP.test(before)) return { action: 'keep' };
  const pc = (near + lower.slice(hit.end, b)).match(PERCENT);
  if (pc) return { action: 'set', level: clamp(+pc[1] / 100, 0.15, 1) };
  // the nearest modifier wins: just before the word, else just after it
  const up = near.match(UP), down = near.match(DOWN);
  if (up || down) {
    const ui = up ? near.lastIndexOf(up[0]) : -1, di = down ? near.lastIndexOf(down[0]) : -1;
    return { action: 'set', shift: ui > di ? 1 : -1 };
  }
  if (UP.test(after)) return { action: 'set', shift: 1 };
  if (DOWN.test(after)) return { action: 'set', shift: -1 };
  // a short sentence of its own right after ("Shake. Bigger.") shifts the word it follows
  let c = b; while (c < lower.length && /[.;!?\s]/.test(lower[c])) c++;
  let d = c; while (d < lower.length && !/[.;!?]/.test(lower[d])) d++;
  const next = lower.slice(c, d).trim();
  if (next && next.split(/\s+/).length <= 3) { if (UP.test(next)) return { action: 'set', shift: 1 }; if (DOWN.test(next)) return { action: 'set', shift: -1 }; }
  return { action: 'set' };
}

// Seconds a spoken line takes plus room to move: Gaga teachers talk, then let the room work.
function spoken(text, introduces) {
  const words = text.split(/\s+/).length;
  return clamp(words / 2.4 + 3, 4, 16) + (introduces ? 10 : 0);
}

// Travel cues: teachers often send the room walking ("Start walking in the space"). A gait verb counts only as an
// instruction to the whole body: an imperative, or a verb aimed at the room. "Let the shake run up the spine" stays a word.
const GAIT_OF = { walk: 'walk', walking: 'walk', run: 'run', running: 'run', jog: 'run', jogging: 'run', strut: 'strut', strutting: 'strut' };
const GAIT_VERB = '(walk|walking|run|running|jog|jogging|strut|strutting)';
const INSIDE = String.raw`(?!\s+(?:up|down|along|through|into|inside|across|over)\s+(?:the|your)\s+(?:body|spine|arms?|legs?|flesh|bones?|skin|back|neck|pelvis|torso|chest|head))`;
const GAIT_CUES = [
  new RegExp(String.raw`(?:^|[.!?;:]\s+)` + GAIT_VERB + String.raw`\b` + INSIDE),
  new RegExp(String.raw`\b(?:start|begin|keep|now|and|let'?s|go|everybody|everyone|you can)\s+` + GAIT_VERB + String.raw`\b` + INSIDE),
  new RegExp(GAIT_VERB + String.raw`\s+(?:in|through|around|across|into)\s+(?:the\s+)?(?:space|room|studio|floor)\b`),
];
const TRAVEL_STOP = /\b(?:stop (?:walking|running|jogging|strutting|travel(?:l)?ing)|stand still|find (?:a|your) (?:spot|place)|stay (?:on|in) (?:one|your|a) (?:spot|place))\b/;
const TRAVEL_HOME = /\b(?:come|go|walk) back to (?:your|the) (?:spot|place|start)\b/;
const TRAVEL_NEG = /\b(?:don'?t|do not|no|never|without|not)\s+$/;
function travelCue(lower) {
  if (TRAVEL_HOME.test(lower)) return { home: true };
  if (TRAVEL_STOP.test(lower)) return { stop: true };
  let best = null;
  for (const re of GAIT_CUES) {
    const m = re.exec(lower);
    if (!m || TRAVEL_NEG.test(lower.slice(Math.max(0, m.index - 12), m.index + (m[0].length - m[0].trimStart().length)))) continue;
    if (!best || m.index > best.index) best = { index: m.index, gait: GAIT_OF[m[1]] };
  }
  return best ? { gait: best.gait } : null;
}

export { travelCue };
export function parseTranscript(text, vocab = []) {
  const ids = vocab.map((v) => v.id).filter((id) => ALIASES[id]);
  const kindOf = Object.fromEntries(vocab.map((v) => [v.id, v.kind]));
  const vocabWords = new Set(vocab.flatMap((v) => [v.id, v.word.toLowerCase()]));
  const { title, lines } = readLines(text);
  const { kept, dropped } = filterSpeakers(lines, vocabWords);
  const warnings = [];

  // subtitles, each with its own timestamp if the transcript gave one
  const subs = [];
  for (const l of kept) chunk(l.text).forEach((c, k) => subs.push({ t: k === 0 ? l.t : null, text: c }));
  const timed = subs.some((s) => s.t != null);

  // vocabulary and actions per subtitle, tracking what is active so a mention of a live word reads as keep
  const active = new Map(); // id -> level, in the order they were added
  const steps = [];
  const found = new Map();
  for (const s of subs) {
    const lower = s.text.toLowerCase();
    const set = {}, release = [], words = [];
    const hits = findWords(lower, ids);
    for (const h of hits) {
      found.set(h.id, (found.get(h.id) || 0) + 1);
      // the last instruction in the line wins; a plain repeat ("Don't stop shaking") keeps an earlier level or shift
      let a = actionFor(lower, h.matches[h.matches.length - 1]);
      // "softer" turns most words down, but for Soft itself it means more
      if (h.id === 'soft' && a.shift === -1 && /\bsofter\b/.test(lower) && !/\b(?:less|smaller|gentle|gently|a little|tiny|subtle|quiet)\b/.test(lower)) a = { ...a, shift: 1 };
      if (a.action === 'set' && a.level == null && !a.shift) {
        for (let k = h.matches.length - 2; k >= 0; k--) { const e = actionFor(lower, h.matches[k]); if (e.action === 'set' && (e.level != null || e.shift)) { a = e; break; } }
      }
      const on = active.has(h.id);
      if (a.action === 'release') {
        if (on) { active.delete(h.id); release.push(h.id); }
        words.push({ id: h.id, action: 'release' });
      } else if (a.action === 'keep' && on) {
        words.push({ id: h.id, action: 'keep' });
      } else {
        const base = on ? active.get(h.id) : DEFAULT_ON;
        const level = a.level != null ? a.level : a.shift ? clamp(on ? base + a.shift * 0.2 : DEFAULT_ON + a.shift * 0.25, 0.2, 1) : base;
        if (on && level === base) { words.push({ id: h.id, action: 'keep' }); continue; }
        active.delete(h.id); active.set(h.id, level); set[h.id] = round2(level);
        words.push({ id: h.id, action: 'set' });
      }
    }
    // "let go of everything": release all but float and the words this line keeps or sets
    const everything = lower.match(EVERYTHING), rel = [...lower.matchAll(RELEASE)].filter((m) => !NEGATED.test(lower.slice(Math.max(0, m.index - 10), m.index + 12)));
    if (everything && rel.some((m) => m.index < everything.index)) {
      for (const id of [...active.keys()]) {
        if (id === 'float' || set[id] != null || words.some((w) => w.id === id && w.action === 'keep')) continue;
        active.delete(id); release.push(id); words.push({ id, action: 'release' });
      }
    }
    // "move at 30%" with no Gaga word: the whole stack moves at that level
    const pc = lower.match(PERCENT);
    if (pc && !hits.length) for (const id of active.keys()) { const v = clamp(+pc[1] / 100, 0.15, 1); active.set(id, v); set[id] = round2(v); }
    // stacks stay readable: past MAX_ACTIVE the oldest word other than float is released
    while (active.size > MAX_ACTIVE) {
      const old = [...active.keys()].find((id) => id !== 'float' && set[id] == null);
      if (!old) break;
      active.delete(old); release.push(old); words.push({ id: old, action: 'release', auto: true });
    }
    const step = { t: s.t, say: s.text, words };
    const tc = travelCue(lower);
    if (tc) step.travel = tc;
    if (Object.keys(set).length) step.set = set;
    if (release.length) step.release = release;
    steps.push(step);
  }

  // timing: given stamps are anchors (shifted so the first is 0); untimed lines are spread between anchors or estimated
  const est = steps.map((st) => spoken(st.say, st.words.some((w) => w.action === 'set' && kindOf[w.id] !== 'modifier')));
  const t0 = timed ? Math.min(...steps.filter((st) => st.t != null).map((st) => st.t)) : 0;
  let prevT = null;
  for (let k = 0; k < steps.length;) {
    if (steps[k].t != null) { steps[k].t -= t0; prevT = steps[k].t; k++; continue; }
    let j = k; while (j < steps.length && steps[j].t == null) j++;
    // untimed run k..j-1: each line waits for the previous one to be said, scaled to fit before the next stamp
    const gaps = []; for (let m = k; m < j; m++) gaps.push(m === 0 ? 0 : est[m - 1]);
    const start = prevT == null ? 0 : prevT;
    let scale = 1;
    if (j < steps.length) { const need = gaps.reduce((x, y) => x + y, 0) + est[j - 1]; scale = need > 0 ? Math.max(0, steps[j].t - t0 - start) / need : 0; }
    let c = start;
    for (let m = k; m < j; m++) { c += gaps[m - k] * scale; steps[m].t = Math.round(c * 10) / 10; }
    prevT = c; k = j;
  }
  for (let k = 1; k < steps.length; k++) if (steps[k].t < steps[k - 1].t) steps[k].t = steps[k - 1].t; // keep order

  // a countdown is a short burst: it lets go on its own after about 12 seconds unless the transcript releases it
  for (const st of steps.slice()) {
    if (st.set?.countdown == null) continue;
    const later = steps.find((x) => x.t > st.t && x.t <= st.t + COUNTDOWN_HOLD + 2 && x.release?.includes('countdown'));
    if (!later) steps.push({ t: st.t + COUNTDOWN_HOLD, say: '', release: ['countdown'], words: [] });
  }
  steps.sort((a, b) => a.t - b.t);

  const last = steps.length ? steps[steps.length - 1].t : 0;
  const durationSec = Math.round(last + Math.min(45, Math.max(20, est[est.length - 1] || 20)));
  if (!subs.length) warnings.push('Nothing to read yet. Paste the teacher\'s words, one cue per line.');
  else if (!found.size) {
    warnings.push('No Gaga words found, so the dancer keeps floating while the subtitles play.');
    if (steps.length) steps[0].set = { float: 0.5 };
  }
  if (durationSec > 20 * 60) warnings.push(`This class runs about ${Math.round(durationSec / 60)} minutes. Use Next cue to move ahead.`);
  if (dropped) warnings.push(`${dropped} ${dropped === 1 ? 'line' : 'lines'} from other speakers left out, so only the teacher's cues play.`);

  return {
    script: { id: 'transcript', kind: 'transcript', title: title || 'Your transcript', minutes: Math.max(1, Math.ceil(durationSec / 60)), steps },
    kept: subs.length, dropped, timed, durationSec, warnings,
    found: [...found.entries()].sort((a, b) => b[1] - a[1]).map(([id, count]) => ({ id, count })),
  };
}

export const SAMPLE_TRANSCRIPT = `# Sample class, written for Gaga World
[00:00] Teacher: Let's begin with float. Your bones float inside your flesh, as if you are in water.
[00:20] Teacher: Soften the knees, soften the ankles. Keep moving, even a little.
[00:40] Teacher: Feel the lunas under your feet. Press them into the floor and peel them away.
[01:05] Teacher: Wake up the lunas of your hands too. Keep the float.
[01:30] Student: Should our eyes stay open?
[01:33] Teacher: Yes, eyes open. Now find Lena, low in the belly, and let Lena move you.
[02:00] Teacher: The spine follows Lena. Connect to the snake of the spine.
[02:30] Teacher: Feel your flesh moving on your bones. More flesh.
[03:00] Teacher: Let go of Lena. Back to float. Keep the snake.
[03:30] Teacher: Find circles in the shoulders, the hips, the head.
[04:00] Teacher: Shake one point inside your torso and let the shake spread.
[04:40] Teacher: Let go of the shake. Move like you have plenty of time.
[05:20] Teacher: Release everything you do not need. Move at 30%.
[05:50] Teacher: And float.`;
