import type { Hand, NoteEvent, Song, SongOverrides } from './types.ts';

/**
 * Каскад визначення рук: від надійних підказок з файлу до DP-здогаду.
 * Результат пишеться прямо в `note.hand` / `note.handConfidence`.
 *
 * Пріоритет застосування: оверрайд → підказка з файлу → DP-алгоритм.
 */

const SONORITY_GAP = 0.04; // 40 мс — «одночасні» ноти
const MAX_SPAN = 15; // більше — заборонено (рука фізично не дотягнеться)
const COMFORT_SPAN = 12; // октава+ ще ок, далі штраф
const W_MOVE = 0.35;
const W_SWITCH = 0.5;
const W_EMPTY = 1.0;
const W_CENTER = 0.02; // легкий якір біля до першої октави

export interface Sonority {
  notes: NoteEvent[];
  time: number;
  tick: number;
}

export function groupSonorities(notes: NoteEvent[]): Sonority[] {
  const result: Sonority[] = [];
  let current: NoteEvent[] = [];
  let anchorTime = -Infinity;
  for (const note of notes) {
    if (current.length === 0 || note.time - anchorTime <= SONORITY_GAP) {
      if (current.length === 0) anchorTime = note.time;
      current.push(note);
    } else {
      result.push({ notes: current, time: current[0].time, tick: current[0].tick });
      current = [note];
      anchorTime = note.time;
    }
  }
  if (current.length > 0) {
    result.push({ notes: current, time: current[0].time, tick: current[0].tick });
  }
  return result;
}

