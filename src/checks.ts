/**
 * Перевірки чистої логіки — темпо-мапа, розділення рук, чанки, wait-mode.
 * Виконуються прямо в Node (`pnpm check`), без браузера й тест-раннера.
 */
import { PracticeEngine, buildChunks } from './engine/practice-engine.ts';
import { buildChordTrack, detectChord } from './model/chords.ts';
import { assignHands, groupSonorities } from './model/hand-split.ts';
import {
  aggregateHeat,
  bestAccuracy,
  isRecord,
  passAccuracy,
  previousForRegion,
  worstBars,
} from './model/progress.ts';
import {
  applyDeviceRange,
  countOutOfRange,
  foldIntoRange,
} from './model/range-fit.ts';
import { TempoMap } from './model/tempo-map.ts';
import {
  applyTrackRoles,
  defaultTrackRoles,
  isAudibleNote,
  isPlayedByUser,
  isPracticeNote,
  recomputeKeyRange,
} from './model/track-roles.ts';
import type { NoteEvent, PassRecord, Song } from './model/types.ts';
import { Layout } from './render/layout.ts';

let failed = 0;
function check(name: string, condition: boolean, detail = '') {
  if (!condition) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  } else console.log(`ok   ${name} ${detail}`);
}

// ── TempoMap ──────────────────────────────────────────────────────────────
const ppq = 480;
const tm = new TempoMap(ppq, [{ tick: 0, bpm: 120 }], [{ tick: 0, numerator: 4, denominator: 4 }], ppq * 16);
check('tick→time при 120 BPM', Math.abs(tm.tickToTime(480) - 0.5) < 1e-9, `${tm.tickToTime(480)}`);
check('time→tick обернене', Math.abs(tm.timeToTick(2) - 1920) < 1e-6);
check('такт 1 на 0', tm.barAt(0) === 1);
check('такт 2 на 1920', tm.barAt(1920) === 2);
check('barStartTick(3)', tm.barStartTick(3) === 3840);
check('snapToBar тягне назад', tm.snapToBar(2000) === 1920, `${tm.snapToBar(2000)}`);
check('snapToBar тягне вперед', tm.snapToBar(3700) === 3840, `${tm.snapToBar(3700)}`);
check('snapToBeat', tm.snapToBeat(500) === 480, `${tm.snapToBeat(500)}`);
check('довжина такту 4/4', tm.barLengthTicks(0) === 1920);
check('доль у сітці кратно 4', tm.beats.length % 4 === 0, `${tm.beats.length}`);

// Зміна темпу посеред треку: час має лишитись неперервним.
const tm2 = new TempoMap(ppq, [{ tick: 0, bpm: 120 }, { tick: 1920, bpm: 60 }], [{ tick: 0, numerator: 4, denominator: 4 }], ppq * 16);
check('до зміни темпу — 2 c', Math.abs(tm2.tickToTime(1920) - 2) < 1e-9);
check('після зміни темпу вдвічі повільніше', Math.abs(tm2.tickToTime(2400) - 3) < 1e-9, `${tm2.tickToTime(2400)}`);
check('обернене через зміну темпу', Math.abs(tm2.timeToTick(3) - 2400) < 1e-6);

// 3/4 і 6/8
const tm3 = new TempoMap(ppq, [{ tick: 0, bpm: 120 }], [{ tick: 0, numerator: 3, denominator: 4 }], ppq * 12);
check('такт 3/4 = 1440 тіків', tm3.barLengthTicks(0) === 1440);
check('такт 2 у 3/4', tm3.barAt(1440) === 2);
const tm4 = new TempoMap(ppq, [{ tick: 0, bpm: 120 }], [{ tick: 0, numerator: 6, denominator: 8 }], ppq * 12);
check('такт 6/8 = 1440 тіків', tm4.barLengthTicks(0) === 1440, `${tm4.barLengthTicks(0)}`);

// ── Акорди ────────────────────────────────────────────────────────────────
check('C-dur', detectChord([60, 64, 67]) === 'C', `${detectChord([60, 64, 67])}`);
check('a-moll', detectChord([57, 60, 64]) === 'Am', `${detectChord([57, 60, 64])}`);
check('G7', detectChord([55, 59, 62, 65]) === 'G7', `${detectChord([55, 59, 62, 65])}`);
check('Dm/F обернення', detectChord([65, 69, 74]) === 'Dm/F', `${detectChord([65, 69, 74])}`);
check('одна нота — не акорд', detectChord([60]) === null);

