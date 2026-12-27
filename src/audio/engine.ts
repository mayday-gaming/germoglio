import type { Season } from '../sim/clock';

/**
 * Generative ambient audio, all synthesised with Web Audio: no sound files.
 * Music: slow pads and sparse pentatonic notes through a soft reverb.
 * Effects: growth notes in tune with the current chord, little foley.
 * Ambience: sea, wind, rain, summer crickets, distant bells.
 */

export interface AudioSettings {
  muted: boolean;
  /** 0..1 */
  music: number;
  /** 0..1 (effects and ambience) */
  sfx: number;
}

export interface Sky {
  night: number;
  rain: number;
  gust: number;
  season: Season;
  /** Mature bell towers on the island. */
  bells: number;
}

const KEY = 'germoglio:audio';
const DEFAULTS: AudioSettings = { muted: false, music: 0.7, sfx: 0.8 };

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// Chords as MIDI notes. Day: bright major colours; night: their relative minors, lower.
const DAY_CHORDS = [
  [60, 64, 67, 71, 74], // Cmaj9
  [57, 60, 64, 67, 71], // Am9
  [53, 57, 60, 64, 67], // Fmaj9
  [55, 59, 62, 64, 69], // G6/9
];
const NIGHT_CHORDS = [
  [57, 60, 64, 67, 71], // Am9
  [53, 57, 60, 64], // Fmaj7
  [50, 53, 57, 60, 64], // Dm9
  [52, 55, 59, 62], // Em7
];
/** C major pentatonic, the only notes the melody ever uses. */
const PENTA = [0, 2, 4, 7, 9];

export class AudioEngine {
  settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private delay!: DelayNode;
  private padFilter!: BiquadFilterNode;
  private wind?: { gain: GainNode; filter: BiquadFilterNode };
  private rain?: GainNode;
  private sea?: GainNode;
  private sky: Sky = { night: 0, rain: 0, gust: 0.5, season: 'spring', bells: 0 };
  private chordIndex = 0;
  private chord: number[] = DAY_CHORDS[0]!;
  private nextChordAt = 0;
  private nextNoteAt = 0;
  private nextCricketAt = 0;
  private nextBellAt = 0;
  private timer = 0;