function median(values: number[]): number {
  if (values.length === 0) return 60;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const RIGHT_RE = /right|\brh\b|treble|melody|права|верх/i;
const LEFT_RE = /left|\blh\b|bass|ліва|низ/i;

interface Level0Result {
  assign: (note: NoteEvent) => Hand;
  confidence: number;
}

/** Рівень 0 — явні підказки з файлу. Повертає null, якщо підказок немає. */
function tryLevel0(song: Song, notes: NoteEvent[]): Level0Result | null {
  const groups = new Map<string, NoteEvent[]>();
  for (const n of notes) {
    const key = `${n.trackIndex}:${n.channel}`;
    const list = groups.get(key);
    if (list) list.push(n);
    else groups.set(key, [n]);
  }

  // 1. Назви треків.
  const byName = new Map<string, Hand>();
  for (const key of groups.keys()) {
    const trackIndex = Number(key.split(':')[0]);
    const info = song.rawTrackInfo[trackIndex];
    if (!info) continue;
    if (RIGHT_RE.test(info.name)) byName.set(key, 'right');
    else if (LEFT_RE.test(info.name)) byName.set(key, 'left');
  }
  if (byName.size === groups.size && new Set(byName.values()).size === 2) {
    return {
      assign: (n) => byName.get(`${n.trackIndex}:${n.channel}`) ?? 'right',
      confidence: 1,
    };
  }

  // 2–3. Рівно дві групи нот (два треки або два канали) → за медіанною висотою.
  const nonEmpty = [...groups.entries()].filter(([, ns]) => ns.length >= 4);
  if (nonEmpty.length === 2) {
    const medians = nonEmpty.map(
      ([key, ns]) => [key, median(ns.map((n) => n.pitch))] as const,
    );
    const [a, b] = medians;
    if (Math.abs(a[1] - b[1]) >= 5) {
      const rightKey = a[1] >= b[1] ? a[0] : b[0];
      return {
        assign: (n) =>
          `${n.trackIndex}:${n.channel}` === rightKey ? 'right' : 'left',
        confidence: 0.9,
      };
    }
  }

  return null;
}

interface DpState {
  split: number; // ноти з pitch < split → ліва
  leftCount: number; // скільки нот пішло в ліву — саме це відрізняє варіанти
  leftCenter: number;
  rightCenter: number;
  cost: number;
  prev: number; // індекс стану в попередньому зрізі
  localCost: number;
}

/**
 * Кандидати — середини проміжків між сусідніми висотами, а не самі висоти.
 * Інакше медіанний фільтр здатен посунути поділ рівно на висоту ноти
 * і перекинути її в чужу руку.
 */
function candidateSplits(pitches: number[]): number[] {
  const uniq = [...new Set(pitches)].sort((a, b) => a - b);
  const result: number[] = [uniq[0] - 0.5]; // все в праву
  for (let i = 0; i + 1 < uniq.length; i++) {
    result.push((uniq[i] + uniq[i + 1]) / 2);
  }
  result.push(uniq[uniq.length - 1] + 0.5); // все в ліву
  return result;
}

function spanCost(pitches: number[]): number {
  if (pitches.length === 0) return 0;
  const span = Math.max(...pitches) - Math.min(...pitches);
  if (span > MAX_SPAN) return Infinity;
  if (span > COMFORT_SPAN) {
    const over = span - COMFORT_SPAN;
    return over * over * 4;
  }
  return 0;
}

function centerOf(pitches: number[], fallback: number): number {
  if (pitches.length === 0) return fallback;
  return (Math.max(...pitches) + Math.min(...pitches)) / 2;
}

/**
 * Рівень 1 — рухома точка поділу через DP по зрізах.
 *
 * Обмеження моделі: split point не вміє описати перехрещення рук
 * (нота лівої вище за ноту правої в тому самому зрізі). Такі місця
 * алгоритм віддає як низьку впевненість — і їх правлять руками (рівень 2).
 */
function runDp(sonorities: Sonority[]): void {
  if (sonorities.length === 0) return;

  let prevLayer: DpState[] = [];
  const layers: DpState[][] = [];

  for (let i = 0; i < sonorities.length; i++) {
    const pitches = sonorities[i].notes.map((n) => n.pitch);
    const splits = candidateSplits(pitches);
    const layer: DpState[] = [];

    for (const split of splits) {
      const left = pitches.filter((p) => p < split);
      const right = pitches.filter((p) => p >= split);
      const local =
        spanCost(left) +
        spanCost(right) +
        (left.length === 0 ? W_EMPTY : 0) +
        (right.length === 0 ? W_EMPTY : 0) +
        Math.abs(split - 60) * W_CENTER;
      if (!Number.isFinite(local)) continue;

      const leftCenter = centerOf(left, split - 6);
      const rightCenter = centerOf(right, split + 6);

      let best = Infinity;
      let bestPrev = -1;
      if (prevLayer.length === 0) {
        best = local;
        bestPrev = -1;
      } else {
        for (let j = 0; j < prevLayer.length; j++) {
          const prev = prevLayer[j];
          const move =
            Math.abs(leftCenter - prev.leftCenter) +
            Math.abs(rightCenter - prev.rightCenter);
          const switchPenalty = Math.abs(split - prev.split) * W_SWITCH;
          const total = prev.cost + local + move * W_MOVE + switchPenalty;
          if (total < best) {
            best = total;
            bestPrev = j;
          }
        }
      }
      layer.push({
        split,
        leftCount: left.length,
        leftCenter,
        rightCenter,
        cost: best,
        prev: bestPrev,
        localCost: local,
      });
    }

    if (layer.length === 0) {
      // Зріз, де жоден поділ не влазить у розтяг рук (кластер > 15 півтонів).
      // Беремо серединний поділ як аварійний варіант, щоб DP не рвався.
      const mid = median(pitches);
      layer.push({
        split: mid,
        leftCount: pitches.filter((p) => p < mid).length,
        leftCenter: mid - 6,
        rightCenter: mid + 6,
        cost: (prevLayer[0]?.cost ?? 0) + 50,
        prev: prevLayer.length > 0 ? 0 : -1,
        localCost: 50,
      });
    }

    layers.push(layer);
    prevLayer = layer;
  }

  // Зворотний прохід.
  const splitPerSonority = new Array<number>(layers.length);
  const costPerSonority = new Array<number>(layers.length);
  let bestIndex = 0;
  for (let j = 1; j < prevLayer.length; j++) {
    if (prevLayer[j].cost < prevLayer[bestIndex].cost) bestIndex = j;
  }
  const marginPerSonority = new Array<number>(layers.length);
  for (let i = layers.length - 1; i >= 0; i--) {
    const state = layers[i][bestIndex];
    splitPerSonority[i] = state.split;
    costPerSonority[i] = state.localCost;
    // Наскільки обраний поділ кращий за варіант з ІНШИМ розкладом нот
    // по руках (не з іншим числом split — воно може відрізнятись на півтон
    // і при цьому означати протилежне). Малий відрив = алгоритм не знає.
    let alternative = Infinity;
    for (const other of layers[i]) {
      if (other.leftCount === state.leftCount) continue;
      alternative = Math.min(alternative, other.cost);
    }
    marginPerSonority[i] = Number.isFinite(alternative)
      ? alternative - state.cost
      : Infinity;
    bestIndex = state.prev >= 0 ? state.prev : 0;
  }

  // Медіанний фільтр по 3 зрізах — прибирає «блимання» окремих нот.
  const smoothed = splitPerSonority.slice();
  for (let i = 1; i < splitPerSonority.length - 1; i++) {
    smoothed[i] = median([
      splitPerSonority[i - 1],
      splitPerSonority[i],
      splitPerSonority[i + 1],
    ]);
  }

  for (let i = 0; i < sonorities.length; i++) {
    const split = smoothed[i];
    // Впевненість = мінімум із двох різних сумнівів: чи зручно так грати
    // і чи був узагалі вибір. Друге важливіше — саме воно ловить місця,
    // де «ліва чи права» — питання смаку, а не фізики.
    const comfort = 1 - costPerSonority[i] / 12;
    const margin = marginPerSonority[i] / 6;
    const confidence = Math.max(0, Math.min(1, Math.min(comfort, margin)));
    for (const note of sonorities[i].notes) {
      note.hand = note.pitch < split ? 'left' : 'right';
      note.handConfidence = confidence;
    }
  }
}

/**
 * Повний прохід: ролі доріжок → рівень 0 → рівень 1 → оверрайди користувача.
 *
 * Доріжка з роллю `left`/`right` — це вже відповідь: користувач сказав, що
 * ця партія і є рука. Алгоритм працює лише над тим, що лишилось на `auto`.
 */
export function assignHands(song: Song, overrides?: SongOverrides): void {
  const auto: NoteEvent[] = [];
  for (const note of song.notes) {
    if (note.role === 'left' || note.role === 'right') {
      note.hand = note.role;
      note.handConfidence = 1;
    } else if (note.role === 'auto') {
      auto.push(note);
    } else {
      // Фон і вимкнені доріжки руки не мають, але поле має бути валідним.
      note.hand = note.pitch < 60 ? 'left' : 'right';
      note.handConfidence = 1;
    }
  }

  if (auto.length > 0) {
    const level0 = tryLevel0(song, auto);
    if (level0) {
      for (const note of auto) {
        note.hand = level0.assign(note);
        note.handConfidence = level0.confidence;
      }
    } else {
      runDp(groupSonorities(auto));
    }
  }
  applyOverrides(song, overrides);
}

export function applyOverrides(song: Song, overrides?: SongOverrides): void {
  for (const note of song.notes) {
    note.hidden = overrides?.hiddenNotes?.[note.id] === true;
  }
  if (!overrides) return;
  for (const note of song.notes) {
    const hand = overrides.handOverrides[note.id];
    if (hand) {
      note.hand = hand;
      note.handConfidence = 1;
    }
    const finger = overrides.fingerOverrides[note.id];
    if (finger) note.finger = finger;
  }
}