// ── Чанки ─────────────────────────────────────────────────────────────────
function note(pitch: number, time: number, hand: 'left' | 'right', duration = 0.5): NoteEvent {
  return {
    id: `${pitch}:${time}`, pitch, originalPitch: pitch, outOfRange: false, hidden: false,
    tick: Math.round(time * 960), durationTicks: 480,
    time, duration, audioDuration: duration, velocity: 0.8, trackIndex: 0, channel: 0,
    hand, handConfidence: 1, role: 'auto',
  };
}
const chunkNotes = [
  note(60, 0, 'right'), note(64, 0.01, 'right'), note(67, 0.02, 'right'), // акорд
  note(36, 0, 'left'),
  note(72, 1.0, 'right'),
];
const both = buildChunks(chunkNotes, new Set(['left', 'right'] as const));
check('акорд + бас = один чанк', both[0].pitches.length === 4, JSON.stringify(both[0].pitches));
check('наступна нота — окремий чанк', both.length === 2);
const rightOnly = buildChunks(chunkNotes, new Set(['right'] as const));
check('режим «права» ігнорує ліву', rightOnly[0].pitches.length === 3, JSON.stringify(rightOnly[0].pitches));

// ── Розділення рук: рівень 0 за назвами треків ────────────────────────────
function makeSong(notes: NoteEvent[], trackNames: string[]): Song {
  return {
    id: 's', title: 't', source: 'upload', ppq, tempoMap: [{ tick: 0, bpm: 120 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }], notes,
    durationTicks: 1920 * 4, keyRange: { min: 36, max: 84 },
    rawTrackInfo: trackNames.map((name, index) => ({
      index, name, instrument: 'acoustic grand piano', channel: index, program: 0,
      noteCount: 1, medianPitch: 60, minPitch: 36, maxPitch: 84,
      firstTick: 0, lastTick: 1920, isDrum: false,
    })),
  };
}
const named: NoteEvent[] = [];
for (let i = 0; i < 8; i++) {
  const hi = { ...note(72, i * 0.5, 'left'), trackIndex: 0, id: `r${i}` };
  const lo = { ...note(40, i * 0.5, 'right'), trackIndex: 1, channel: 1, id: `l${i}` };
  named.push(hi, lo);
}
const songNamed = makeSong(named, ['Right Hand', 'Left Hand']);
assignHands(songNamed);
check('рівень 0: назви треків', songNamed.notes.every((n) => (n.trackIndex === 0 ? n.hand === 'right' : n.hand === 'left')));
check('рівень 0: впевненість 1', songNamed.notes.every((n) => n.handConfidence === 1));

// ── Розділення рук: рівень 1, DP на одному треку ──────────────────────────
// Ліва: бас-октави С2/G2, права: мелодія в 4-й/5-й октаві.
const single: NoteEvent[] = [];
for (let i = 0; i < 32; i++) {
  const t = i * 0.25;
  single.push({ ...note(36 + (i % 2 ? 7 : 0), t, 'right'), id: `b${i}`, trackIndex: 0 });
  single.push({ ...note(72 + (i % 4), t, 'right'), id: `m${i}`, trackIndex: 0 });
}
single.sort((a, b) => a.time - b.time);
const songSingle = makeSong(single, ['Piano']);
assignHands(songSingle);
const lows = songSingle.notes.filter((n) => n.pitch < 50);
const highs = songSingle.notes.filter((n) => n.pitch >= 70);
check('DP: бас у ліву', lows.every((n) => n.hand === 'left'), `${lows.filter((n) => n.hand !== 'left').length} помилок`);
check('DP: мелодія у праву', highs.every((n) => n.hand === 'right'), `${highs.filter((n) => n.hand !== 'right').length} помилок`);
check('DP: впевненість висока', songSingle.notes.every((n) => n.handConfidence > 0.5));

// Впевненість має ловити саме двозначність, а не незручність.
// Самотня мелодія в середньому регістрі: «ліва чи права» — питання смаку.
const lonely: NoteEvent[] = [];
for (let i = 0; i < 12; i++) {
  lonely.push({ ...note(60 + (i % 3), i * 0.5, 'right'), id: `s${i}`, trackIndex: 0 });
}
const songLonely = makeSong(lonely, ['Piano']);
assignHands(songLonely);
check(
  'самотня мелодія позначається як сумнівна',
  songLonely.notes[0].handConfidence < 0.5,
  `${songLonely.notes[0].handConfidence.toFixed(2)}`,
);
check(
  'явна фактура бас+мелодія лишається впевненою',
  songSingle.notes.every((n) => n.handConfidence > 0.5),
);

