// The music as data: one theme per chapter, played by audio.ts.
//
// Notes are steps of the theme's scale: 0 is the root, 7 the root an octave up,
// negative steps go below it. A chord is the step it is built on. A tune is a list
// of bars in eighth notes; null holds the note before it. The calm and battle music
// share a tune (battle adds bass and drums), and the boss has one of his own.

import type { ChapterId } from './data';

export type Voice = 'musicbox' | 'drip' | 'accordion' | 'marimba' | 'flute';

export interface Theme {
  bpm: number;
  /** Beats in a bar: 4, or 3 for a waltz. */
  beats: 3 | 4;
  /** The root as a midi note (60 is middle C). */
  root: number;
  /** Semitones above the root of the scale's seven steps. */
  scale: number[];
  chords: number[];
  tune: (number | null)[][];
  bossChords: number[];
  bossTune: (number | null)[][];
  lead: Voice;
  /** Octaves the tune is moved up. */
  octave: number;
  kit: 'shaker' | 'pipes' | 'waves' | 'bongos' | 'wood';
  place: 'crickets' | 'drops' | 'surf' | 'birds' | 'frogs';
}

const _ = null;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

export const THEMES: Record<ChapterId, Theme> = {
  // A music box at night: a bear setting out.
  city: {
    bpm: 94,
    beats: 4,
    root: 60,
    scale: MAJOR,
    chords: [0, 5, 3, 4],
    tune: [
      [4, _, 2, 4, 7, _, 4, _],
      [5, _, 4, 2, 0, _, _, _],
      [3, _, 5, _, 7, 5, 3, _],
      [4, _, 1, 2, 4, _, _, _],
      [4, _, 2, 4, 7, _, 9, _],
      [7, _, 5, 4, 2, _, _, _],
      [3, 5, 7, _, 5, _, 3, _],
      [4, _, 6, _, 4, _, _, _],
    ],
    bossChords: [5, 5, 3, 4],
    bossTune: [
      [5, 5, _, 7, 5, _, 4, _],
      [5, 5, _, 7, 9, _, 7, _],
      [5, _, 3, 5, 7, _, 5, _],
      [4, 4, _, 6, 8, _, 6, _],
    ],
    lead: 'musicbox',
    octave: 1,
    kit: 'shaker',
    place: 'crickets',
  },
  // Dripping pipes and a sneaky tune.
  sewer: {
    bpm: 86,
    beats: 4,
    root: 57,
    scale: DORIAN,
    chords: [0, 0, 3, 6],
    tune: [
      [0, _, 4, _, 3, 2, _, _],
      [0, _, 2, _, -1, _, _, _],
      [3, _, 5, _, 7, 5, _, _],
      [6, _, 4, 3, 1, _, _, _],
      [0, _, 4, _, 7, 6, _, 4],
      [2, _, 0, _, 4, _, _, _],
      [3, 5, _, 7, 5, _, 3, _],
      [1, _, 3, _, -1, _, _, _],
    ],
    bossChords: [0, 6, 5, 4],
    bossTune: [
      [0, _, 0, 2, 4, _, 2, _],
      [6, _, 4, 3, 1, _, 3, _],
      [5, _, 5, 7, 9, _, 7, _],
      [8, _, 6, _, 4, 3, 1, _],
    ],
    lead: 'drip',
    octave: 1,
    kit: 'pipes',
    place: 'drops',
  },
  // A slow waltz on a floating plank.
  sea: {
    bpm: 112,
    beats: 3,
    root: 62,
    scale: MIXOLYDIAN,
    chords: [0, 6, 3, 0],
    tune: [
      [4, _, _, _, 2, _],
      [3, _, 1, _, -1, _],
      [0, _, 3, _, 5, _],
      [4, _, _, _, _, _],
      [7, _, _, _, 4, _],
      [6, _, 5, _, 3, _],
      [5, _, 3, _, 1, _],
      [0, _, _, _, _, _],
    ],
    bossChords: [1, 1, 6, 5],
    bossTune: [
      [1, _, 3, _, 5, _],
      [8, _, _, 7, 5, _],
      [6, _, 3, _, 1, _],
      [5, _, 7, _, 9, _],
      [8, _, 5, _, 3, _],
      [1, _, _, 2, 3, _],
      [6, _, 8, _, 6, _],
      [5, _, 4, _, 2, _],
    ],
    lead: 'accordion',
    octave: 0,
    kit: 'waves',
    place: 'surf',
  },
  // Marimba and hand drums between the lanterns.
  island: {
    bpm: 106,
    beats: 4,
    root: 65,
    scale: MAJOR,
    chords: [0, 3, 1, 4],
    tune: [
      [0, 2, _, 4, _, 2, 4, _],
      [5, _, 3, _, 5, 7, _, _],
      [5, 3, _, 1, _, 3, 5, _],
      [4, _, 1, _, 4, _, _, _],
      [7, _, 4, 2, _, 4, 7, _],
      [9, _, 7, 5, _, 3, _, _],
      [1, 3, _, 5, _, 7, 5, _],
      [4, 6, _, 4, _, _, _, _],
    ],
    bossChords: [5, 3, 1, 2],
    bossTune: [
      [5, _, 5, 7, _, 5, 9, _],
      [7, _, 5, 3, _, 5, 7, _],
      [8, _, 5, 3, _, 1, 3, _],
      [4, 6, _, 4, 2, _, 4, _],
    ],
    lead: 'marimba',
    octave: 0,
    kit: 'bongos',
    place: 'birds',
  },
  // A flute in the mist, nearly home.
  mangrove: {
    bpm: 80,
    beats: 4,
    root: 55,
    scale: MINOR,
    chords: [0, 5, 2, 6],
    tune: [
      [4, _, _, 2, 4, _, 7, _],
      [5, _, _, _, 4, _, 2, _],
      [4, _, _, 6, 4, _, 2, _],
      [1, _, _, _, _, _, _, _],
      [7, _, _, 6, 4, _, 2, _],
      [5, _, 7, _, 9, _, 7, _],
      [6, _, _, 4, 2, _, 4, _],
      [3, _, 1, _, -1, _, _, _],
    ],
    bossChords: [0, 0, 5, 6],
    bossTune: [
      [0, _, _, 0, 4, _, 3, _],
      [2, _, 0, _, -1, _, 0, _],
      [5, _, _, 5, 7, _, 5, _],
      [6, _, 4, _, 3, _, 1, _],
    ],
    lead: 'flute',
    octave: 1,
    kit: 'wood',
    place: 'frogs',
  },
};
