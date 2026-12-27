// The pack's music, played live by WebAudio: every game has its own written theme (melody, chords, bass and drums) for a handful
// of synthesized instruments. Nothing is downloaded. The arrangement follows the game: full on title and score screens, just the
// rhythm while people think, almost nothing while they talk, and quicker when the clock runs low. audio.ts decides when it plays.
import type { GameId } from '../shared/types';

export type Energy = /** People are talking. */ 'hush' | /** People are thinking. */ 'low' | 'mid' | /** Titles, scores, results. */ 'full';

// ---------- instruments ----------
type Out = AudioNode;
type Play = (c: BaseAudioContext, out: Out, f: number, t: number, dur: number, v: number) => void;

/** One oscillator with a shaped volume. `a`: seconds to full volume. `hold`: stays up until the note ends, instead of dying away. */
function osc(c: BaseAudioContext, out: Out, type: OscillatorType, f: number, t: number, dur: number, v: number, a = 0.006, hold = false, detune = 0) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  if (hold) { g.gain.setValueAtTime(v, Math.max(t + a, t + dur - 0.05)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.08); }
  else g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.05, dur));
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.12);
  return o;
}
function filtered(c: BaseAudioContext, out: Out, type: BiquadFilterType, f: number, q = 0.7) {
  const x = c.createBiquadFilter();
  x.type = type;
  x.frequency.value = f;
  x.Q.value = q;
  x.connect(out);
  return x;
}
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function hiss(c: BaseAudioContext, out: Out, t: number, dur: number, v: number, type: BiquadFilterType, f: number, q = 0.7) {
  let b = noises.get(c);
  if (!b) {
    noises.set(c, (b = c.createBuffer(1, c.sampleRate, c.sampleRate)));
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource(), g = c.createGain();
  s.buffer = b;
  s.loop = true;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(filtered(c, g, type, f, q));
  g.connect(out);
  s.start(t, (t * 7.3) % 0.9);
  s.stop(t + dur + 0.02);
}

export const VOICES = {
  marimba: (c, o, f, t, _d, v) => { osc(c, o, 'sine', f, t, 0.42, v); osc(c, o, 'sine', f * 4, t, 0.09, v * 0.35, 0.002); },
  pluck: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', Math.min(6000, f * 5)); osc(c, x, 'triangle', f, t, Math.min(0.7, d + 0.25), v); osc(c, x, 'sawtooth', f, t, 0.12, v * 0.25); },
  pizz: (c, o, f, t, _d, v) => { osc(c, o, 'triangle', f, t, 0.2, v, 0.003); osc(c, o, 'sine', f * 2, t, 0.08, v * 0.4, 0.002); hiss(c, o, t, 0.02, v * 0.25, 'bandpass', f * 3); },
  bell: (c, o, f, t, d, v) => { osc(c, o, 'sine', f, t, Math.max(0.9, d), v); osc(c, o, 'sine', f * 2.76, t, 0.4, v * 0.28, 0.002); osc(c, o, 'sine', f * 5.4, t, 0.14, v * 0.12, 0.002); },
  keys: (c, o, f, t, d, v) => { osc(c, o, 'sine', f, t, Math.max(0.7, d + 0.3), v); osc(c, o, 'sine', f * 2, t, 0.35, v * 0.22); osc(c, o, 'triangle', f * 7, t, 0.05, v * 0.08, 0.002); },
  organ: (c, o, f, t, d, v) => { for (const [k, a] of [[1, 0.6], [2, 0.32], [3, 0.16], [4, 0.1]]) osc(c, o, 'sine', f * k, t, d * 0.92, v * a, 0.012, true); },
  harpsi: (c, o, f, t, _d, v) => { const x = filtered(c, o, 'highpass', 350); osc(c, x, 'sawtooth', f, t, 0.5, v * 0.55, 0.002); osc(c, x, 'square', f * 2, t, 0.28, v * 0.25, 0.002); },
  flute: (c, o, f, t, d, v) => {
    const n = osc(c, o, 'sine', f, t, d * 0.95, v, 0.05, true), l = c.createOscillator(), g = c.createGain();
    osc(c, o, 'triangle', f, t, d * 0.95, v * 0.18, 0.05, true);
    l.frequency.value = 5.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, d));
    l.connect(g).connect(n.frequency); l.start(t); l.stop(t + d + 0.1);
  },
  fiddle: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', 2600, 1.2); osc(c, x, 'sawtooth', f, t, d * 0.96, v * 0.5, 0.04, true, -5); osc(c, x, 'sawtooth', f, t, d * 0.96, v * 0.35, 0.05, true, 6); },
  brass: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', f * 2, 1.4); x.frequency.setValueAtTime(f * 1.4, t); x.frequency.linearRampToValueAtTime(f * 5, t + 0.07); x.frequency.linearRampToValueAtTime(f * 2.6, t + d); for (const k of [-7, 7]) osc(c, x, 'sawtooth', f, t, d * 0.9, v * 0.42, 0.025, true, k); },
  muted: (c, o, f, t, d, v) => { const x = filtered(c, o, 'bandpass', 1500, 1.1); osc(c, x, 'sawtooth', f, t, d * 0.9, v * 1.3, 0.03, true); },
  square: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', 2400); osc(c, x, 'square', f, t, Math.max(0.08, d * 0.7), v * 0.45, 0.004, true); },
  pad: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', 900); for (const k of [-9, 8]) osc(c, x, 'sawtooth', f, t, d, v * 0.4, Math.min(0.5, d * 0.35), true, k); },
  bass: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', 520); osc(c, x, 'triangle', f, t, d * 0.9, v, 0.008, true); osc(c, x, 'square', f, t, 0.16, v * 0.25); },
  upright: (c, o, f, t, d, v) => { osc(c, o, 'sine', f, t, Math.max(0.45, d), v, 0.01); osc(c, filtered(c, o, 'lowpass', 700), 'triangle', f, t, 0.25, v * 0.6); },
  synthbass: (c, o, f, t, d, v) => { const x = filtered(c, o, 'lowpass', 300, 5); x.frequency.setValueAtTime(900, t); x.frequency.exponentialRampToValueAtTime(180, t + 0.2); osc(c, x, 'sawtooth', f, t, d * 0.8, v * 0.8, 0.005, true); },
} satisfies Record<string, Play>;
export type Voice = keyof typeof VOICES;