// Оверрайд має перебити авто.
assignHands(songSingle, { songId: 's', handOverrides: { b0: 'right' }, fingerOverrides: {} });
check('оверрайд перебиває авто', songSingle.notes.find((n) => n.id === 'b0')!.hand === 'right');

// Зріз ширший за розтяг рук не має валити алгоритм.
const cluster: NoteEvent[] = [40, 52, 64, 76, 88].map((p, i) => ({ ...note(p, 0, 'right'), id: `c${i}` }));
const songCluster = makeSong(cluster, ['Piano']);
assignHands(songCluster);
check('кластер > 15 півтонів не валить DP', songCluster.notes.every((n) => n.hand === 'left' || n.hand === 'right'));

check('зрізи групуються по 40 мс', groupSonorities([note(60, 0, 'right'), note(64, 0.02, 'right'), note(67, 0.5, 'right')]).length === 2);

// ── Стрічка акордів ───────────────────────────────────────────────────────
const chordNotes = [
  note(48, 0, 'left'), note(52, 0, 'left'), note(55, 0, 'left'),
  note(53, 2, 'left'), note(57, 2, 'left'), note(60, 2, 'left'),
];
const track = buildChordTrack(chordNotes);
check('стрічка акордів C → F', track.length === 2 && track[0].name === 'C' && track[1].name === 'F', JSON.stringify(track.map((c) => c.name)));

// ── Wait-mode ─────────────────────────────────────────────────────────────
function practiceFor(notes: NoteEvent[]) {
  const engine = new PracticeEngine();
  engine.waitMode = true;
  engine.setSong(notes, new Set(['left', 'right'] as const));
  engine.resetTo(0);
  return engine;
}

const waitNotes = [
  note(60, 1, 'right'), note(64, 1.01, 'right'), // акорд на 1 c
  note(67, 2, 'right'),
];
const pe = practiceFor(waitNotes);
let passedAt = -1;
pe.onChunkPassed = (t) => { passedAt = t; };
check('до чанка не блокує', pe.update(0.5, 0) === false);
check('на чанку блокує', pe.update(1.0, 0) === true);
check('очікує обидві ноти акорду', pe.expectedPitches.length === 2, JSON.stringify(pe.expectedPitches));
pe.noteOn(60, 0.0);
check('пів-акорду ще блокує', pe.update(1.0, 0.05) === true);
check('зіграна нота зникає зі списку очікуваних', pe.expectedPitches.join() === '64', pe.expectedPitches.join());
pe.noteOn(62, 0.06); // зайва нота
check('зайва нота позначається', pe.wrongPitches.has(62));
check('зайва нота не зараховується', pe.update(1.0, 0.07) === true);
pe.noteOn(64, 0.08);
check('повний акорд розблоковує', pe.update(1.0, 0.09) === false);
check('транспорт стрибає рівно на chunk.time', passedAt === 1, `${passedAt}`);
check('обидві ноти зараховані', pe.stats.hit === 2, `${pe.stats.hit}`);

// Строгий режим: акорд має бути затиснутий ВЕСЬ одночасно.
const pe2 = practiceFor(waitNotes);
pe2.update(1.0, 0);
pe2.noteOn(60, 0.0);
pe2.noteOff(60); // відпустив першу перш ніж узяти другу
pe2.noteOn(64, 0.1);
check('арпеджо не проходить у строгому режимі', pe2.update(1.0, 0.1) === true);
check('відпущена нота повертається в очікувані', pe2.expectedPitches.join() === '60', pe2.expectedPitches.join());
pe2.noteOn(60, 0.15); // тепер тримає обидві
check('затиснуті разом — проходить', pe2.update(1.0, 0.15) === false);

// Режим 'grace' — для тих, хто любить брати акорд арпеджо.
const pe3 = practiceFor(waitNotes);
pe3.chordMode = 'grace';
pe3.update(1.0, 0);
pe3.noteOn(60, 0.0);
pe3.noteOff(60);
pe3.noteOn(64, 0.1); // 100 мс — у межах 150 мс
check('арпеджо в межах grace зараховується', pe3.update(1.0, 0.1) === false);

const pe3b = practiceFor(waitNotes);
pe3b.chordMode = 'grace';
pe3b.update(1.0, 0);
pe3b.noteOn(60, 0.0);
pe3b.noteOff(60);
check('поза grace — далі чекаємо', pe3b.update(1.0, 0.5) === true);

