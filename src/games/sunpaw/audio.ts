// Sound for the game, made in code with the Web Audio API: no audio files.
//
// Mix: every voice plays into a bus, and the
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

import type { ChapterId } from './data';
import { THEMES, type Theme, type Voice } from './music';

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
  | 'boss'
  | 'count'
  | 'mult'
  | 'guard'
  | 'weak'
  | 'frail'
  | 'dim'
  | 'bleed'
  | 'steal'
  | 'spikes'
  | 'growl'
  | 'pierce'
  | 'leech'
  | 'victory'
  | 'won'
  | 'lost';

/**
 * Play a sound. `level` is how strong the moment is, 0..1: for `hand` it is how
 * good the poker hand is, and sets how many notes the chime has; for `count` it is
 * how far up the scale the note is, in steps.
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
    case 'boss':
      // A low drum roll into a dark chord.
      duck(1.8, 0.15);
      for (let i = 0; i < 6; i++) tone(70, 0.22, { type: 'sine', gain: 0.18 + i * 0.05, slideTo: 42, at: at + i * 0.1 });
      noise(0.7, { type: 'lowpass', freq: 200, freqTo: 1400, gain: 0.12, attack: 0.5, at });
      [45, 52, 57, 60].forEach((m) => tone(hz(m), 1.3, { type: 'sawtooth', gain: 0.06, attack: 0.02, lp: 900, at: at + 0.66 }));
      tone(55, 0.9, { type: 'sine', gain: 0.45, slideTo: 36, at: at + 0.66 });
      break;
    case 'count':
      tone(penta(level), 0.22, { type: 'triangle', gain: 0.15, at });
      tone(penta(level) * 2, 0.12, { type: 'sine', gain: 0.04, at });
      noise(0.03, { type: 'bandpass', freq: 1800, gain: 0.06, at });
      break;
    case 'mult':
      [0, 2, 4].forEach((s) => tone(penta(s + 5), 0.3, { type: 'triangle', gain: 0.07, at }));
      tone(130, 0.14, { type: 'sine', gain: 0.22, slideTo: 80, at });
      break;
    case 'guard':
      tone(210 * jitter(0.03), 0.2, { type: 'triangle', gain: 0.16, slideTo: 260, at });
      noise(0.1, { type: 'bandpass', freq: 700, q: 2, gain: 0.1, at });
      break;
    case 'weak':
      tone(420, 0.4, { type: 'triangle', gain: 0.13, slideTo: 170, at });
      break;
    case 'frail':
      [0, 0.06, 0.1].forEach((d, i) => tone((1500 - i * 260) * jitter(0.05), 0.09, { type: 'triangle', gain: 0.08, at: at + d }));
      noise(0.16, { type: 'highpass', freq: 3500, gain: 0.06, at });
      break;
    case 'dim':
      tone(330, 0.55, { type: 'sine', gain: 0.12, slideTo: 110, lp: 700, at });
      noise(0.45, { type: 'lowpass', freq: 900, freqTo: 150, gain: 0.12, attack: 0.05, at });
      break;
    case 'bleed':
      [0, 0.09].forEach((d) => tone(620 * jitter(0.08), 0.1, { type: 'sine', gain: 0.14, slideTo: 240, at: at + d }));
      break;
    case 'steal':
      [1319, 1175, 988, 784].forEach((f, i) => tone(f, 0.08, { type: 'square', gain: 0.07, lp: 4000, at: at + i * 0.05 }));
      break;
    case 'spikes':
      [0, 1, 2].forEach((i) => tone(900 + i * 350, 0.07, { type: 'sawtooth', gain: 0.1, lp: 5000, at: at + i * 0.045 }));
      break;
    case 'growl':
      tone(95 * jitter(0.05), 0.4, { type: 'sawtooth', gain: 0.16, slideTo: 140, lp: 500, at });
      break;
    case 'pierce':
      noise(0.09, { type: 'bandpass', freq: 5200, freqTo: 2200, q: 3, gain: 0.2, at });
      tone(1700, 0.12, { type: 'sawtooth', gain: 0.05, slideTo: 500, lp: 4500, at });
      tone(120, 0.2, { type: 'sine', gain: 0.3, slideTo: 50, at });
      break;
    case 'leech':
      tone(260, 0.3, { type: 'sine', gain: 0.14, slideTo: 520, at });
      tone(390, 0.3, { type: 'sine', gain: 0.08, slideTo: 780, at: at + 0.05 });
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

/* ---------- music: one theme per chapter (music.ts) ---------- */