type Drum = 'kick' | 'snare' | 'brush' | 'hat' | 'clap' | 'wood' | 'clank' | 'shaker' | 'timp';
const DRUMS: Record<Drum, (c: BaseAudioContext, o: Out, t: number, v: number) => void> = {
  kick: (c, o, t, v) => { const n = osc(c, o, 'sine', 120, t, 0.24, v, 0.002); n.frequency.setValueAtTime(130, t); n.frequency.exponentialRampToValueAtTime(46, t + 0.11); },
  snare: (c, o, t, v) => { hiss(c, o, t, 0.15, v * 0.55, 'bandpass', 1900, 0.6); osc(c, o, 'triangle', 190, t, 0.09, v * 0.5, 0.002); },
  brush: (c, o, t, v) => hiss(c, o, t, 0.16, v * 0.3, 'bandpass', 3200, 0.5),
  hat: (c, o, t, v) => hiss(c, o, t, 0.045, v * 0.22, 'highpass', 7600),
  shaker: (c, o, t, v) => hiss(c, o, t, 0.07, v * 0.16, 'bandpass', 5600, 1),
  clap: (c, o, t, v) => { for (const k of [0, 0.012, 0.026]) hiss(c, o, t + k, k ? 0.11 : 0.02, v * 0.42, 'bandpass', 1300, 0.9); },
  wood: (c, o, t, v) => void osc(c, o, 'sine', 880, t, 0.06, v * 0.5, 0.001),
  clank: (c, o, t, v) => { for (const f of [523, 811, 1187]) osc(c, o, 'square', f, t, 0.09, v * 0.07, 0.001); hiss(c, o, t, 0.05, v * 0.14, 'highpass', 4000); },
  timp: (c, o, t, v) => { const n = osc(c, o, 'sine', 98, t, 0.7, v, 0.004); n.frequency.setValueAtTime(104, t); n.frequency.exponentialRampToValueAtTime(92, t + 0.2); },
};