// Повторна нота: тримати з попереднього акорду недостатньо, треба взяти заново.
const repeated = [note(60, 1, 'right'), note(60, 2, 'right')];
const pe4 = practiceFor(repeated);
pe4.update(1.0, 0);
pe4.noteOn(60, 0);
check('перший натиск зараховує перший акорд', pe4.update(1.0, 0.01) === false);
check('повторна нота вимагає нового натиску', pe4.update(2.0, 1.0) === true);
check('утримувана клавіша не зараховується сама', pe4.expectedPitches.join() === '60');
pe4.noteOff(60);
pe4.noteOn(60, 1.2);
check('після повторного натиску проходить', pe4.update(2.0, 1.2) === false);

// Коротке стакато не має губитись між тиками планувальника.
const pe4b = practiceFor([note(60, 1, 'right')]);
pe4b.update(1.0, 0);
pe4b.noteOn(60, 0.0);
pe4b.noteOff(60); // відпустив миттєво, ще до наступного update
check('стакато зараховується попри миттєве відпускання', pe4b.update(1.0, 0.05) === false);

// Один натиск не може закрити дві ноти акорду.
const pe4c = practiceFor([note(60, 1, 'right'), note(72, 1.01, 'right')]);
pe4c.octaveTolerance = true;
pe4c.update(1.0, 0);
pe4c.noteOn(60, 0);
check('одна клавіша не закриває дві ноти акорду', pe4c.update(1.0, 0.01) === true);

// Режим «Гра»: не блокує, але рахує промахи — якщо є на чому промахуватись.
const pe5 = practiceFor(waitNotes);
pe5.waitMode = false;
pe5.trackMisses = true;
check('режим «Гра» не блокує', pe5.update(3.0, 0) === false);
check('режим «Гра» рахує промахи', pe5.stats.missed === 3, `${pe5.stats.missed}`);

// Без клавіатури це не практика, а перегляд: червоніти нема чому.
const pe5b = practiceFor(waitNotes);
pe5b.waitMode = false;
pe5b.update(3.0, 0);
check('без MIDI промахи не позначаються', pe5b.noteState.size === 0, `${pe5b.noteState.size}`);

// seek має скидати WAITING.
const pe6 = practiceFor(waitNotes);
pe6.update(1.0, 0);
check('перед скидом — чекає', pe6.isWaiting);
pe6.resetTo(0);
check('resetTo знімає WAITING', !pe6.isWaiting);
check('resetTo не лишає блокування', pe6.update(0.5, 0) === false);

// ── Діапазон клавіатури ───────────────────────────────────────────────────
function layoutFor(range: { min: number; max: number }) {
  return new Layout({
    width: 1000, height: 600, minPitch: range.min, maxPitch: range.max,
    keyboardHeight: 100, direction: 'down', lookAheadSeconds: 3,
  });
}
const full = Layout.rangeFor({ min: 60, max: 62 }, { keyboardRange: 'full', deviceRange: null });
check('«усі 88» = A0..C8', full.min === 21 && full.max === 108, JSON.stringify(full));
const fullLayout = layoutFor(full);
check('«усі 88» дає рівно 88 клавіш', fullLayout.keys.length === 88, `${fullLayout.keys.length}`);
check('«усі 88» дає 52 білі', fullLayout.keys.filter((k) => !k.black).length === 52);

const dev = { min: 36, max: 96 }; // типова 61-клавішна MIDI-клава C2..C7
const devRange = Layout.rangeFor({ min: 60, max: 62 }, { keyboardRange: 'device', deviceRange: dev });
check('режим «мій інструмент» не додає зайвих октав', devRange.min === 36 && devRange.max === 96, JSON.stringify(devRange));
check('61-клавішна = 61 клавіша', layoutFor(devRange).keys.length === 61, `${layoutFor(devRange).keys.length}`);

const noDev = Layout.rangeFor(null, { keyboardRange: 'device', deviceRange: null });
check('без калібрування — відкат до 88', noDev.min === 21 && noDev.max === 108);

const songRange = Layout.rangeFor({ min: 55, max: 79 }, { keyboardRange: 'song', deviceRange: null });
check('режим «під трек» рівняє по октавах', songRange.min % 12 === 0 && songRange.max % 12 === 11, JSON.stringify(songRange));
check('режим «під трек» вміщає всі ноти', songRange.min <= 55 && songRange.max >= 79, JSON.stringify(songRange));
const wide = Layout.rangeFor({ min: 21, max: 108 }, { keyboardRange: 'song', deviceRange: null });
check('режим «під трек» не вилазить за рояль', wide.min >= 21 && wide.max <= 108, JSON.stringify(wide));

