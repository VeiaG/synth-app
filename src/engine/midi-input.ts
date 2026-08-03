import { t } from '../i18n/index.ts';

export interface MidiDevice {
  id: string;
  name: string;
  manufacturer: string;
}

export interface MidiInputEvents {
  noteOn: (pitch: number, velocity: number, audioTime: number) => void;
  noteOff: (pitch: number, audioTime: number) => void;
  sustain: (down: boolean, audioTime: number) => void;
  devicesChanged: (devices: MidiDevice[]) => void;
}

export type MidiSupport = 'ok' | 'unsupported' | 'denied';

/**
 * Web MIDI in. Час події беремо з `event.timeStamp` (та сама шкала, що й
 * performance.now()) і переводимо в audio-час — це точніше, ніж момент
 * виконання колбека.
 */
export class MidiInput {
  private access: MIDIAccess | null = null;
  private activeId: string | null = null;
  private handler: ((e: MIDIMessageEvent) => void) | null = null;
  support: MidiSupport = 'ok';

  /** Калібрування: −100…+100 мс. */
  inputOffsetMs = 0;

  private listeners: Partial<MidiInputEvents> = {};

  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  on<K extends keyof MidiInputEvents>(event: K, fn: MidiInputEvents[K]) {
    this.listeners[event] = fn;
  }

  async init(): Promise<MidiSupport> {
    if (!navigator.requestMIDIAccess) {
      this.support = 'unsupported';
      return this.support;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch {
      this.support = 'denied';
      return this.support;
    }
    this.access.onstatechange = () => {
      this.listeners.devicesChanged?.(this.devices());
      // Пристрій могли висмикнути — переприв'язуємось, сесія не має ламатись.
      if (this.activeId) this.select(this.activeId);
    };
    this.support = 'ok';
    this.listeners.devicesChanged?.(this.devices());
    return this.support;
  }

  devices(): MidiDevice[] {
    if (!this.access) return [];
    return [...this.access.inputs.values()].map((input) => ({
      id: input.id,
      name: input.name ?? t('midi.unnamedDevice'),
      manufacturer: input.manufacturer ?? '',
    }));
  }

  get activeDeviceId(): string | null {
    return this.activeId;
  }

  select(deviceId: string | null) {
    if (!this.access) return;
    for (const input of this.access.inputs.values()) {
      input.onmidimessage = null;
    }
    this.activeId = deviceId;
    if (!deviceId) return;
    const input = this.access.inputs.get(deviceId);
    if (!input) return;
    this.handler = (e) => this.handleMessage(e);
    input.onmidimessage = this.handler;
  }

  /** Автовибір: перший доступний пристрій, якщо жодного ще не вибрано. */
  autoSelect(): string | null {
    const devices = this.devices();
    if (devices.length === 0) return null;
    this.select(devices[0].id);
    return devices[0].id;
  }

  private toAudioTime(timeStamp: number): number {
    const perfNow = performance.now();
    const delta = (timeStamp || perfNow) - perfNow;
    return this.ctx.currentTime + delta / 1000 + this.inputOffsetMs / 1000;
  }

  private handleMessage(event: MIDIMessageEvent) {
    const data = event.data;
    if (!data || data.length < 2) return;
    const status = data[0] & 0xf0;
    const time = Math.max(this.ctx.currentTime, this.toAudioTime(event.timeStamp));

    if (status === 0x90) {
      const velocity = data[2] ?? 0;
      // noteOn з velocity 0 — це noteOff, так роблять багато клавіатур.
      if (velocity === 0) this.listeners.noteOff?.(data[1], time);
      else this.listeners.noteOn?.(data[1], velocity / 127, time);
    } else if (status === 0x80) {
      this.listeners.noteOff?.(data[1], time);
    } else if (status === 0xb0 && data[1] === 64) {
      this.listeners.sustain?.((data[2] ?? 0) >= 64, time);
    } else if (status === 0xb0 && (data[1] === 123 || data[1] === 120)) {
      this.listeners.sustain?.(false, time);
    }
  }
}
