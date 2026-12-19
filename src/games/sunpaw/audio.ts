// Sound for the game, made in code with the Web Audio API: no audio files.
//
// Mix (see the audio-design skill): every voice plays into a bus, and the
// settings sliders act only on bus gains, never on single sounds.
//
//   sfx voices  -> sfx bus ---------------------\
//   music voices -> music bus -> duck bus -------> master -> limiter -> speakers
//
// Sliders are squared before they become gain, so the change is spread over the
// whole slider. The duck bus dips the music under big stingers without touching
// the player's music setting. Repeated sounds get small pitch and volume offsets.
//
// Browsers start audio only after a tap or key press, so nothing is created
// until the first one (see `unlock`).

export interface SoundSettings {
  /** 0..1 */
  sfx: number;
  /** 0..1 */
  music: number;
  muted: boolean;
}

const KEY = 'sunpaw:settings';
const DEFAULTS: SoundSettings = { sfx: 0.8, music: 0.5, muted: false };

export function loadSoundSettings(): SoundSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      sfx: typeof s.sfx === 'number' ? clamp01(s.sfx) : DEFAULTS.sfx,
      music: typeof s.music === 'number' ? clamp01(s.music) : DEFAULTS.music,
      muted: s.muted === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}
export function saveSoundSettings(s: SoundSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage may be off */
  }
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/* ---------- graph ---------- */

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let duckBus: GainNode;
let noiseBuf: AudioBuffer;
let settings: SoundSettings = { ...DEFAULTS };

function build(): AudioContext | null {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    return null;
  }
  // A gentle limiter keeps summed sounds from clipping.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);
  master = ctx.createGain();
  master.connect(limiter);
  sfxBus = ctx.createGain();
  sfxBus.connect(master);
  duckBus = ctx.createGain();
  duckBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.connect(duckBus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  applyGains(true);
  document.addEventListener('visibilitychange', onVisibility);
  return ctx;
}

function applyGains(now = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const set = (p: AudioParam, v: number) => (now ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.03));
  set(master.gain, settings.muted ? 0 : 1);
  set(sfxBus.gain, settings.sfx * settings.sfx);
  set(musicBus.gain, settings.music * settings.music);
}

/** Use new settings. Safe to call before audio has started. */
export function applySoundSettings(s: SoundSettings) {
  settings = { ...s };
  applyGains();
}

/** Start or wake the audio. Call from a tap or key press handler. */
export function unlock() {
  const c = build();
  if (!c) return;
  if (c.state === 'suspended' && !document.hidden) c.resume().catch(() => {});
  startScheduler();
}

function onVisibility() {
  if (!ctx) return;
  // No sound from a background tab; pick up where it left off on return.
  if (document.hidden) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
}

const live = () => !!ctx && ctx.state === 'running' && !settings.muted;

/* ---------- voices ---------- */

const jitter = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;

interface ToneOpts {
  type?: OscillatorType;
  /** Peak gain, before the bus. */
  gain?: number;
  attack?: number;
  /** Seconds from the start to slide the pitch to `slide`. */
  slide?: number;
  slideTo?: number;
  /** Seconds after now. */
  at?: number;
  bus?: AudioNode;
  /** Lowpass cutoff in Hz. */
  lp?: number;
}