// ---------- the themes ----------
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11] } as const;
interface Part { voice: Voice; vol: number; oct?: number }
export interface Theme {
  bpm: number;
  /** MIDI note the tune is home on. */
  root: number;
  scale: keyof typeof SCALES;
  /** Eighth notes in a bar: 8 is four-four, 6 a waltz. */
  beats: 8 | 6;
  /** 0 is straight; about 0.6 is a full shuffle. */
  swing?: number;
  /** One chord a bar, as steps of the scale. */
  chords: number[];
  seventh?: boolean;
  /** The tune, a bar a string: steps of the scale, "-" holds, "." rests, one mark to an eighth. */
  tune: string[];
  lead: Part;
  /** When the chords are struck, a mark to an eighth. */
  comp: string;
  chord: Part;
  /** Steps above the chord's own root, a mark to an eighth. */
  walk: string[];
  low: Part;
  /** Two marks to an eighth: "x" loud, "o" soft. */
  drums: Partial<Record<Drum, string>>;
}

export const THEMES: Record<GameId | 'lobby', Theme> = {
  // Friendly funk for a room filling up.
  lobby: { bpm: 106, root: 65, scale: 'mixo', beats: 8, swing: 0.18, chords: [0, 0, 3, 3, 0, 0, 4, 3, 5, 3, 0, 4, 5, 3, 4, 4],
    tune: ['0 . 2 4 . 4 5 4', '2 - . 0 . 1 2 .', '3 . 5 7 . 7 8 7', '5 - . 3 . 4 5 .', '4 . 4 2 . 2 4 5', '7 - 5 4 2 - . .', '4 5 4 2 1 . 1 2', '1 - 0 - . . . .',
      '9 - 7 - 5 - 4 5', '7 - 5 - 3 - . .', '4 - 2 - 0 - 2 4', '1 - - - . . 4 5', '9 - 7 - 9 - 11 9', '10 - 7 - 5 - . .', '8 . 8 . 6 . 6 .', '4 - - - - - . .'],
    lead: { voice: 'marimba', vol: 0.5 }, comp: '. x . x . . x .', chord: { voice: 'keys', vol: 0.17 }, walk: ['0 . 0 7 . 4 6 .', '0 . . 7 0 . 4 .'], low: { voice: 'bass', vol: 0.42, oct: -2 },
    drums: { kick: 'x.....x...x.....', clap: '....x.......x...', hat: 'o.o.o.o.o.o.o.oo' } },
  // Prime-time quiz: strutting brass over an organ.
  whoknew: { bpm: 118, root: 60, scale: 'major', beats: 8, swing: 0.45, chords: [0, 5, 1, 4, 0, 5, 1, 4, 3, 3, 0, 5, 1, 1, 4, 4], seventh: true,
    tune: ['4 . 4 4 7 - 5 4', '5 - 4 - 2 - . .', '3 . 3 3 5 - 3 1', '4 - - - . . 4 5', '7 . 7 7 9 - 7 5', '4 - 2 - 0 - . .', '1 2 3 4 5 . 6 .', '8 - - - . . . .',
      '9 - 7 5 . 5 7 9', '10 - 9 - 7 - 5 .', '4 - 7 4 . 4 5 7', '9 - 7 - 5 - 4 .', '3 . 5 . 8 . 7 5', '6 - 5 - 3 - 1 .', '4 4 . 4 . 5 6 .', '8 - - . 4 . 7 .'],
    lead: { voice: 'brass', vol: 0.34 }, comp: 'x . . x . . x .', chord: { voice: 'organ', vol: 0.12 }, walk: ['0 . 2 . 4 . 5 .', '7 . 5 . 4 . 2 .'], low: { voice: 'upright', vol: 0.44, oct: -2 },
    drums: { kick: 'x.......x.......', snare: '....x.......x..o', hat: 'x..ox..ox..ox..o' } },
  // Tiptoeing pizzicato, as if trying not to waste any ink.
  barelydrawn: { bpm: 100, root: 67, scale: 'major', beats: 8, chords: [0, 0, 4, 4, 5, 3, 1, 4, 3, 4, 2, 5, 3, 1, 4, 0],
    tune: ['0 . 4 . 2 . 4 .', '7 . 4 . 2 - . .', '1 . 4 . 3 . 1 .', '-1 . 1 . 4 - . .', '5 . 7 . 9 . 7 .', '5 . 3 . 5 - . .', '3 2 1 2 3 . 5 .', '4 - . 1 4 - . .',
      '5 . . 5 7 . 5 .', '6 . . 6 8 . 6 .', '4 . 6 . 9 . 6 .', '7 - 5 - 4 - . .', '3 . 5 . 7 . 5 .', '3 . 1 . 3 . 5 .', '4 . 6 . 4 . 1 .', '0 - . 4 0 - . .'],
    lead: { voice: 'pizz', vol: 0.5 }, comp: '. . x . . . x .', chord: { voice: 'pizz', vol: 0.18 }, walk: ['0 . . . 4 . . .', '0 . . . 4 . 2 .'], low: { voice: 'upright', vol: 0.36, oct: -2 },
    drums: { wood: 'x.....o.x...o...', shaker: '..o...o...o...o.' } },
  // A rainy street at 2 a.m.: walking bass, brushes and a muted horn.
  chain: { bpm: 84, root: 57, scale: 'dorian', beats: 8, swing: 0.6, chords: [0, 0, 3, 3, 0, 0, 4, 0, 5, 5, 0, 0, 1, 4, 0, 4], seventh: true,
    tune: ['. . 4 - 6 - 4 2', '0 - - - . . . .', '. . 5 - 7 - 5 3', '4 - - - . . 2 3', '4 - 2 0 . 0 2 4', '6 - 4 - 2 - . .', '8 - 6 - 4 5 4 2', '0 - - - - - . .',
      '9 - - 7 5 - 7 -', '9 - 7 - 5 - . .', '7 - 4 - 2 - 4 -', '0 - - - . . . .', '. 1 3 5 7 - 5 3', '4 - - 3 1 - . .', '0 . 0 2 . 3 2 0', '-1 - - - . . . .'],
    lead: { voice: 'muted', vol: 0.3 }, comp: '. . . x . . x .', chord: { voice: 'keys', vol: 0.15 }, walk: ['0 . 2 . 4 . 5 .', '7 . 6 . 4 . 2 .'], low: { voice: 'upright', vol: 0.5, oct: -1 },
    drums: { brush: 'o...x..oo...x..o', hat: '....o.......o...' } },
  // A sly harpsichord waltz at a party where somebody is lying.
  sketchyalibi: { bpm: 132, root: 62, scale: 'harmonic', beats: 6, chords: [0, 0, 4, 0, 3, 0, 4, 4, 5, 2, 3, 0, 3, 0, 4, 0],
    tune: ['4 - 5 4 3 2', '4 - - - 2 -', '3 - 4 3 1 -1', '0 - - - . .', '5 - 7 5 3 -', '4 - 2 - 0 -', '1 2 3 4 5 6', '4 - - - . .',
      '7 - 9 - 7 5', '6 - 4 - 2 -', '5 - 7 - 5 3', '4 - - - 2 -', '3 - 5 - 7 -', '4 - 2 - 0 -', '6 - 4 - 1 -', '0 - - - . .'],
    lead: { voice: 'harpsi', vol: 0.3 }, comp: '. . x . x .', chord: { voice: 'pizz', vol: 0.24 }, walk: ['0 - . . . .', '4 - . . . .'], low: { voice: 'upright', vol: 0.46, oct: -2 },
    drums: { wood: '........o...', brush: '....o...o...' } },
  // An interrogation: a pulse that never lets go.
  silentwitness: { bpm: 96, root: 55, scale: 'minor', beats: 8, chords: [0, 0, 5, 5, 3, 3, 4, 4, 0, 0, 5, 5, 1, 1, 4, 4],
    tune: ['4 - - - . . 4 5', '4 - 2 - . . . .', '5 - - - . . 7 5', '4 - - - - - . .', '3 - - - . . 3 4', '5 - 3 - . . . .', '4 - - - 6 - - -', '4 - - - - - . .',
      '7 - - - 4 - - -', '2 - - - . . 0 2', '5 - - - 2 - - -', '0 - - - . . . .', '3 - - - 5 - 7 -', '8 - - - . . 7 5', '6 - - - 4 - - -', '4 - - - - - . .'],
    lead: { voice: 'bell', vol: 0.24 }, comp: 'x . . . . . . .', chord: { voice: 'pad', vol: 0.13 }, walk: ['0 0 0 0 0 0 0 0', '0 0 0 0 0 0 7 0'], low: { voice: 'synthbass', vol: 0.32, oct: -2 },
    drums: { kick: 'x.......o.......', hat: '..o...o...o...oo' } },
  // Once upon a time, on a music box.
  plothand: { bpm: 126, root: 65, scale: 'major', beats: 6, chords: [0, 4, 5, 2, 3, 0, 1, 4, 3, 4, 2, 5, 3, 4, 0, 0],
    tune: ['4 - 7 - 4 -', '5 4 3 - 1 -', '2 - 5 - 2 -', '4 - - - . .', '3 - 5 7 5 3', '4 - 2 - 0 -', '1 - 3 - 5 -', '4 - - - . .',
      '5 - 7 - 9 -', '8 - 6 - 4 -', '6 - 8 - 6 4', '5 - - - . .', '3 4 5 - 7 -', '6 - 4 - 1 -', '0 - 2 - 4 -', '7 - - - . .'],
    lead: { voice: 'bell', vol: 0.32, oct: 1 }, comp: '. . x . x .', chord: { voice: 'pluck', vol: 0.16 }, walk: ['0 - . . . .', '4 - . . . .'], low: { voice: 'upright', vol: 0.36, oct: -2 },
    drums: { shaker: '....o...o...' } },
  // A stroll past the building sites: bossa nova.
  zoning: { bpm: 122, root: 60, scale: 'major', beats: 8, chords: [0, 0, 1, 1, 4, 4, 0, 0, 3, 3, 2, 5, 1, 4, 0, 4], seventh: true,
    tune: ['4 - . 4 5 - 4 2', '4 - - - . . . .', '3 - . 3 5 - 3 1', '3 - - - . . . .', '6 - . 5 4 - 3 1', '4 - 1 - . . 2 3', '4 - 2 - 0 - . .', '. . . . . . 4 5',
      '7 - . 5 7 - 9 7', '5 - - - . . 4 5', '6 - . 4 6 - 8 6', '5 - - - . . . .', '3 5 . 7 . 5 3 .', '4 6 . 8 . 6 4 .', '7 - - 4 - - 2 -', '1 - - - . . . .'],
    lead: { voice: 'flute', vol: 0.3 }, comp: 'x . . x . . x .', chord: { voice: 'pluck', vol: 0.17 }, walk: ['0 - . 4 4 - . 0', '0 - . 4 4 - . 4'], low: { voice: 'upright', vol: 0.44, oct: -2 },
    drums: { kick: 'x.....x.x.....x.', wood: 'x..x..x...x..x..', shaker: 'o.o.o.o.o.o.o.o.' } },
  // Robots marching, one leg shorter than the other.
  botched: { bpm: 112, root: 57, scale: 'minor', beats: 8, chords: [0, 0, 0, 6, 5, 5, 6, 0, 3, 3, 0, 0, 5, 6, 4, 4],
    tune: ['0 0 . 0 2 . 3 .', '4 . 4 . 2 - . .', '0 0 . 0 2 . 4 .', '6 . 5 4 3 - . .', '5 5 . 5 7 . 5 .', '4 . 3 2 0 - . .', '6 . 6 . 5 . 3 .', '4 - - - 0 . 0 .',
      '7 . 5 3 . 3 5 7', '8 . 7 5 3 - . .', '7 . 4 2 . 2 4 7', '6 . 4 . 2 - . .', '5 . 7 . 9 . 7 .', '6 . 8 . 10 . 8 .', '11 . 10 . 8 . 6 .', '8 - - - 4 . 4 .'],
    lead: { voice: 'square', vol: 0.34 }, comp: '. . x . . . x .', chord: { voice: 'square', vol: 0.12 }, walk: ['0 . 0 . 0 . 0 0', '0 . 0 . 4 . 0 .'], low: { voice: 'synthbass', vol: 0.4, oct: -2 },
    drums: { kick: 'x...x...x...x...', clank: '....x.......x.o.', hat: '..o...o...o...o.' } },
  // Royal and a bit too pleased with itself.
  kingskill: { bpm: 104, root: 58, scale: 'major', beats: 8, chords: [0, 3, 0, 4, 5, 3, 4, 4, 3, 0, 1, 5, 3, 0, 4, 0],
    tune: ['0 - 0 0 4 - - -', '5 - 4 3 2 - . .', '4 - 4 4 7 - - -', '6 - 5 - 4 - . .', '7 - 7 7 9 - 8 7', '5 - 7 5 3 - . .', '4 - 4 5 6 - 4 6', '8 - - - 4 - . .',
      '7 - 5 - 3 5 7 9', '7 - 4 - 2 - . .', '8 - 7 - 5 3 5 8', '7 - 5 - 4 - . .', '3 4 5 7 10 - 9 7', '9 - 7 - 4 - . .', '6 - 6 6 8 - 6 4', '7 - - - 0 . 0 .'],
    lead: { voice: 'brass', vol: 0.34 }, comp: 'x . . . x . x .', chord: { voice: 'pad', vol: 0.15 }, walk: ['0 - . 0 4 - . .', '0 - . 0 7 - 4 .'], low: { voice: 'bass', vol: 0.44, oct: -2 },
    drums: { timp: 'x.......x.....oo', snare: '....x..oo...x.oo', hat: 'o...o...o...o...' } },
  // Late-night talk show: the band keeps it low while the host is on.
  sayless: { bpm: 92, root: 63, scale: 'major', beats: 8, swing: 0.55, chords: [0, 5, 1, 4, 2, 5, 1, 4, 3, 4, 2, 5, 1, 4, 0, 4], seventh: true,
    tune: ['. 4 5 4 2 - 4 -', '7 - 5 - 4 - . .', '. 3 5 7 8 - 7 5', '6 - 4 - 1 - . .', '. 6 8 6 4 - 6 -', '9 - 7 - 5 - . .', '3 . 5 . 7 5 3 1', '4 - - - . . . .',
      '5 - 7 9 . 9 7 5', '6 - 8 - 6 - 4 .', '4 - 6 8 . 8 6 4', '5 - 7 - 9 - 7 .', '8 - 7 5 3 - 1 .', '6 - 4 3 1 - . .', '2 - 4 - 7 - 4 -', '1 - - - . . . .'],
    lead: { voice: 'keys', vol: 0.36 }, comp: '. x . . x . . .', chord: { voice: 'organ', vol: 0.09 }, walk: ['0 . 2 . 4 . 6 .', '7 . 4 . 2 . 4 .'], low: { voice: 'upright', vol: 0.48, oct: -2 },
    drums: { kick: 'x.........x.....', brush: '....x..o....x..o', hat: 'o...o..oo...o..o' } },
  // A walking song for canals, coach roads and wrong turnings.
  seektopia: { bpm: 116, root: 62, scale: 'mixo', beats: 6, chords: [0, 0, 6, 0, 3, 0, 6, 4, 0, 3, 6, 3, 0, 6, 3, 0],
    tune: ['4 2 0 2 4 5', '7 - 5 4 2 -', '6 5 4 5 6 8', '7 - - 4 - -', '5 3 5 7 5 3', '4 2 4 7 4 2', '6 - 5 4 3 1', '4 - - . . .',
      '7 8 9 9 8 7', '10 - 9 7 5 -', '8 6 8 10 8 6', '7 5 3 5 - -', '4 5 7 9 7 5', '8 - 6 4 6 -', '5 4 3 2 1 3', '0 - - . . .'],
    lead: { voice: 'fiddle', vol: 0.26 }, comp: 'x . x x . x', chord: { voice: 'pluck', vol: 0.17 }, walk: ['0 - . 4 - .', '0 - . 7 - .'], low: { voice: 'upright', vol: 0.42, oct: -2 },
    drums: { kick: 'x.....o.....', wood: '....o.....o.', shaker: 'o.o.o.o.o.o.' } },
  // Riding out with banners up, and somebody in the bushes.
  mordred: { bpm: 108, root: 62, scale: 'dorian', beats: 6, chords: [0, 0, 6, 0, 3, 0, 6, 0, 2, 6, 0, 3, 2, 6, 4, 0],
    tune: ['0 - 2 4 - 2', '4 5 4 2 - .', '3 - 1 3 4 1', '2 - 0 4 - .', '5 - 7 5 4 3', '4 - 2 0 - .', '1 2 3 1 - -1', '0 - - - . .',
      '4 - 6 9 - 8', '8 - 6 3 - .', '7 - 4 2 4 5', '5 - 3 5 - .', '6 7 6 4 - 2', '3 - 4 6 - 8', '8 - 6 4 - 1', '0 - - 0 - .'],
    lead: { voice: 'flute', vol: 0.3 }, comp: 'x . x x . x', chord: { voice: 'pluck', vol: 0.18 }, walk: ['0 - . 4 - .', '0 - . 7 - 4'], low: { voice: 'upright', vol: 0.42, oct: -2 },
    drums: { timp: 'x.....o...o.', shaker: '..o...o...o.' } },
  // Conveyor belts in good time.
  factory: { bpm: 120, root: 60, scale: 'dorian', beats: 8, chords: [0, 0, 3, 0, 0, 0, 3, 4, 6, 3, 0, 0, 6, 3, 4, 4],
    tune: ['0 . 2 . 4 . 2 .', '0 2 4 6 4 . 2 .', '3 . 5 . 7 . 5 .', '4 . 2 . 0 - . .', '0 . 2 . 4 . 6 .', '7 6 4 2 4 . . .', '5 . 3 . 5 7 5 3', '4 . 1 . 4 - . .',
      '8 . 6 . 8 . 10 .', '7 . 5 . 3 - . .', '7 . 4 . 2 . 4 .', '0 2 4 2 0 - . .', '6 8 10 8 6 . 6 .', '5 7 9 7 5 . 5 .', '4 . 4 5 . 6 . 7', '8 - . 4 . . . .'],
    lead: { voice: 'marimba', vol: 0.42 }, comp: '. x . x . x . x', chord: { voice: 'pluck', vol: 0.12 }, walk: ['0 . 0 . 7 . 0 .', '0 . 4 . 7 . 4 .'], low: { voice: 'synthbass', vol: 0.36, oct: -2 },
    drums: { kick: 'x...x...x...x...', clank: '......o.......x.', shaker: 'o.o.o.o.o.o.o.o.', wood: '..o..o....o..o..' } },
};