  constructor() {
    this.settings = { ...DEFAULTS };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.settings = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AudioSettings>) };
    } catch {
      // Defaults are fine.
    }
  }

  get running() {
    return this.ctx?.state === 'running';
  }

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock() {
    try {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume();
    } catch {
      // No Web Audio here: the game stays silent.
    }
  }

  setSettings(s: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...s };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      // Not persisted, still applied.
    }
    this.applyVolumes();
  }

  /** Pause everything while the page is hidden. */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const { muted, music, sfx } = this.settings;
    this.master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.15);
    this.musicBus.gain.setTargetAtTime(music * 0.55, t, 0.2);
    this.sfxBus.gain.setTargetAtTime(sfx * 0.7, t, 0.2);
  }

  private build() {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    // A gentle limiter keeps stacked notes from ever clipping.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);

    // Reverb from a synthetic impulse response: a long soft hall.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(4.5, 2.2);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.9;
    this.reverbSend.connect(this.reverb).connect(this.master);

    // Echo for the melody.
    this.delay = ctx.createDelay(2);
    this.delay.delayTime.value = 0.46;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const dl = ctx.createBiquadFilter();
    dl.type = 'lowpass';
    dl.frequency.value = 2200;
    this.delay.connect(dl).connect(fb).connect(this.delay);
    dl.connect(this.reverbSend);
    const delayOut = ctx.createGain();
    delayOut.gain.value = 0.35;
    dl.connect(delayOut).connect(this.musicBus);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 1200;
    this.padFilter.Q.value = 0.4;
    this.padFilter.connect(this.musicBus);
    const padSend = ctx.createGain();
    padSend.gain.value = 0.5;
    this.padFilter.connect(padSend).connect(this.reverbSend);

    this.buildAmbience();
    this.applyVolumes();
    this.nextChordAt = ctx.currentTime + 0.3;
    this.nextNoteAt = ctx.currentTime + 3;
    this.nextBellAt = ctx.currentTime + 20;
    this.timer = window.setInterval(() => this.schedule(), 200);
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  private noise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start();
    return src;
  }

  private buildAmbience() {
    const ctx = this.ctx!;
    // Sea: low rumble breathing slowly.
    const sea = this.noise();
    const seaF = ctx.createBiquadFilter();
    seaF.type = 'lowpass';
    seaF.frequency.value = 380;
    this.sea = ctx.createGain();
    this.sea.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.035;
    lfo.connect(lfoGain).connect(this.sea.gain);
    lfo.start();
    sea.connect(seaF).connect(this.sea).connect(this.sfxBus);

    // Wind: band-passed noise that follows the gusts.
    const wind = this.noise();
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 500;
    wf.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    wind.connect(wf).connect(wg).connect(this.sfxBus);
    this.wind = { gain: wg, filter: wf };

    // Rain: bright hiss.
    const rain = this.noise();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    rain.connect(hp).connect(lp).connect(this.rain).connect(this.sfxBus);
  }

  /** Called a few times per second with what the sky is doing. */
  update(sky: Sky) {
    this.sky = sky;
    if (!this.ctx || !this.wind || !this.rain) return;
    const t = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(0.015 + 0.07 * sky.gust * sky.gust, t, 0.8);
    this.wind.filter.frequency.setTargetAtTime(350 + sky.gust * 600, t, 1);
    this.rain.gain.setTargetAtTime(0.16 * sky.rain, t, 1.2);
    this.padFilter.frequency.setTargetAtTime(700 + (1 - sky.night) * 900, t, 3);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const night = this.sky.night > 0.55;

    if (now + 0.3 >= this.nextChordAt) {
      const set = night ? NIGHT_CHORDS : DAY_CHORDS;
      this.chordIndex = (this.chordIndex + (Math.random() < 0.75 ? 1 : 2)) % set.length;
      this.chord = set[this.chordIndex]!;
      const dur = 11 + Math.random() * 5;
      this.pad(
        this.chord.map((n) => n - (night ? 12 : 0)),
        this.nextChordAt,
        dur,
      );
      this.nextChordAt += dur - 2.5;
    }

    if (now + 0.2 >= this.nextNoteAt) {
      const base = night ? 60 : 72;
      const pc = PENTA[Math.floor(Math.random() * PENTA.length)]!;
      const octave = Math.random() < 0.2 ? 12 : 0;
      this.pluck(base + pc + octave, this.nextNoteAt, 0.09, this.musicBus, true);
      // Sometimes a second note answers the first.
      if (Math.random() < 0.3)
        this.pluck(
          base + PENTA[(PENTA.indexOf(pc) + 2) % 5]!,
          this.nextNoteAt + 0.4,
          0.06,
          this.musicBus,
          true,
        );
      this.nextNoteAt += (night ? 4 : 2.5) + Math.random() * (night ? 6 : 4);
    }

    // Crickets on warm nights.
    const warm = this.sky.season === 'summer' || this.sky.season === 'spring';
    if (warm && this.sky.night > 0.6 && this.sky.rain < 0.2 && now >= this.nextCricketAt) {
      this.cricket(now + Math.random() * 0.2);
      this.nextCricketAt = now + 0.6 + Math.random() * 1.8;
    }

    // Bell towers ring now and then.
    if (this.sky.bells > 0 && now >= this.nextBellAt) {
      this.bell(now + 0.1, 0.5);
      this.nextBellAt = now + 28 + Math.random() * 30;
    }
  }

  private pad(notes: number[], at: number, dur: number) {
    const ctx = this.ctx!;
    for (const n of notes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.045, at + 3.5);
      g.gain.setValueAtTime(0.045, at + dur - 4);
      g.gain.linearRampToValueAtTime(0, at + dur);
      g.connect(this.padFilter);
      for (const [type, detune] of [
        ['sine', -5],
        ['triangle', 6],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = midi(n);
        o.detune.value = detune;
        o.connect(g);
        o.start(at);
        o.stop(at + dur + 0.1);
      }
    }
  }

  /** A soft plucked note: sine plus a faint octave, with a long tail. */
  private pluck(note: number, at: number, level: number, bus: GainNode, echo = false) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0005, at + 2.4);
    g.connect(bus);
    const send = ctx.createGain();
    send.gain.value = 0.6;
    g.connect(send).connect(this.reverbSend);
    if (echo) g.connect(this.delay);
    for (const [mult, amp] of [
      [1, 1],
      [2, 0.18],
      [3, 0.05],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = midi(note) * mult;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(at);
      o.stop(at + 2.5);
    }
  }

  private cricket(at: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = 4200 + Math.random() * 400;
    const g = ctx.createGain();
    g.gain.value = 0;
    for (let i = 0; i < 3; i++) {
      const t = at + i * 0.06;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.012, t + 0.01);
      g.gain.linearRampToValueAtTime(0, t + 0.04);
    }
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g).connect(pan).connect(this.sfxBus);
    o.start(at);
    o.stop(at + 0.25);
  }

  /** Inharmonic partials make a convincing small bell. */
  private bell(at: number, level: number) {
    const ctx = this.ctx!;
    const base = midi(this.chord[0]! + 12);
    const out = ctx.createGain();
    out.gain.value = level * 0.08;
    out.connect(this.sfxBus);
    const send = ctx.createGain();
    send.gain.value = 1.2;
    out.connect(send).connect(this.reverbSend);
    for (const [r, a, d] of [
      [0.5, 0.6, 5],
      [1, 1, 4],
      [2.0, 0.5, 2.5],
      [2.4, 0.35, 2],
      [3.0, 0.25, 1.6],
      [4.2, 0.15, 1.1],
    ] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = base * r;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(a, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, at + d);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + d + 0.1);
    }
  }

  // ---------- Effects triggered by the game ----------

  private ready() {
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  /** A note from the current chord; later stages ring higher. */
  grew(stage: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const tones = this.chord;
    const n = tones[Math.floor(Math.random() * tones.length)]! + 12 + (stage >= 3 ? 12 : 0);
    this.pluck(n, ctx.currentTime + 0.02, 0.1, this.sfxBus);
    if (stage >= 3) this.pluck(n + 7, ctx.currentTime + 0.14, 0.06, this.sfxBus);
  }

  planted() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.22);
  }

  watered() {
    const ctx = this.ready();
    if (!ctx) return;
    for (let i = 0; i < 6; i++) {
      const t = ctx.currentTime + i * 0.05 + Math.random() * 0.04;
      const o = ctx.createOscillator();
      const f = 500 + Math.random() * 900;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g).connect(this.sfxBus);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  collected() {
    const ctx = this.ready();
    if (!ctx) return;
    const top = this.chord[this.chord.length - 1]! + 12;
    this.pluck(top, ctx.currentTime, 0.09, this.sfxBus);
    this.pluck(top + 5, ctx.currentTime + 0.09, 0.07, this.sfxBus);
  }

  discovered() {
    const ctx = this.ready();
    if (!ctx) return;
    [0, 4, 7, 12, 16].forEach((d, i) =>
      this.pluck(72 + d, ctx.currentTime + i * 0.11, 0.08, this.sfxBus, true),
    );
  }

  transformed() {
    const ctx = this.ready();
    if (!ctx) return;
    [0, 7, 12].forEach((d, i) =>
      this.pluck(this.chord[1]! + 12 + d, ctx.currentTime + i * 0.07, 0.06, this.sfxBus),
    );
  }

  /** A soft scoop of earth: a short low-passed noise burst and a little thud. */
  dug() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (!this.dirt) {
      const len = Math.floor(ctx.sampleRate * 0.25);
      this.dirt = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.dirt.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.dirt;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.2);
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(lp).connect(g).connect(this.sfxBus);
    src.start(t);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.14, t + 0.05);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(og).connect(this.sfxBus);
    o.start(t + 0.05);
    o.stop(t + 0.25);
  }
  private dirt: AudioBuffer | null = null;

  denied() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 160;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.2);
  }

  /** A small musical signature for world events, richer for rarer ones. */
  happening(rarity: 'common' | 'unusual' | 'rare' | 'legendary') {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = this.chord[0]! + 12;
    if (rarity === 'common') {
      this.pluck(base + 7, t, 0.04, this.sfxBus, true);
      return;
    }
    const steps =
      rarity === 'unusual' ? [0, 7] : rarity === 'rare' ? [0, 4, 7, 11] : [0, 4, 7, 11, 14, 19];
    steps.forEach((d, i) => this.pluck(base + d, t + i * 0.16, 0.06, this.sfxBus, true));
    if (rarity === 'legendary') this.bell(t + 1, 0.8);
  }

  ringBell() {
    const ctx = this.ready();
    if (ctx) this.bell(ctx.currentTime + 0.05, 0.7);
  }

  dispose() {
    clearInterval(this.timer);
    void this.ctx?.close();
  }
}