const kb = layoutFor({ min: 21, max: 108 });
check('чорні клавіші вужчі за білі', kb.keys.find((k) => k.black)!.width < kb.whiteWidth);
check('клавіатура займає всю ширину', Math.abs(kb.keys.filter((k) => !k.black).reduce((s, k) => s + k.width, 0) - 1000) < 1e-6);
check('pitchAt повертає клавішу під курсором', kb.pitchAt(kb.keyByPitch.get(60)!.x + 1, kb.hitLineY + 10) === 60);

// ── Ролі доріжок ──────────────────────────────────────────────────────────
type TrackSpec = {
  index: number;
  program: number;
  notes: number;
  drum?: boolean;
  /** Тіки першої та останньої ноти — за ними видно, чи це партія, чи підкладка. */
  span?: [number, number];
};

function songWithTracks(specs: TrackSpec[]): Song {
  const notes: NoteEvent[] = [];
  const rawTrackInfo = specs.map((spec) => {
    for (let i = 0; i < Math.min(spec.notes, 4); i++) {
      if (spec.drum) break;
      notes.push({
        ...note(48 + spec.index + i, i * 0.5, 'right'),
        id: `t${spec.index}n${i}`,
        trackIndex: spec.index,
      });
    }
    return {
      index: spec.index, name: '', instrument: 'x', channel: spec.index,
      program: spec.program, noteCount: spec.notes, medianPitch: 60,
      minPitch: 40, maxPitch: 80,
      firstTick: spec.span?.[0] ?? 0, lastTick: spec.span?.[1] ?? 100000,
      isDrum: spec.drum ?? false,
    };
  });
  notes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
  return {
    id: 's', title: 't', source: 'upload', ppq, tempoMap: [{ tick: 0, bpm: 120 }],
    timeSignatures: [{ tick: 0, numerator: 4, denominator: 4 }], notes,
    durationTicks: 1920 * 4, keyRange: { min: 36, max: 84 }, rawTrackInfo,
  };
}

// Реальні цифри з Blue-Monk.mid: 20 доріжок, 14 порожніх, бас, сакс, ударні.
// Доріжка 4 — витримані акорди тільки на перших 22 с із 224: підкладка, не рука.
const blueMonk = songWithTracks([
  { index: 0, program: 0, notes: 0 },
  { index: 1, program: 0, notes: 1062, span: [1996, 85920] }, // фортепіано, обидві руки
  { index: 4, program: 0, notes: 65, span: [1996, 10440] },
  { index: 7, program: 32, notes: 536, span: [1996, 85900] }, // контрабас
  { index: 8, program: 65, notes: 311, span: [4000, 85000] }, // альт-сакс
  { index: 14, program: 40, notes: 664, drum: true, span: [1996, 85900] },
  { index: 19, program: 65, notes: 55, span: [40000, 60000] },
]);
const bmRoles = defaultTrackRoles(blueMonk);
check('порожня доріжка → вимкнено', bmRoles[0] === 'off', bmRoles[0]);
check('фортепіано → граю', bmRoles[1] === 'auto', bmRoles[1]);
check('коротка підкладка → фон, а не гра', bmRoles[4] === 'backing', bmRoles[4]);
check('контрабас → фон', bmRoles[7] === 'backing', bmRoles[7]);
check('сакс → фон', bmRoles[8] === 'backing', bmRoles[8]);
check('ударні → вимкнено', bmRoles[14] === 'off', bmRoles[14]);

// Розріджена ліва рука (цілі ноти) не має вважатись сміттям: нот мало,
// але вона тягнеться через увесь твір.
const sparseLeft = songWithTracks([
  { index: 0, program: 0, notes: 800, span: [0, 80000] },
  { index: 1, program: 0, notes: 60, span: [0, 79000] },
]);
const slRoles = defaultTrackRoles(sparseLeft);
check('розріджена ліва рука лишається на грі', slRoles[1] === 'auto', slRoles[1]);

// Файл без фортепіанної програми: головна партія все одно має знайтись.
const noPiano = songWithTracks([
  { index: 0, program: 32, notes: 500 },
  { index: 1, program: 65, notes: 40 },
]);
const npRoles = defaultTrackRoles(noPiano);
check('без фортепіано — тільки найгустіша доріжка на гру', npRoles[0] === 'auto', npRoles[0]);
check('решта — у фон, вибір за людиною', npRoles[1] === 'backing', npRoles[1]);

// Розкладка ролей по нотах і фільтри.
applyTrackRoles(blueMonk, bmRoles);
check('ноти фортепіано — на гру', blueMonk.notes.filter(isPracticeNote).every((n) => n.trackIndex === 1 || n.trackIndex === 4));
check('бас чути, але грати не треба', blueMonk.notes.some((n) => n.trackIndex === 7 && isAudibleNote(n) && !isPracticeNote(n)));
check('keyRange рахується лише по грі', blueMonk.keyRange.min >= 49, JSON.stringify(blueMonk.keyRange));