export type Mood = 'off' | 'calm' | 'battle' | 'boss';

let mood: Mood = 'off';
let theme: Theme = THEMES.sewer;
/** What is actually playing: changes only on a bar line. */
let playing: { mood: Mood; theme: Theme } = { mood, theme };
let timer: number | null = null;
let nextBeat = 0;
let beat = 0;

/** Set what kind of music plays, and which chapter's. Changes land on the next bar. */
export function setMood(m: Mood, chapter: ChapterId) {
  mood = m;
  theme = THEMES[chapter];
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
    if (beat % playing.theme.beats === 0 && (playing.mood !== mood || playing.theme !== theme)) {
      playing = { mood, theme };
      beat = 0; // a new piece starts from its first bar
    }
    if (playing.mood !== 'off' && !settings.muted && settings.music > 0) playBeat(beat, nextBeat - c.currentTime);
    beat++;
    nextBeat += beatLength(playing);
  }
}

/** Fights move a little faster than walking about, and bosses faster still. */
const beatLength = (p: { mood: Mood; theme: Theme }) => 60 / (p.theme.bpm * (p.mood === 'boss' ? 1.16 : p.mood === 'battle' ? 1.08 : 1));

/** Pitch of a scale step: 0 is the root, 7 the root an octave up, negative steps go below it. */
const degree = (t: Theme, step: number, octave = 0) => hz(t.root + t.scale[((step % 7) + 7) % 7] + 12 * (Math.floor(step / 7) + octave));

function playVoice(v: Voice, f: number, dur: number, gain: number, at: number) {
  const bus = musicBus;
  switch (v) {
    case 'musicbox':
      tone(f, 0.7, { type: 'sine', gain: gain * 0.9, at, bus });
      tone(f * 2, 0.3, { type: 'sine', gain: gain * 0.25, at, bus });
      break;
    case 'drip':
      // A plucked note with two echoes, as if down a long pipe.
      [1, 0.4, 0.16].forEach((k, i) => tone(f, 0.3, { type: 'triangle', gain: gain * k, lp: 2400 - i * 700, at: at + i * 0.21, bus }));
      break;
    case 'accordion':
      tone(f, dur * 0.95, { type: 'sawtooth', gain: gain * 0.4, attack: 0.04, lp: 1700, at, bus });
      tone(f * 1.006, dur * 0.95, { type: 'sawtooth', gain: gain * 0.35, attack: 0.05, lp: 1500, at, bus });
      break;
    case 'marimba':
      tone(f, 0.38, { type: 'sine', gain: gain * 1.2, attack: 0.002, at, bus });
      tone(f * 4, 0.09, { type: 'sine', gain: gain * 0.3, attack: 0.002, at, bus });
      break;
    case 'flute':
      tone(f, dur, { type: 'sine', gain: gain * 0.95, attack: 0.07, at, bus });
      tone(f * 2, dur * 0.8, { type: 'triangle', gain: gain * 0.12, attack: 0.09, at, bus });
      noise(Math.min(0.25, dur), { type: 'bandpass', freq: f * 2, q: 6, gain: gain * 0.25, attack: 0.04, at, bus });
      break;
  }
}