/** Evens the themes out: measured with everything playing, they differ by up to 10 dB. */
const LEVEL: Record<GameId | 'lobby', number> = { lobby: 0.63, whoknew: 0.84, barelydrawn: 1.72, chain: 1.12, sketchyalibi: 1.82, silentwitness: 0.95, plothand: 1.38, zoning: 0.62, botched: 0.88, kingskill: 0.57, sayless: 0.94, seektopia: 1.08, factory: 1.01, mordred: 1 };

const marks = (s: string) => s.trim().split(/\s+/);
/** Every note a bar asks for: [eighth it starts on, step of the scale, eighths it lasts]. */
export function notesOf(bar: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  marks(bar).forEach((m, i) => {
    if (m === '-') { const last = out.at(-1); if (last && last[0] + last[2] === i) last[2]++; }
    else if (m !== '.') out.push([i, Number(m), 1]);
  });
  return out;
}
export const pitch = (t: Theme, step: number, oct = 0) => t.root + 12 * (Math.floor(step / 7) + oct) + SCALES[t.scale][((step % 7) + 7) % 7];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** What plays at each energy. The tune sits out half the time while people think, so it never nags. */
const MIX: Record<Energy, { lead: (bar: number) => number; chord: number; low: number; drums: number }> = {
  hush: { lead: () => 0, chord: 0.55, low: 0.35, drums: 0 },
  low: { lead: (b) => (b % 16 >= 8 ? 0.4 : 0), chord: 0.85, low: 0.8, drums: 0.45 },
  mid: { lead: (b) => (b % 32 < 16 ? 0.75 : 0.4), chord: 1, low: 1, drums: 0.8 },
  full: { lead: () => 1, chord: 1, low: 1, drums: 1 },
};