const offAll = { ...bmRoles, 1: 'off' as const, 4: 'off' as const };
applyTrackRoles(blueMonk, offAll);
check('вимкнені доріжки зникають з гри', blueMonk.notes.filter(isPracticeNote).length === 0);
applyTrackRoles(blueMonk, bmRoles);

// Доріжка як рука: алгоритм не має чіпати те, що задано вручну.
const twoHands = songWithTracks([
  { index: 0, program: 0, notes: 4 },
  { index: 1, program: 0, notes: 4 },
]);
applyTrackRoles(twoHands, { 0: 'right', 1: 'left' });
assignHands(twoHands);
check('роль «права» задає руку напряму', twoHands.notes.filter((n) => n.trackIndex === 0).every((n) => n.hand === 'right'));
check('роль «ліва» задає руку напряму', twoHands.notes.filter((n) => n.trackIndex === 1).every((n) => n.hand === 'left'));
check('вручну задана рука — впевненість 1', twoHands.notes.every((n) => n.handConfidence === 1));

// ── Діапазон інструмента ──────────────────────────────────────────────────
const kb61 = { min: 36, max: 96 }; // C2..C7
check('перенос угору', foldIntoRange(29, kb61) === 41, `${foldIntoRange(29, kb61)}`);
check('перенос униз', foldIntoRange(100, kb61) === 88, `${foldIntoRange(100, kb61)}`);
check('перенос зберігає клас висоти', (foldIntoRange(29, kb61)! - 29) % 12 === 0);
check('нота в діапазоні не рухається', foldIntoRange(60, kb61) === 60);
check('вузький діапазон — перенести нікуди', foldIntoRange(29, { min: 60, max: 64 }) === null);

function rangeSong(pitches: number[]): Song {
  const notes = pitches.map((p, i) => ({
    ...note(p, i * 0.5, 'right'),
    id: `r${i}`,
    trackIndex: 0,
  }));
  return makeSong(notes, ['Piano']);
}

// «Грає програма»: недосяжні ноти лишаються чутними, але не твоїми.
const backing = rangeSong([29, 60, 100]);
applyTrackRoles(backing, { 0: 'auto' });
applyDeviceRange(backing, kb61, 'backing');
check('поза діапазоном → фон', backing.notes.filter(isPracticeNote).map((n) => n.pitch).join() === '60');
check('фонові ноти все одно чути', backing.notes.every(isAudibleNote));
check('позначка «поза діапазоном» виставлена', countOutOfRange(backing.notes) === 2, `${countOutOfRange(backing.notes)}`);
check('висоти не зсунуті', backing.notes.map((n) => n.pitch).join() === '29,60,100');

// «Перенести в октаву»: граєш усе сам, тональність та сама.
const folded = rangeSong([29, 60, 100]);
applyTrackRoles(folded, { 0: 'auto' });
applyDeviceRange(folded, kb61, 'fold');
check('після переносу все грає користувач', folded.notes.filter(isPracticeNote).length === 3);
check('після переносу все в діапазоні', folded.notes.every((n) => n.pitch >= 36 && n.pitch <= 96));
check('keyRange звужується до інструмента', folded.keyRange.min >= 36 && folded.keyRange.max <= 96, JSON.stringify(folded.keyRange));

// Повторний виклик не має складати октави одна на одну.
applyDeviceRange(folded, kb61, 'fold');
check('перерахунок ідемпотентний', folded.notes.map((n) => n.pitch).join() === '41,60,88', folded.notes.map((n) => n.pitch).join());
applyDeviceRange(folded, null, 'fold');
check('скид калібрування повертає оригінал', folded.notes.map((n) => n.pitch).join() === '29,60,100');

// Головне: wait-mode не має зависати на недосяжній ноті.
const unreachable = [note(29, 1, 'right'), note(60, 1.01, 'right')];
const peRange = new PracticeEngine();
peRange.waitMode = true;
peRange.reachable = kb61;
peRange.setSong(unreachable, new Set(['left', 'right'] as const));
peRange.resetTo(0);
check('недосяжну ноту не вимагають', peRange.update(1.0, 0) === true && peRange.expectedPitches.join() === '60', peRange.expectedPitches.join());
peRange.noteOn(60, 0);
check('досяжної ноти досить, щоб рушити далі', peRange.update(1.0, 0.01) === false);
check('недосяжна нота не рахується промахом', peRange.stats.missed === 0);

