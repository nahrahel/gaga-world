// Parser check: node dev/transcript-check.mjs. Prints each transcript as steps (time, line, sets, releases) and fails on a broken expectation.
import { parseTranscript, SAMPLE_TRANSCRIPT } from '../src/transcript.js';
import { VOCAB } from '../src/vocab.js';
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
let bad = 0;
const expect = (ok, msg) => { if (!ok) { bad++; console.log('  FAIL', msg); } };
function run(name, txt, check) {
  const r = parseTranscript(txt, VOCAB);
  console.log(`\n== ${name}: kept ${r.kept}, dropped ${r.dropped}, timed ${r.timed}, ${r.durationSec} s, found ${r.found.map((f) => f.id + ' x' + f.count).join(', ')}`);
  for (const s of r.script.steps) console.log(fmt(s.t).padStart(5), (s.say || '(auto)').slice(0, 56).padEnd(56), JSON.stringify(s.set || {}), s.release ? 'release ' + s.release.join(',') : '');
  for (const w of r.warnings) console.log('  note:', w);
  const at = (re) => r.script.steps.find((s) => re.test(s.say || ''));
  check(r, at);
}
run('sample', SAMPLE_TRANSCRIPT, (r, at) => {
  expect(r.dropped === 1 && r.timed, 'sample drops the student line and keeps timestamps');
  expect(at(/More flesh/).set.flesh > 0.6, 'More flesh raises flesh');
  expect(at(/Let go of Lena/).release.includes('lena'), 'Let go of Lena releases lena');
  expect(at(/30%/).set.float === 0.3 && !at(/30%/).release.includes('float'), 'release everything keeps float at 30%');
});
run('untimed', 'Float.\nFeel the moons under your feet.\nShake. Bigger. Don\'t stop shaking.\nLet go of everything except the snake.\nNow a countdown.\nAnd float.', (r, at) => {
  expect(!r.timed && r.script.steps.every((s, i, a) => i === 0 || s.t >= a[i - 1].t), 'untimed steps are spaced in order');
  expect(at(/Bigger/).set.shake > 0.6, 'a bare "Bigger." raises the word before it');
  expect(r.script.steps.some((s) => !s.say && s.release && s.release.includes('countdown')), 'countdown releases itself');
});
run('srt', '1\n00:00:01,000 --> 00:00:04,000\nFloat in water.\n\n2\n00:00:30,500 --> 00:00:33,000\nFind the quake, 80 percent.\n\n3\n00:01:10,000 --> 00:01:12,000\nRelease the quake. Melt slowly.', (r, at) => {
  expect(r.timed && r.script.steps[0].t === 0, 'SRT times start at 0');
  expect(at(/quake, 80/).set.quake === 0.8, 'percent sets the level');
  expect(at(/Release the quake/).release.includes('quake') && at(/Melt/).set.melt, 'release then set in one line');
});
run('no words', 'Hello everyone.\nWelcome to class.', (r) => {
  expect(r.script.steps[0].set.float === 0.5 && r.warnings.length === 1, 'no Gaga words falls back to float');
});
run('speakers', 'Ana: Welcome, start with float.\nBen: ok\nAna: Find lena.\nBen: like this?\nAna: Biba, away from the sit bones.', (r) => {
  expect(r.kept === 3 && r.dropped === 2, 'the most frequent speaker is the teacher');
});
run('new words', 'Find the oba.\nRope of the arms.\nFar-away engines.\nSense the weight of your arms.\nSpace between the joints.\nSoft. Softer.\nThe engine low in the belly, lena.', (r, at) => {
  expect(['oba', 'rope', 'engines', 'weight', 'space', 'soft'].every((id) => r.found.some((f) => f.id === id)), 'all six new words are found');
  expect(at(/Softer/).set.soft > 0.6, '"Softer" raises Soft');
  expect(at(/lena/).set.lena && !at(/lena/).set.engines, 'the engine in the belly is Lena');
});
run('travel', 'Start walking in the space. Keep the float.\nLet the shake run up the spine.\nNow run!\nKeep strutting, chest up.\nFind your spot. Stand still.\nCome back to your spot.', (r, at) => {
  expect(at(/walking/).travel?.gait === 'walk' && at(/walking/).set?.float, 'walking in the space walks, and float still sets');
  expect(!at(/shake run/).travel, 'a shake that runs up the spine stays a word');
  expect(at(/Now run/).travel?.gait === 'run' && at(/strutting/).travel?.gait === 'strut', 'run and strut cues');
  expect(at(/Stand still/).travel?.stop && at(/Come back/).travel?.home, 'stop and come back');
});
console.log(bad ? `\n${bad} failed` : '\nall checks pass');
process.exit(bad ? 1 : 0);