function playBeat(n: number, at: number) {
  const bus = musicBus;
  const { mood: m, theme: t } = playing;
  const len = beatLength(playing);
  const boss = m === 'boss';
  const fight = boss || m === 'battle';
  const bar = Math.floor(n / t.beats);
  const b = n % t.beats;
  const chords = boss ? t.bossChords : t.chords;
  const root = chords[bar % chords.length];

  // Soft pad, held for the bar.
  if (b === 0) {
    for (const step of [root, root + 2, root + 4]) {
      const f = degree(t, step);
      tone(f, len * t.beats, { type: 'triangle', gain: 0.03, attack: 0.35, lp: boss ? 800 : 1200, at, bus });
      tone(f * 1.004, len * t.beats, { type: 'sine', gain: 0.02, attack: 0.45, at, bus });
    }
  }

  // The tune, in eighth notes. A note lasts until the next one.
  const tune = boss ? t.bossTune : t.tune;
  const line = tune[bar % tune.length];
  for (let half = 0; half < 2; half++) {
    const slot = b * 2 + half;
    const step = line[slot];
    if (step == null) continue;
    let hold = 1;
    while (slot + hold < line.length && line[slot + hold] == null) hold++;
    playVoice(t.lead, degree(t, step, t.octave), (hold * len) / 2, boss ? 0.055 : 0.05, at + (half * len) / 2);
  }

  if (!fight) {
    // Walking about: one soft low note a bar, and now and then a sound of the place.
    if (b === 0) tone(degree(t, root, -1), len * 1.6, { type: 'sine', gain: 0.05, attack: 0.03, at, bus });
    if (b === t.beats - 1 && bar % 4 === 3) ambience(t.place, at);
    return;
  }

  // Fights add a bass line and percussion.
  tone(degree(t, root + (b % 2 && !boss ? 4 : 0), -2), len * 0.9, { type: 'triangle', gain: 0.12, lp: 600, at, bus });
  if (boss) tone(degree(t, root, -2), len * 0.4, { type: 'triangle', gain: 0.08, lp: 500, at: at + len / 2, bus });
  const waltz = t.beats === 3;
  if (b === 0 || (!waltz && b === 2)) tone(120, 0.18, { type: 'sine', gain: 0.22, slideTo: 45, at, bus });
  switch (t.kit) {
    case 'shaker':
      noise(0.04, { type: 'highpass', freq: 6000, gain: 0.03, at: at + len / 2, bus });
      break;
    case 'pipes':
      if (b % 2) tone(1250, 0.12, { type: 'triangle', gain: 0.03, at, bus });
      noise(0.04, { type: 'highpass', freq: 6000, gain: 0.025, at: at + len / 2, bus });
      break;
    case 'waves':
      if (b === 0) noise(len * 2.4, { type: 'lowpass', freq: 400, freqTo: 1500, gain: 0.045, attack: len, at, bus });
      if (b > 0) noise(0.05, { type: 'highpass', freq: 5000, gain: 0.03, at, bus });
      break;
    case 'bongos':
      tone(b % 2 ? 330 : 240, 0.1, { type: 'sine', gain: 0.1, slideTo: b % 2 ? 250 : 180, at: at + len / 2, bus });
      if (b === 3) tone(390, 0.08, { type: 'sine', gain: 0.08, slideTo: 300, at: at + len * 0.75, bus });
      break;
    case 'wood':
      if (b !== 0) tone(b === 2 ? 620 : 780, 0.05, { type: 'triangle', gain: 0.06, at, bus });
      if (b === 1) tone(780, 0.05, { type: 'triangle', gain: 0.04, at: at + len / 2, bus });
      break;
  }
  if (boss && b === (waltz ? 2 : 1)) noise(0.1, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.06, at, bus });
  if (boss && !waltz && b === 3) noise(0.1, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.06, at, bus });
}

/** A small sound of the place, between phrases. */
function ambience(place: Theme['place'], at: number) {
  const bus = musicBus;
  switch (place) {
    case 'crickets':
      for (let i = 0; i < 5; i++) tone(4300, 0.04, { type: 'sine', gain: 0.012, at: at + i * 0.07, bus });
      break;
    case 'drops':
      [0, 0.23, 0.46].forEach((d, i) => tone(900, 0.12, { type: 'sine', gain: 0.05 / (i * 2 + 1), slideTo: 1500, at: at + d, bus }));
      break;
    case 'surf':
      noise(2.6, { type: 'lowpass', freq: 300, freqTo: 1200, gain: 0.05, attack: 1.2, at, bus });
      break;
    case 'birds':
      [0, 0.12, 0.3].forEach((d) => tone(2100 * jitter(0.05), 0.09, { type: 'sine', gain: 0.018, slideTo: 2900, at: at + d, bus }));
      break;
    case 'frogs':
      [0, 0.16].forEach((d) => tone(190, 0.12, { type: 'square', gain: 0.03, slideTo: 260, lp: 700, at: at + d, bus }));
      break;
  }
}