// ── Вимкнені вручну ноти ──────────────────────────────────────────────────
const hideSong = rangeSong([60, 64, 67]);
applyTrackRoles(hideSong, { 0: 'auto' });
const hideOverrides = {
  songId: 's',
  handOverrides: {},
  fingerOverrides: {},
  hiddenNotes: { r1: true as const },
};
assignHands(hideSong, hideOverrides);
const hiddenNote = hideSong.notes.find((n) => n.id === 'r1')!;
check('вимкнена нота позначена', hiddenNote.hidden);
check('вимкнена нота не звучить', !isAudibleNote(hiddenNote));
check('вимкнена нота не вимагається', !isPracticeNote(hiddenNote));
check('вимкнена нота лишається у твоїй партії для малювання', isPlayedByUser(hiddenNote));
check('решта нот не зачеплена', hideSong.notes.filter(isPracticeNote).length === 2);

// Клавіша вимкненої ноти має лишитись на екрані — інакше її нічим повернути.
const edgeSong = rangeSong([29, 60]);
applyTrackRoles(edgeSong, { 0: 'auto' });
assignHands(edgeSong, {
  songId: 's', handOverrides: {}, fingerOverrides: {},
  hiddenNotes: { r0: true as const },
});
recomputeKeyRange(edgeSong);
check('діапазон клавіатури враховує вимкнені ноти', edgeSong.keyRange.min === 29, JSON.stringify(edgeSong.keyRange));

// Повернення ноти
assignHands(edgeSong, { songId: 's', handOverrides: {}, fingerOverrides: {}, hiddenNotes: {} });
check('повернення ноти скидає позначку', edgeSong.notes.every((n) => !n.hidden));

// Вимкнена нота не має блокувати wait-mode.
const hidden = [note(60, 1, 'right'), note(64, 1.01, 'right')];
hidden[1].hidden = true;
const peHidden = practiceFor(hidden.filter(isPracticeNote));
peHidden.update(1.0, 0);
peHidden.noteOn(60, 0);
check('вимкнена нота не входить в акорд очікування', peHidden.update(1.0, 0.01) === false);

// ── Чисті акорди й помилки за позицією ────────────────────────────────────
const peClean = practiceFor(waitNotes);
peClean.trackMisses = true;
peClean.update(1.0, 0);
peClean.noteOn(60, 0);
peClean.noteOn(64, 0.01);
peClean.update(1.0, 0.02);
check('акорд із першої спроби — чистий', peClean.stats.clean === 1 && peClean.stats.stumbled === 0, JSON.stringify(peClean.stats));
check('чистий прохід дає score 1', peClean.score === 1, `${peClean.score}`);
check('без помилок карта порожня', peClean.errorsByTick.size === 0);

const peDirty = practiceFor(waitNotes);
peDirty.trackMisses = true;
peDirty.update(1.0, 0);
peDirty.noteOn(62, 0.01); // тикнув мимо
peDirty.noteOn(60, 0.02);
peDirty.noteOn(64, 0.03);
peDirty.update(1.0, 0.04);
check('акорд із тиканням не чистий', peDirty.stats.stumbled === 1 && peDirty.stats.clean === 0, JSON.stringify(peDirty.stats));
check('помилка лягла на тік свого чанка', peDirty.errorsByTick.get(960) === 1, JSON.stringify([...peDirty.errorsByTick]));
check('score у wait-mode рахує чисті акорди, а не ноти', peDirty.score === 0 && peDirty.accuracy === 1, `${peDirty.score}/${peDirty.accuracy}`);

// ── Режим «Гра»: чанк має зараховуватись, а не автоматично ставати промахом ─
function playFor(notes: NoteEvent[]) {
  const engine = new PracticeEngine();
  engine.waitMode = false;
  engine.trackMisses = true;
  engine.setSong(notes, new Set(['left', 'right'] as const));
  engine.resetTo(0);
  return engine;
}
const pePlay = playFor(waitNotes);
let playAnchored = false;
pePlay.onChunkPassed = () => { playAnchored = true; };
check('«Гра» не блокує транспорт', pePlay.update(0.5, 0) === false);
check('задовго до ноти нічого не рахується', pePlay.stats.hit === 0 && pePlay.stats.missed === 0);
pePlay.update(0.95, 0.1);
pePlay.noteOn(60, 0.11);
pePlay.noteOn(64, 0.12);
check('«Гра» зараховує зіграний акорд', pePlay.stats.hit === 2, JSON.stringify(pePlay.stats));
check('«Гра» не тягне транспорт до чанка', !playAnchored);
pePlay.update(2.5, 1.0); // повз ноту на 2 c
check('«Гра» рахує пропущену ноту', pePlay.stats.missed === 1, JSON.stringify(pePlay.stats));
check('пропущена нота лягла в карту помилок', pePlay.errorsByTick.get(1920) === 1, JSON.stringify([...pePlay.errorsByTick]));
check('«Гра» рахує score по нотах', Math.abs(pePlay.accuracy - 2 / 3) < 1e-9, `${pePlay.accuracy}`);