/** Schedules one bar starting at `t`. Returns how long the bar lasts. Also used by the tests, on a silent context. */
export function playBar(c: BaseAudioContext, out: Out, theme: Theme, bar: number, t: number, energy: Energy, hurry = false): number {
  const eighth = 30 / (theme.bpm * (hurry ? 1.1 : 1)), mix = MIX[energy], b = bar % theme.tune.length, chord = theme.chords[b % theme.chords.length], swing = theme.swing ?? 0;
  /** Off-beats arrive late in a swung tune. `at` in eighths; halves are sixteenths. */
  const when = (at: number) => { const whole = Math.floor(at), off = whole % 2 ? swing / 3 : 0; return t + (whole + off + (at - whole) * (whole % 2 ? 1 - swing / 3 : 1 + swing / 3)) * eighth; };
  const lead = mix.lead(bar);
  if (lead) for (const [at, step, n] of notesOf(theme.tune[b])) VOICES[theme.lead.voice](c, out, hz(pitch(theme, step, theme.lead.oct)), when(at), n * eighth, theme.lead.vol * lead * (at % 4 ? 0.86 : 1));
  const tones = [0, 2, 4, ...(theme.seventh ? [6] : [])].map((k) => { const m = pitch(theme, chord + k); return m > theme.root + 13 ? m - 12 : m; });
  marks(theme.comp).forEach((m, i, all) => {
    if (m !== 'x') return;
    const next = all.indexOf('x', i + 1), n = (next < 0 ? all.length : next) - i;
    for (const p of tones) VOICES[theme.chord.voice](c, out, hz(p), when(i), n * eighth, (theme.chord.vol * mix.chord) / Math.sqrt(tones.length / 3));
  });
  if (mix.low) for (const [at, step, n] of notesOf(theme.walk[b % theme.walk.length])) if (energy !== 'hush' || at === 0) VOICES[theme.low.voice](c, out, hz(pitch(theme, chord + step, theme.low.oct)), when(at), n * eighth, theme.low.vol * mix.low);
  if (mix.drums) {
    for (const [d, row] of Object.entries(theme.drums) as [Drum, string][]) [...row].forEach((m, i) => { if (m !== '.') DRUMS[d](c, out, when(i / 2), mix.drums * (m === 'x' ? 0.42 : 0.2)); });
    if (hurry) for (let i = 0; i < theme.beats * 2; i++) DRUMS.hat(c, out, when(i / 2), i % 2 ? 0.2 : 0.36);
    // A small fill turns the corner into each new half.
    if (energy === 'full' && b % 8 === 7) for (let i = 0; i < 4; i++) DRUMS.snare(c, out, when(theme.beats - 2 + i / 2), 0.1 + i * 0.05);
  }
  return theme.beats * eighth;
}

