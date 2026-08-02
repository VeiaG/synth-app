import type { AppSettings } from '../model/types.ts';

const WHITE_CLASSES = new Set([0, 2, 4, 5, 7, 9, 11]);
const FULL_KEYBOARD = { min: 21, max: 108 }; // A0..C8, стандартні 88 клавіш

export function isBlackKey(pitch: number): boolean {
  return !WHITE_CLASSES.has(((pitch % 12) + 12) % 12);
}

export interface KeyLayout {
  pitch: number;
  x: number;
  width: number;
  black: boolean;
}

export interface LayoutOptions {
  width: number;
  height: number;
  minPitch: number;
  maxPitch: number;
  keyboardHeight: number;
  direction: 'down' | 'up';
  lookAheadSeconds: number;
}

/** Геометрія: pitch → x, time → y. Перераховується при ресайзі, не щокадру. */
export class Layout {
  readonly width: number;
  readonly height: number;
  readonly direction: 'down' | 'up';
  readonly lookAheadSeconds: number;
  readonly keyboardHeight: number;
  readonly hitLineY: number;
  readonly keys: KeyLayout[] = [];
  readonly keyByPitch = new Map<number, KeyLayout>();
  readonly minPitch: number;
  readonly maxPitch: number;
  readonly whiteWidth: number;

  constructor(options: LayoutOptions) {
    this.width = options.width;
    this.height = options.height;
    this.direction = options.direction;
    this.lookAheadSeconds = options.lookAheadSeconds;
    this.keyboardHeight = options.keyboardHeight;
    this.hitLineY =
      options.direction === 'down'
        ? options.height - options.keyboardHeight
        : options.keyboardHeight;

    // Діапазон беремо як є — його вирішує rangeFor(). Тут лише страховка:
    // починати й закінчувати на білій клавіші, бо чорна з краю обрізається.
    let min = options.minPitch;
    let max = options.maxPitch;
    if (isBlackKey(min)) min--;
    if (isBlackKey(max)) max++;
    this.minPitch = Math.max(0, min);
    this.maxPitch = Math.min(127, max);

    let whiteCount = 0;
    for (let p = this.minPitch; p <= this.maxPitch; p++) {
      if (!isBlackKey(p)) whiteCount++;
    }
    this.whiteWidth = options.width / Math.max(1, whiteCount);
    const blackWidth = this.whiteWidth * 0.6;

    let whiteIndex = 0;
    for (let p = this.minPitch; p <= this.maxPitch; p++) {
      const black = isBlackKey(p);
      const key: KeyLayout = black
        ? {
            pitch: p,
            x: whiteIndex * this.whiteWidth - blackWidth / 2,
            width: blackWidth,
            black: true,
          }
        : {
            pitch: p,
            x: whiteIndex * this.whiteWidth,
            width: this.whiteWidth,
            black: false,
          };
      if (!black) whiteIndex++;
      this.keys.push(key);
      this.keyByPitch.set(p, key);
    }
  }

  /** Скільки пікселів на секунду музики над лінією удару. */
  get pixelsPerSecond(): number {
    const span =
      this.direction === 'down'
        ? this.hitLineY
        : this.height - this.hitLineY;
    return span / this.lookAheadSeconds;
  }

  /** y для моменту `time` при поточній позиції `songTime`. */
  yOf(time: number, songTime: number): number {
    const delta = (time - songTime) * this.pixelsPerSecond;
    return this.direction === 'down'
      ? this.hitLineY - delta
      : this.hitLineY + delta;
  }

  /** Обернене перетворення — для кліку по полотну. */
  timeAt(y: number, songTime: number): number {
    const delta =
      this.direction === 'down' ? this.hitLineY - y : y - this.hitLineY;
    return songTime + delta / this.pixelsPerSecond;
  }

  pitchAt(x: number, y: number): number | null {
    const insideKeyboard =
      this.direction === 'down' ? y >= this.hitLineY : y <= this.hitLineY;
    if (!insideKeyboard) return null;
    // Чорні клавіші згори — перевіряємо їх першими.
    for (const key of this.keys) {
      if (!key.black) continue;
      if (x >= key.x && x <= key.x + key.width) return key.pitch;
    }
    for (const key of this.keys) {
      if (key.black) continue;
      if (x >= key.x && x <= key.x + key.width) return key.pitch;
    }
    return null;
  }

  /**
   * Який шматок клавіатури показувати.
   * - `full` — канонічні 88 клавіш A0..C8, рівно стільки, скільки на роялі.
   * - `device` — реальний діапазон твого інструмента (з калібрування).
   * - `song` — під трек: діапазон нот, розширений до цілих октав, щоб
   *   клавіатура не «дихала» від однієї крайньої ноти.
   */
  static rangeFor(
    songRange: { min: number; max: number } | null,
    settings: Pick<AppSettings, 'keyboardRange' | 'deviceRange'>,
  ): { min: number; max: number } {
    if (settings.keyboardRange === 'full') return FULL_KEYBOARD;
    if (settings.keyboardRange === 'device') {
      return settings.deviceRange ?? FULL_KEYBOARD;
    }
    if (!songRange) return FULL_KEYBOARD;
    let min = songRange.min - 2;
    let max = songRange.max + 2;
    while (min % 12 !== 0) min--;
    while (max % 12 !== 11) max++;
    return {
      min: Math.max(FULL_KEYBOARD.min, min),
      max: Math.min(FULL_KEYBOARD.max, max),
    };
  }
}