// Затиснути акорд заздалегідь і тримати — не спосіб зіграти його вчасно.
const peEarly = playFor(waitNotes);
peEarly.update(0.1, 0);
peEarly.noteOn(60, 0.01);
peEarly.noteOn(64, 0.02);
check('завчасний натиск не зараховується наперед', peEarly.stats.hit === 0, JSON.stringify(peEarly.stats));
peEarly.update(0.95, 0.5); // чанк уже у вікні, але натиски — ні
check('затиснутий заздалегідь акорд не зараховується сам', peEarly.stats.hit === 0, JSON.stringify(peEarly.stats));
peEarly.update(1.4, 0.9);
check('він же лишається промахом', peEarly.stats.missed === 2 && peEarly.stats.clean === 0, JSON.stringify(peEarly.stats));

// А натиск у вікні — зараховується, навіть якщо клавішу вже відпущено.
const peLate = playFor(waitNotes);
peLate.update(0.9, 0);
peLate.noteOn(60, 0.01);
peLate.noteOn(64, 0.02);
check('вчасний натиск зараховується', peLate.stats.hit === 2, JSON.stringify(peLate.stats));

// ── Історія проходів ──────────────────────────────────────────────────────
function pass(over: Partial<PassRecord> = {}): PassRecord {
  return {
    id: `p${Math.random()}`, songId: 's', at: 1, startTick: 0, endTick: 1920,
    tempoScale: 1, handsMode: 'both', playMode: 'practice',
    hit: 0, missed: 0, wrong: 0, clean: 10, stumbled: 0,
    errorsByBar: {}, looped: true, ...over,
  };
}

check('точність практики — частка чистих акордів', passAccuracy(pass({ clean: 8, stumbled: 2 })) === 0.8);
check('точність «Гри» — частка зіграних нот', passAccuracy(pass({ playMode: 'play', hit: 9, missed: 1 })) === 0.9);
check('прохід без спроб не ділить на нуль', passAccuracy(pass({ clean: 0, stumbled: 0 })) === 1);

const history = [
  pass({ id: 'p3', at: 3, errorsByBar: { 5: 1, 9: 4 } }),
  pass({ id: 'p2', at: 2, errorsByBar: { 9: 2 } }),
  pass({ id: 'p1', at: 1, errorsByBar: { 5: 7 } }),
];
const heat = aggregateHeat(history);
check('карта сумує помилки по тактах', heat.get(9) === 6 && heat.get(5) === 8, JSON.stringify([...heat]));
check('вікно карти обмежує глибину історії', aggregateHeat(history, 1).get(5) === 1, JSON.stringify([...aggregateHeat(history, 1)]));
const worst = worstBars(heat);
check('найгірші такти йдуть першими', worst[0].bar === 5 && worst[0].errors === 8, JSON.stringify(worst));

const regionA = pass({ id: 'a1', at: 10, startTick: 0, endTick: 960, clean: 5, stumbled: 5 });
const regionB = pass({ id: 'b1', at: 11, startTick: 960, endTick: 1920, clean: 10 });
const regionA2 = pass({ id: 'a2', at: 12, startTick: 0, endTick: 960, clean: 9, stumbled: 1 });
const mixed = [regionA2, regionB, regionA];
check('порівнюємо лише той самий відрізок', previousForRegion(mixed, regionA2)?.id === 'a1', previousForRegion(mixed, regionA2)?.id);
check('першому проходу немає з чим порівнюватись', previousForRegion(mixed, regionA) === null);
check('кращий результат — рекорд', isRecord(mixed, regionA2));
check('перший прохід рекордом не рахується', !isRecord(mixed, regionA));
const regionA3 = pass({ id: 'a3', at: 13, startTick: 0, endTick: 960, clean: 1, stumbled: 9 });
check('гірший результат не рекорд', !isRecord([regionA3, ...mixed], regionA3));
check('найкраще з історії', bestAccuracy(mixed) === 1, `${bestAccuracy(mixed)}`);
check('порожня історія не має найкращого', bestAccuracy([]) === null);

if (failed > 0) throw new Error(`${failed} перевірок провалено`);
console.log('\nВСІ ПЕРЕВІРКИ ПРОЙДЕНО');