/** Keeps a theme going, a bar or so ahead of the clock. Changing theme fades one out under the next. */
export class Band {
  private bus: GainNode;
  private deck: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private bar = 0;
  private at = 0;
  private name: GameId | 'lobby' | null = null;
  energy: Energy = 'full';
  hurry = false;

  constructor(private c: AudioContext, out: Out) {
    this.bus = c.createGain();
    this.bus.gain.value = 0;
    // Gentle glue, so a loud chord never jumps out.
    const squeeze = c.createDynamicsCompressor();
    squeeze.threshold.value = -20;
    squeeze.ratio.value = 4;
    this.bus.connect(squeeze).connect(out);
  }
  volume(v: number, seconds = 0.4) {
    const g = this.bus.gain, t = this.c.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(v, t, seconds / 3);
  }
  play(name: GameId | 'lobby') {
    if (name === this.name && this.timer) return;
    this.fade();
    this.name = name;
    this.deck = this.c.createGain();
    this.deck.gain.setValueAtTime(0.0001, this.c.currentTime);
    this.deck.gain.linearRampToValueAtTime(LEVEL[name], this.c.currentTime + 0.8);
    this.deck.connect(this.bus);
    this.bar = 0;
    this.at = this.c.currentTime + 0.25;
    this.timer ??= setInterval(() => this.fill(), 120);
    this.fill();
  }
  private fill() {
    if (!this.name || !this.deck || this.c.state !== 'running') return;
    // Came back from a paused tab: pick up from now rather than playing everything that was missed.
    if (this.at < this.c.currentTime) this.at = this.c.currentTime + 0.1;
    // A page in the background only gets a look-in once a second or so.
    const ahead = document.hidden ? 2.5 : 0.5;
    while (this.at < this.c.currentTime + ahead) this.at += playBar(this.c, this.deck, THEMES[this.name], this.bar++, this.at, this.energy, this.hurry);
  }
  private fade() {
    const old = this.deck;
    if (!old) return;
    const t = this.c.currentTime;
    old.gain.cancelScheduledValues(t);
    old.gain.setTargetAtTime(0.0001, t, 0.25);
    setTimeout(() => old.disconnect(), 3000);
    this.deck = null;
  }
  stop() {
    this.fade();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.name = null;
  }
}

const TALKING = /^(defense|discuss|debate|gallery|read|score|hotwrite|proveBet|forgeRead|lobby)$/, THINKING = /^(draw|draw1|draw2|sketch|write|custom|guess|line-?up|lineup|board|question|ask|link|accuse|vote|catVote|trust|hunt|runoff|build|modify|pick|betGuess|betPlace|talk|hot|roles|briefing|brief|scout|lastChance|planning|hiding|regional|local|liveDraw|liveGuess|livePick)$/;
/** How much band each moment can take. */
export function energyOf(stage: string, phase: string | undefined): Energy {
  if (stage !== 'playing' || !phase) return 'full';
  if (/^(intro|scores|results|verdict|caseVerdict|handoff|dethrone|reveal|specialIntro)$/.test(phase)) return 'full';
  if (TALKING.test(phase)) return 'hush';
  return THINKING.test(phase) ? 'low' : 'mid';
}
