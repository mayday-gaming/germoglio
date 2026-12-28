import type { Season } from '../sim/clock';
import type { SeedKind } from '../sim/data/seeds';

/**
 * Generative music and sound, all synthesised with Web Audio: no files.
 *
 * Music is written as a small score that plays itself: each season has its
 * own key, progression, tempo and instruments. Layers come in as the
 * island grows (pad, then bass, then a gentle arpeggio, then a melody
 * built from a short motif that returns with variations), so an empty
 * island sounds sparse and a lively town sounds full. Nights are slower,
 * lower and dreamier; rain muffles everything.
 *
 * Effects are tuned to the current scale, so planting and growing always
 * sound in key; every seed has its own little voice.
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
  /** 0..1 how lively the island is (number of plants). */
  life?: number;
  /** 0..1 dawn and early morning, for birdsong. */
  morning?: number;
  /** A storm surge is on. */
  storm?: boolean;
}

type Inst = 'marimba' | 'piano' | 'celesta' | 'harp' | 'flute' | 'musicbox';

interface Style {
  /** Tonic as MIDI note, scale degrees in semitones, chords as scale-degree roots. */
  tonic: number;
  scale: number[];
  progression: number[][];
  bpm: number;
  arp: Inst;
  lead: Inst;
  padBright: number;
}

const KEY = 'germoglio:audio';
const DEFAULTS: AudioSettings = { muted: false, music: 0.7, sfx: 0.8 };
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];

/** Chords as lists of scale degrees (0-based, can exceed 7 for extensions). */
const STYLES: Record<Season, Style> = {
  spring: {
    tonic: 65, // F
    scale: MAJOR,
    progression: [
      [0, 2, 4, 6],
      [3, 5, 7, 9],
      [5, 7, 9, 11],
      [4, 6, 8, 10],
    ],
    bpm: 78,
    arp: 'marimba',
    lead: 'flute',
    padBright: 1,
  },
  summer: {
    tonic: 62, // D
    scale: LYDIAN,
    progression: [
      [0, 2, 4, 6],
      [1, 3, 5, 7],
      [0, 2, 4, 8],
      [4, 6, 8, 10],
    ],
    bpm: 70,
    arp: 'harp',
    lead: 'marimba',
    padBright: 0.9,
  },
  autumn: {
    tonic: 57, // A
    scale: DORIAN,
    progression: [
      [0, 2, 4, 6],
      [3, 5, 7, 9],
      [6, 8, 10, 12],
      [4, 6, 8, 10],
    ],
    bpm: 64,
    arp: 'piano',
    lead: 'piano',
    padBright: 0.65,
  },
  winter: {
    tonic: 64, // E
    scale: AEOLIAN,
    progression: [
      [0, 2, 4, 6],
      [5, 7, 9, 11],
      [2, 4, 6, 8],
      [6, 8, 10, 12],
    ],
    bpm: 58,
    arp: 'celesta',
    lead: 'musicbox',
    padBright: 0.75,
  },
};

/** Arpeggio patterns, as indexes into the chord (eighth notes; -1 = rest). */
const PATTERNS = [
  [0, 2, 1, 3, 2, 1, -1, 2],
  [0, -1, 2, 3, -1, 2, 1, -1],
  [0, 1, 2, 3, 2, 1, 2, -1],
  [0, -1, -1, 2, -1, -1, 3, -1],
];

export class AudioEngine {
  settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private musicTone!: BiquadFilterNode;
  private sfxBus!: GainNode;
  private reverbSend!: GainNode;
  private delay!: DelayNode;
  private padBus!: BiquadFilterNode;
  private wind?: { gain: GainNode; filter: BiquadFilterNode };
  private rain?: GainNode;
  private sea?: GainNode;
  private sky: Sky = { night: 0, rain: 0, gust: 0.5, season: 'spring', bells: 0, life: 0 };
  private timer = 0;