function tone(freq: number, dur: number, o: ToneOpts = {}) {
  const c = ctx!;
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + (o.slide ?? dur));
  const peak = o.gain ?? 0.2;
  const a = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out: AudioNode = g;
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    g.connect(f);
    out = f;
  }
  osc.connect(g);
  out.connect(o.bus ?? sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

interface NoiseOpts {
  type?: BiquadFilterType;
  freq?: number;
  freqTo?: number;
  q?: number;
  gain?: number;
  attack?: number;
  at?: number;
  bus?: AudioNode;
}

function noise(dur: number, o: NoiseOpts = {}) {
  const c = ctx!;
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq ?? 1000, t);
  if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t + dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(o.bus ?? sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

/** Dip the music for a moment, e.g. under a win jingle. */
function duck(seconds: number, to = 0.3) {
  const t = ctx!.currentTime;
  duckBus.gain.cancelScheduledValues(t);
  duckBus.gain.setTargetAtTime(to, t, 0.04);
  duckBus.gain.setTargetAtTime(1, t + seconds, 0.3);
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** C major pentatonic, as semitones above C. */
const PENTA = [0, 2, 4, 7, 9];
const penta = (step: number, root = 72) => hz(root + PENTA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5));

/* ---------- sound effects ---------- */

export type Sfx =
  | 'tap'
  | 'hand'
  | 'hit'
  | 'bigHit'
  | 'blocked'
  | 'block'
  | 'heal'
  | 'hurt'
  | 'pop'
  | 'coin'
  | 'discard'
  | 'card'
  | 'relic'
  | 'step'
  | 'encounter'
  | 'victory'
  | 'won'
  | 'lost';

/**
 * Play a sound. `level` is how strong the moment is, 0..1: for `hand` it is how
 * good the poker hand is, and sets how many notes the chime has.
 */
export function sfx(name: Sfx, level = 0, delay = 0) {
  if (!live() || settings.sfx <= 0) return;
  const at = delay;
  switch (name) {
    case 'tap':
      tone(1320 * jitter(0.04), 0.05, { type: 'sine', gain: 0.06, at });
      break;
    case 'hand': {
      // A rising music-box arpeggio: 2 notes for a high card, up to 6 for a straight flush.
      const notes = 2 + Math.round(clamp01(level) * 4);
      const start = Math.round(clamp01(level) * 3);
      for (let i = 0; i < notes; i++) {
        const f = penta(start + i);
        tone(f, 0.35, { type: 'triangle', gain: 0.14, at: at + i * 0.055 });
        tone(f * 2, 0.2, { type: 'sine', gain: 0.04, at: at + i * 0.055 });
      }
      break;
    }
    case 'hit':
    case 'bigHit': {
      const big = name === 'bigHit';
      const p = jitter(0.06);
      tone((big ? 150 : 200) * p, big ? 0.28 : 0.18, { type: 'sine', gain: big ? 0.5 : 0.35, slideTo: 45, at });
      noise(big ? 0.22 : 0.12, { type: 'lowpass', freq: big ? 2400 : 1800, freqTo: 300, gain: big ? 0.35 : 0.22, at });
      break;
    }
    case 'blocked':
      tone(1800 * jitter(0.03), 0.18, { type: 'triangle', gain: 0.09, at });
      tone(2700 * jitter(0.03), 0.12, { type: 'sine', gain: 0.05, at });
      noise(0.06, { type: 'highpass', freq: 3000, gain: 0.08, at });
      break;
    case 'block':
      tone(260 * jitter(0.03), 0.16, { type: 'triangle', gain: 0.2, slideTo: 190, at });
      noise(0.08, { type: 'bandpass', freq: 900, q: 2, gain: 0.12, at });
      break;
    case 'heal':
      [0, 2, 4].forEach((s, i) => tone(penta(s + 5), 0.4, { type: 'sine', gain: 0.08, attack: 0.02, at: at + i * 0.07 }));
      break;
    case 'hurt':
      tone(320 * jitter(0.05), 0.22, { type: 'square', gain: 0.07, slideTo: 140, lp: 1400, at });
      tone(110, 0.25, { type: 'sine', gain: 0.4, slideTo: 50, at });
      noise(0.14, { type: 'lowpass', freq: 1200, freqTo: 200, gain: 0.25, at });
      break;
    case 'pop':
      tone(420 * jitter(0.05), 0.09, { type: 'sine', gain: 0.25, slideTo: 1400, slide: 0.06, at });
      noise(0.05, { type: 'highpass', freq: 2500, gain: 0.1, at: at + 0.05 });
      break;
    case 'coin':
      tone(988, 0.08, { type: 'square', gain: 0.05, lp: 4000, at });
      tone(1319, 0.3, { type: 'square', gain: 0.05, lp: 4000, at: at + 0.07 });
      break;
    case 'discard':
      noise(0.18, { type: 'bandpass', freq: 600, freqTo: 3000, q: 1.5, gain: 0.14, attack: 0.03, at });
      break;
    case 'card':
      noise(0.12, { type: 'bandpass', freq: 2000, freqTo: 900, q: 1.2, gain: 0.12, attack: 0.01, at });
      tone(penta(7), 0.3, { type: 'triangle', gain: 0.08, at: at + 0.06 });
      break;
    case 'relic':
      [0, 4, 7, 12].forEach((s, i) => tone(hz(79 + s), 0.6, { type: 'sine', gain: 0.07, attack: 0.01, at: at + i * 0.05 }));
      break;
    case 'step':
      tone(180 * jitter(0.08), 0.1, { type: 'sine', gain: 0.18, slideTo: 120, at });
      noise(0.05, { type: 'lowpass', freq: 700, gain: 0.08, at });
      break;
    case 'encounter':
      tone(98, 0.5, { type: 'sine', gain: 0.35, slideTo: 60, at });
      tone(hz(57), 0.45, { type: 'triangle', gain: 0.08, at: at + 0.12 });
      tone(hz(60), 0.45, { type: 'triangle', gain: 0.08, at: at + 0.24 });
      break;
    case 'victory':
      duck(1.2);
      [0, 4, 7, 12].forEach((s, i) => tone(hz(72 + s), 0.45, { type: 'triangle', gain: 0.13, at: at + i * 0.1 }));
      break;
    case 'won':
      duck(2.5, 0.15);
      [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(hz(72 + s), i === 6 ? 1.2 : 0.4, { type: 'triangle', gain: 0.13, at: at + i * 0.14 }));
      tone(hz(48), 1.6, { type: 'sine', gain: 0.15, attack: 0.05, at: at + 0.84 });
      break;
    case 'lost':
      duck(2.5, 0.1);
      [7, 3, 0, -5].forEach((s, i) => tone(hz(67 + s), 0.6, { type: 'triangle', gain: 0.11, attack: 0.02, at: at + i * 0.28 }));
      break;
  }
}

/* ---------- music ---------- */

export type Mood = 'off' | 'calm' | 'battle' | 'boss';

const BPM = 92;
const BEAT = 60 / BPM;
/** Chords as midi roots + intervals, one per bar. */
const CALM: number[][] = [
  [60, 64, 67], // C
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [55, 59, 62], // G
];
const BOSS: number[][] = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [50, 53, 57], // Dm
  [52, 56, 59], // E
];

let mood: Mood = 'off';
/** The mood actually playing: changes only on a bar line. */
let playing: Mood = 'off';
let timer: number | null = null;
let nextBeat = 0;
let beat = 0;

/** Set what kind of music plays. Changes land on the next bar. */
export function setMood(m: Mood) {
  mood = m;
}

function startScheduler() {
  if (timer != null || !ctx) return;
  nextBeat = ctx.currentTime + 0.1;
  timer = window.setInterval(schedule, 50);
}

function schedule() {
  const c = ctx;
  if (!c || c.state !== 'running') return;
  // After a long stall, start again from now rather than catching up.
  if (nextBeat < c.currentTime - 0.2) nextBeat = c.currentTime + 0.05;
  while (nextBeat < c.currentTime + 0.15) {
    if (beat % 4 === 0) playing = mood;
    if (playing !== 'off' && !settings.muted && settings.music > 0) playBeat(beat, nextBeat - c.currentTime);
    beat++;
    nextBeat += BEAT;
  }
}

/** A small seeded pattern so the melody varies bar to bar but repeats every 8 bars. */
const melodyHit = (bar: number, slot: number) => ((bar % 8) * 7 + slot * 13) % 5;

function playBeat(n: number, at: number) {
  const bus = musicBus;
  const bar = Math.floor(n / 4);
  const b = n % 4;
  const prog = playing === 'boss' ? BOSS : CALM;
  const chord = prog[bar % prog.length];
  const fight = playing === 'battle' || playing === 'boss';

  // Soft pad, held for the bar.
  if (b === 0) {
    for (const m of chord) {
      tone(hz(m), BEAT * 4, { type: 'triangle', gain: 0.035, attack: 0.4, lp: 1200, at, bus });
      tone(hz(m) * 1.004, BEAT * 4, { type: 'sine', gain: 0.025, attack: 0.5, at, bus });
    }
  }

  // Music box melody on eighth notes, from the chord's tones an octave or two up.
  for (let half = 0; half < 2; half++) {
    const slot = b * 2 + half;
    const h = melodyHit(bar, slot);
    if (h >= (fight ? 2 : 3)) continue; // rests
    const pick = chord[(slot + bar) % 3] + (h === 0 ? 24 : 12);
    const t = at + half * (BEAT / 2);
    tone(hz(pick), 0.6, { type: 'sine', gain: 0.05, at: t, bus });
    tone(hz(pick) * 2, 0.25, { type: 'sine', gain: 0.012, at: t, bus });
  }

  if (!fight) return;
  // Fights add a bass pulse and light percussion on top.
  tone(hz(chord[0] - 24), BEAT * 0.9, { type: 'triangle', gain: 0.12, lp: 600, at, bus });
  if (b === 0 || b === 2) tone(120, 0.18, { type: 'sine', gain: 0.22, slideTo: 45, at, bus });
  noise(0.04, { type: 'highpass', freq: 6000, gain: 0.03, at: at + BEAT / 2, bus });
  if (playing === 'boss' && (b === 1 || b === 3)) noise(0.1, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.06, at, bus });
}