  // Score state.
  private style: Style = STYLES.spring;
  private bar = 0;
  private nextBarAt = 0;
  private motif: number[] = [];
  private pattern = PATTERNS[0]!;
  private nextBellAt = 0;
  private nextCricketAt = 0;
  private nextBirdAt = 0;
  private nextOwlAt = 0;
  private nextThunderAt = 0;
  /** Chord currently sounding, as MIDI notes (for effects in tune). */
  private chord: number[] = [65, 69, 72, 76];
  private collectStreak = 0;
  private lastCollect = 0;
  private dirt: AudioBuffer | null = null;
  private hammer: AudioBuffer | null = null;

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
    this.musicBus.gain.setTargetAtTime(music * 0.6, t, 0.2);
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
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicTone = ctx.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = 9000;
    this.musicBus.connect(this.musicTone).connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);

    // A warm hall: synthetic impulse response with a darker tail.
    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(5, 2.6);
    const verbTone = ctx.createBiquadFilter();
    verbTone.type = 'lowpass';
    verbTone.frequency.value = 4200;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.85;
    this.reverbSend.connect(reverb).connect(verbTone).connect(this.master);

    // Dotted-eighth echo for the lead.
    this.delay = ctx.createDelay(2);
    this.delay.delayTime.value = 0.6;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const dl = ctx.createBiquadFilter();
    dl.type = 'lowpass';
    dl.frequency.value = 2600;
    this.delay.connect(dl).connect(fb).connect(this.delay);
    dl.connect(this.reverbSend);
    const delayOut = ctx.createGain();
    delayOut.gain.value = 0.28;
    dl.connect(delayOut).connect(this.musicBus);

    this.padBus = ctx.createBiquadFilter();
    this.padBus.type = 'lowpass';
    this.padBus.frequency.value = 1400;
    this.padBus.Q.value = 0.5;
    this.padBus.connect(this.musicBus);
    const padSend = ctx.createGain();
    padSend.gain.value = 0.55;
    this.padBus.connect(padSend).connect(this.reverbSend);

    this.buildAmbience();
    this.applyVolumes();
    this.nextBarAt = ctx.currentTime + 0.4;
    this.nextBellAt = ctx.currentTime + 25;
    this.nextBirdAt = ctx.currentTime + 4;
    this.newMotif();
    this.timer = window.setInterval(() => this.schedule(), 120);
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        // Slightly low-passed noise: a softer, less hissy tail.
        lp += (Math.random() * 2 - 1 - lp) * 0.35;
        d[i] =
          lp *
          Math.pow(1 - i / len, decay) *
          (i < ctx.sampleRate * 0.02 ? i / (ctx.sampleRate * 0.02) : 1);
      }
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
    // Sea: low surf that swells and ebbs, panned wide.
    const sea = this.noise();
    const seaF = ctx.createBiquadFilter();
    seaF.type = 'lowpass';
    seaF.frequency.value = 420;
    this.sea = ctx.createGain();
    this.sea.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.035;
    lfo.connect(lfoGain).connect(this.sea.gain);
    lfo.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.05;
    const lfo2g = ctx.createGain();
    lfo2g.gain.value = 160;
    lfo2.connect(lfo2g).connect(seaF.frequency);
    lfo2.start();
    sea.connect(seaF).connect(this.sea).connect(this.sfxBus);

    const wind = this.noise();
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 500;
    wf.Q.value = 0.8;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    wind.connect(wf).connect(wg).connect(this.sfxBus);
    this.wind = { gain: wg, filter: wf };

    const rain = this.noise();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1300;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    rain.connect(hp).connect(lp).connect(this.rain).connect(this.sfxBus);
  }

  /** Called a few times per second with what the world is doing. */
  update(sky: Sky) {
    this.sky = { ...sky, life: sky.life ?? this.sky.life ?? 0 };
    if (!this.ctx || !this.wind || !this.rain) return;
    const t = this.ctx.currentTime;
    const storm = sky.storm ? 1 : 0;
    this.wind.gain.gain.setTargetAtTime(0.012 + 0.06 * sky.gust * sky.gust + 0.1 * storm, t, 0.8);
    this.wind.filter.frequency.setTargetAtTime(330 + sky.gust * 520 + storm * 200, t, 1);
    this.rain.gain.setTargetAtTime(0.15 * sky.rain, t, 1.2);
    this.sea?.gain.setTargetAtTime(0.05 + storm * 0.06, t, 2);
    this.padBus.frequency.setTargetAtTime(
      (600 + (1 - sky.night) * 1100) * this.style.padBright,
      t,
      3,
    );
    // Rain and storms muffle the music a little, like hearing it from indoors.
    this.musicTone.frequency.setTargetAtTime(9000 - sky.rain * 6000 - storm * 2000, t, 2);
  }

  // ---------- The score ----------

  private degree(d: number, base = this.style.tonic) {
    const s = this.style.scale;
    const oct = Math.floor(d / s.length);
    return base + s[((d % s.length) + s.length) % s.length]! + oct * 12;
  }

  /** A four-bar melody built from a short motif: question, answer, return, cadence. */
  private newMotif() {
    const cell = [0, 2, 4, 3, 2, 4, 5, 4].map((x) => x + Math.floor(Math.random() * 3) - 1);
    const shape = (shift: number) => cell.slice(0, 4).map((x) => x + shift);
    this.motif = [...shape(0), ...shape(2), ...shape(0), ...[4, 3, 1, 0]];
    this.pattern = PATTERNS[Math.floor(Math.random() * PATTERNS.length)]!;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // Change style only at a bar line, so seasons cross-fade musically.
    if (now + 0.25 >= this.nextBarAt) this.playBar(this.nextBarAt);
    this.ambience(now);
  }

  private playBar(at: number) {
    const sky = this.sky;
    const night = sky.night > 0.55;
    if (this.bar % 8 === 0) {
      this.style = STYLES[sky.season];
      if (this.bar % 16 === 0) this.newMotif();
    }
    const st = this.style;
    const beat = 60 / (st.bpm * (night ? 0.82 : 1));
    const barLen = beat * 4;
    const chordDeg = st.progression[Math.floor(this.bar / 2) % st.progression.length]!;
    const down = night ? -12 : 0;
    this.chord = chordDeg.map((d) => this.degree(d) + down);
    const life = sky.life ?? 0;

    // Pad on every second bar, it sustains across both.
    if (this.bar % 2 === 0)
      this.pad(
        this.chord.map((n) => n - 12),
        at,
        barLen * 2 + 1.2,
      );

    // Bass when there is something to stand on.
    if (life > 0.08) {
      const root = this.degree(chordDeg[0]!) - 24 + (night ? 0 : 0);
      this.bass(root, at, barLen * 0.9, 0.12);
      if (life > 0.4 && !night) this.bass(root + 7, at + beat * 2.5, beat * 1.2, 0.06);
    }

    // Arpeggio: eighth notes over the chord, thinner at night.
    if (life > 0.2) {
      const step = beat / 2;
      const swing = step * 0.08;
      for (let i = 0; i < 8; i++) {
        const idx = this.pattern[i]!;
        if (idx < 0) continue;
        if (night && i % 2 === 1) continue;
        const n = this.chord[idx % this.chord.length]! + 12;
        const vel = (i === 0 ? 0.075 : 0.05) * (0.85 + Math.random() * 0.3);
        this.voice(st.arp, n, at + i * step + (i % 2 ? swing : 0), vel, this.musicBus);
      }
    }

    // Melody: the motif, one phrase every other four bars, sometimes varied.
    if (life > 0.45 && Math.floor(this.bar / 4) % 2 === 1) {
      const phraseBar = this.bar % 4;
      const notes = this.motif.slice(phraseBar * 4, phraseBar * 4 + 4);
      notes.forEach((d, i) => {
        if (i === 3 && phraseBar !== 3 && Math.random() < 0.5) return; // breathe
        const len = i === 3 ? beat * 1.6 : beat * 0.95;
        const deg = d + (Math.random() < 0.12 ? 1 : 0);
        this.voice(
          st.lead,
          this.degree(deg) + 12 + down,
          at + i * beat,
          0.07,
          this.musicBus,
          len,
          true,
        );
      });
    } else if (life <= 0.45 && Math.random() < (night ? 0.35 : 0.5)) {
      // Early on: just a few sparse notes, as before.
      const d =
        chordDeg[Math.floor(Math.random() * chordDeg.length)]! + (Math.random() < 0.3 ? 7 : 0);
      this.voice(
        st.lead,
        this.degree(d) + 12 + down,
        at + beat * Math.floor(Math.random() * 4),
        0.06,
        this.musicBus,
        beat * 2,
        true,
      );
    }

    this.bar++;
    this.nextBarAt = at + barLen;
  }

  private pad(notes: number[], at: number, dur: number) {
    const ctx = this.ctx!;
    for (const n of notes) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.032, at + 2.5);
      g.gain.setValueAtTime(0.032, at + dur - 2.5);
      g.gain.linearRampToValueAtTime(0, at + dur);
      g.connect(this.padBus);
      for (const [type, detune] of [
        ['sine', -7],
        ['triangle', 5],
        ['sine', 1202],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = midi(n);
        o.detune.value = detune;
        const og = ctx.createGain();
        og.gain.value = detune > 1000 ? 0.12 : 1;
        o.connect(og).connect(g);
        o.start(at);
        o.stop(at + dur + 0.1);
      }
    }
  }

  private bass(note: number, at: number, dur: number, level: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midi(note);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.04);
    g.gain.exponentialRampToValueAtTime(level * 0.4, at + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, at + dur + 0.4);
    o.connect(lp).connect(g).connect(this.musicBus);
    o.start(at);
    o.stop(at + dur + 0.5);
  }

  /** The instruments: additive and FM sketches of real timbres. */
  private voice(
    inst: Inst,
    note: number,
    at: number,
    level: number,
    bus: GainNode,
    len = 1,
    echo = false,
  ) {
    const ctx = this.ctx!;
    const f = midi(note);
    const out = ctx.createGain();
    out.gain.value = 1;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (note - 72) / 30));
    out.connect(pan).connect(bus);
    const send = ctx.createGain();
    send.gain.value = inst === 'celesta' || inst === 'musicbox' ? 0.8 : 0.5;
    out.connect(send).connect(this.reverbSend);
    if (echo) out.connect(this.delay);

    const partial = (
      mult: number,
      amp: number,
      decay: number,
      type: OscillatorType = 'sine',
      attack = 0.005,
    ) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level * amp, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0003, at + decay);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + decay + 0.05);
    };

    switch (inst) {
      case 'marimba':
        partial(1, 1, 1.1);
        partial(4, 0.35, 0.18);
        partial(10, 0.08, 0.05);
        break;
      case 'harp':
        partial(1, 1, 2.2, 'triangle');
        partial(2, 0.3, 1.2);
        partial(3, 0.12, 0.6);
        break;
      case 'piano': {
        partial(1, 1, 2.6, 'sine', 0.004);
        partial(2, 0.45, 1.6);
        partial(3, 0.18, 0.9);
        partial(4.02, 0.07, 0.5);
        // Felt hammer: a breath of filtered noise.
        if (!this.hammer) {
          const n = Math.floor(ctx.sampleRate * 0.03);
          this.hammer = ctx.createBuffer(1, n, ctx.sampleRate);
          const d = this.hammer.getChannelData(0);
          for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        }
        const src = ctx.createBufferSource();
        src.buffer = this.hammer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f * 3;
        const hg = ctx.createGain();
        hg.gain.value = level * 0.5;
        src.connect(bp).connect(hg).connect(out);
        src.start(at);
        break;
      }
      case 'celesta':
        partial(1, 1, 1.6);
        partial(2, 0.2, 0.7);
        partial(4, 0.12, 0.3);
        break;
      case 'musicbox':
        partial(2, 0.9, 1.4);
        partial(5.4, 0.2, 0.35);
        partial(8.9, 0.08, 0.15);
        break;
      case 'flute': {
        // Breathy sine with gentle vibrato and a soft attack.
        const o = ctx.createOscillator();
        o.frequency.value = f;
        const vib = ctx.createOscillator();
        vib.frequency.value = 5.2;
        const vg = ctx.createGain();
        vg.gain.setValueAtTime(0, at);
        vg.gain.linearRampToValueAtTime(f * 0.006, at + 0.4);
        vib.connect(vg).connect(o.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(level * 0.9, at + 0.09);
        g.gain.setValueAtTime(level * 0.8, at + Math.max(0.1, len - 0.15));
        g.gain.linearRampToValueAtTime(0, at + len + 0.25);
        o.connect(g).connect(out);
        const h = ctx.createOscillator();
        h.frequency.value = f * 2;
        const hg = ctx.createGain();
        hg.gain.value = 0.12;
        h.connect(hg).connect(g);
        for (const x of [o, vib, h]) {
          x.start(at);
          x.stop(at + len + 0.3);
        }
        break;
      }
    }
  }

  // ---------- Ambience: crickets, birds, owls, bells, thunder ----------

  private ambience(now: number) {
    const sky = this.sky;
    const warm = sky.season === 'summer' || sky.season === 'spring';
    if (warm && sky.night > 0.6 && sky.rain < 0.2 && now >= this.nextCricketAt) {
      this.cricket(now + Math.random() * 0.2);
      this.nextCricketAt = now + 0.6 + Math.random() * 1.8;
    }
    if (sky.night < 0.3 && sky.rain < 0.3 && sky.season !== 'winter' && now >= this.nextBirdAt) {
      const k = sky.morning ?? 0.3;
      this.bird(now + 0.05);
      this.nextBirdAt = now + (3 + Math.random() * 9) / (0.4 + k);
    }
    if (
      sky.night > 0.7 &&
      (sky.season === 'autumn' || sky.season === 'winter') &&
      now >= this.nextOwlAt
    ) {
      this.owl(now + 0.1);
      this.nextOwlAt = now + 25 + Math.random() * 30;
    }
    if (sky.bells > 0 && now >= this.nextBellAt) {
      this.bell(now + 0.1, 0.5);
      this.nextBellAt = now + 28 + Math.random() * 30;
    }
    if (sky.storm && now >= this.nextThunderAt) {
      this.thunder(now + 0.1);
      this.nextThunderAt = now + 9 + Math.random() * 14;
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
      g.gain.linearRampToValueAtTime(0.01, t + 0.01);
      g.gain.linearRampToValueAtTime(0, t + 0.04);
    }
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g).connect(pan).connect(this.sfxBus);
    o.start(at);
    o.stop(at + 0.25);
  }

  /** A small songbird: quick chirps sweeping up and down. */
  private bird(at: number) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.8 - 0.9;
    const out = ctx.createGain();
    out.gain.value = 0.018;
    out.connect(pan).connect(this.sfxBus);
    const send = ctx.createGain();
    send.gain.value = 0.4;
    out.connect(send).connect(this.reverbSend);
    const base = 2600 + Math.random() * 1400;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t = at + i * (0.09 + Math.random() * 0.05);
      const o = ctx.createOscillator();
      const up = Math.random() < 0.5;
      o.frequency.setValueAtTime(base * (up ? 0.8 : 1.2), t);
      o.frequency.exponentialRampToValueAtTime(base * (up ? 1.3 : 0.75), t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  private owl(at: number) {
    const ctx = this.ctx!;
    for (const [dt, f, len] of [
      [0, 380, 0.35],
      [0.55, 360, 0.5],
    ] as const) {
      const t = at + dt;
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f * 1.05, t);
      o.frequency.linearRampToValueAtTime(f, t + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.03, t + 0.08);
      g.gain.linearRampToValueAtTime(0, t + len);
      const send = ctx.createGain();
      send.gain.value = 1.4;
      o.connect(g).connect(this.sfxBus);
      g.connect(send).connect(this.reverbSend);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }

  private thunder(at: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    const len = Math.floor(ctx.sampleRate * 3);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += (Math.random() * 2 - 1 - lp) * 0.04;
      d[i] = lp * Math.pow(1 - i / len, 1.5) * 6;
    }
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.35, at + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, at + 3);
    src.connect(g).connect(this.sfxBus);
    src.start(at);
  }

  /** Inharmonic partials make a convincing small bell. */
  private bell(at: number, level: number) {
    const ctx = this.ctx!;
    const base = midi(this.style.tonic + 12);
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

  /** A short burst of shaped noise through a filter: knocks, rustles, splashes. */
  private burst(
    at: number,
    dur: number,
    type: BiquadFilterType,
    freq: number,
    q: number,
    level: number,
    sweepTo?: number,
  ) {
    const ctx = this.ctx!;
    if (!this.dirt) {
      const len = Math.floor(ctx.sampleRate * 0.6);
      this.dirt = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.dirt.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.dirt;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(freq, at);
    if (sweepTo) fl.frequency.exponentialRampToValueAtTime(sweepTo, at + dur);
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + Math.min(0.01, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
    src.connect(fl).connect(g).connect(this.sfxBus);
    src.start(at, Math.random() * 0.3);
    src.stop(at + dur + 0.05);
  }

  private tone(
    at: number,
    f0: number,
    f1: number,
    dur: number,
    level: number,
    type: OscillatorType = 'sine',
  ) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  /** A note of the current chord, high up: effects always sound in key. */
  private inKey(octaves = 1) {
    const c = this.chord;
    return c[Math.floor(Math.random() * c.length)]! + 12 * octaves;
  }

  /** Each seed has its own little sound as it goes into the ground. */
  planted(kind?: SeedKind) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    // A soft thump of earth under everything.
    this.tone(t, 150, 70, 0.16, 0.16);
    switch (kind) {
      case 'stone':
      case 'ember':
        this.burst(t, 0.07, 'bandpass', 1800, 4, 0.22);
        this.tone(t, 420, 300, 0.08, 0.08, 'triangle');
        break;
      case 'wood':
      case 'tree':
        this.burst(t, 0.09, 'bandpass', 700, 8, 0.25);
        this.burst(t + 0.07, 0.08, 'bandpass', 950, 8, 0.15);
        break;
      case 'moss':
      case 'flowers':
      case 'mistbell':
        this.burst(t, 0.22, 'bandpass', 2400, 0.8, 0.1, 900);
        break;
      case 'glass':
      case 'lumen':
        this.voice('celesta', this.inKey(2), t + 0.02, 0.06, this.sfxBus);
        break;
      case 'water':
        this.tone(t + 0.02, 900, 300, 0.12, 0.1);
        this.tone(t + 0.1, 1300, 600, 0.08, 0.05);
        break;
      case 'hive':
        this.tone(t, 220, 230, 0.35, 0.04, 'sawtooth');
        break;
      default:
        this.voice('marimba', this.inKey(1), t + 0.02, 0.05, this.sfxBus);
    }
  }

  /** A note from the current chord; the grown stage adds a little flourish. */
  grew(stage: number, kind?: SeedKind) {
    const ctx = this.ready();
    if (!ctx) return;
    const inst: Inst =
      kind === 'glass' || kind === 'lumen' || kind === 'mistbell'
        ? 'celesta'
        : kind === 'stone' || kind === 'wood' || kind === 'mill'
          ? 'marimba'
          : 'harp';
    const n = this.inKey(stage >= 3 ? 2 : 1);
    this.voice(inst, n, ctx.currentTime + 0.02, 0.07, this.sfxBus);
    if (stage >= 3)
      this.voice(
        inst,
        n + (this.style.scale[4]! - this.style.scale[0]!),
        ctx.currentTime + 0.13,
        0.05,
        this.sfxBus,
      );
  }

  watered() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.45, 'bandpass', 3200, 1.2, 0.08, 1800);
    for (let i = 0; i < 5; i++) {
      const s = t + 0.05 + i * 0.06 + Math.random() * 0.05;
      const f = 700 + Math.random() * 900;
      this.tone(s, f, f * 1.7, 0.06, 0.035);
    }
  }

  /** Each bubble in a quick run climbs a step higher, so streaks sing. */
  collected() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.collectStreak = t - this.lastCollect < 2.5 ? Math.min(this.collectStreak + 1, 7) : 0;
    this.lastCollect = t;
    const s = this.style;
    const d = this.collectStreak;
    const n1 = this.degree(d + 7, s.tonic + 12);
    const n2 = this.degree(d + 9, s.tonic + 12);
    this.tone(t, 1600, 2600, 0.05, 0.03);
    this.voice('celesta', n1, t + 0.01, 0.07, this.sfxBus);
    this.voice('celesta', n2, t + 0.09, 0.05, this.sfxBus);
  }

  discovered() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 2, 4, 7, 9].forEach((d, i) =>
      this.voice(
        'celesta',
        this.degree(d, this.style.tonic + 12),
        t + i * 0.09,
        0.07,
        this.sfxBus,
        1,
        true,
      ),
    );
  }

  transformed() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.5, 'bandpass', 900, 1, 0.06, 3500);
    [0, 4, 7].forEach((d, i) =>
      this.voice(
        'harp',
        this.degree(d, this.style.tonic + 12),
        t + 0.05 + i * 0.07,
        0.06,
        this.sfxBus,
      ),
    );
  }

  /** A soft scoop of earth. */
  dug() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(t, 0.22, 'lowpass', 1400, 0.7, 0.22, 300);
    this.tone(t + 0.05, 120, 60, 0.18, 0.14);
  }

  denied() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(t, 200, 150, 0.16, 0.07, 'triangle');
    this.tone(t + 0.1, 170, 130, 0.16, 0.05, 'triangle');
  }

  /** A soft tick when a tool is picked. */
  tick() {
    const ctx = this.ready();
    if (!ctx) return;
    this.burst(ctx.currentTime, 0.03, 'bandpass', 3000, 3, 0.06);
  }

  /** A page turning, for panels. */
  page() {
    const ctx = this.ready();
    if (!ctx) return;
    this.burst(ctx.currentTime, 0.25, 'bandpass', 1800, 0.7, 0.06, 4200);
  }

  /** A short rising run for a finished quest. */
  fanfare() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 1, 2, 4, 7].forEach((d, i) =>
      this.voice('marimba', this.degree(d, this.style.tonic + 12), t + i * 0.08, 0.07, this.sfxBus),
    );
    this.voice(
      'celesta',
      this.degree(7, this.style.tonic + 24),
      t + 0.45,
      0.06,
      this.sfxBus,
      1,
      true,
    );
  }

  /** The intro's opening: a slow rising arpeggio over a long pad, then a bell. */
  introSwell() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    const base = this.style.tonic + 12;
    this.pad(
      this.chord.map((n) => n),
      t,
      7,
    );
    [0, 2, 4, 7, 9, 11, 14].forEach((d, i) =>
      this.voice('celesta', this.degree(d, base), t + 0.3 + i * 0.22, 0.05, this.sfxBus, 1.4, true),
    );
    this.bell(t + 2, 0.7);
  }

  /** A soft two-note chime for each captioned shot of the intro. */
  introBeat(i: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = this.style.tonic + 12;
    this.voice('harp', this.degree(i * 2, base), t, 0.05, this.sfxBus, 1, true);
    this.voice('harp', this.degree(i * 2 + 4, base), t + 0.18, 0.045, this.sfxBus, 1, true);
  }

  /** A small musical signature for world events, richer for rarer ones. */
  happening(rarity: 'common' | 'unusual' | 'rare' | 'legendary') {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = this.style.tonic + 12;
    if (rarity === 'common') {
      this.voice('harp', this.degree(4, base), t, 0.05, this.sfxBus, 1, true);
      return;
    }
    const steps =
      rarity === 'unusual' ? [0, 4] : rarity === 'rare' ? [0, 2, 4, 6] : [0, 2, 4, 6, 7, 9, 11];
    steps.forEach((d, i) =>
      this.voice(
        rarity === 'legendary' ? 'celesta' : 'harp',
        this.degree(d, base),
        t + i * 0.13,
        0.06,
        this.sfxBus,
        1,
        true,
      ),
    );
    if (rarity === 'legendary') {
      this.pad(
        this.chord.map((n) => n),
        t + 0.2,
        4,
      );
      this.bell(t + 1, 0.8);
    }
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
