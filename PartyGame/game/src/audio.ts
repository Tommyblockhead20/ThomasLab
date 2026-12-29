// Original synthesized sound effects (WebAudio) and browser text-to-speech narration with captions.
import type { GameId, NarrationCue, Rating, SfxName } from '../shared/types';
import { GAME_HOST, NARRATORS, type NarratorId } from './narrators';
import { STORIES } from './narrator-stories';
import { AFTER_DARK, BOLD, rated } from './narrators-rated';
import { banterFor, CAMEOS, CAMEO_CHANCE, CO_HOST, hostsOf, type Exchange, type Speaker } from './narrator-guests';
import { Band, VOICES, type Energy, type Voice } from './music';

let ctx: AudioContext | null = null;
let muted = localStorageGet('rumpus:muted') === '1';
/** Phones follow the host's volume/mute from the room settings; null on the TV (it uses its own). */
let room: { volume: number; muted: boolean } | null = null;
const isMuted = () => (room ? room.muted : muted);
const level = () => (room ? room.volume : volume);
/** How the narrator comes across: spoken + captioned, spoken only, captions only, or skipped entirely. */
export type NarratorMode = 'both' | 'voice' | 'captions' | 'skip';
const NARRATOR_MODES: NarratorMode[] = ['both', 'voice', 'captions', 'skip'];
let narrator: NarratorMode = (NARRATOR_MODES as string[]).includes(localStorageGet('rumpus:narrator') ?? '')
  ? (localStorageGet('rumpus:narrator') as NarratorMode)
  : localStorageGet('rumpus:voice') === '0'
    ? 'captions'
    : 'both';
const voiceOn = () => narrator === 'both' || narrator === 'voice';
const captionsOn = () => narrator === 'both' || narrator === 'captions';
/** One host picked in Settings to do every game, or null: each game has its own. */
let onlyHost: NarratorId | null = ((id) => (id && Object.hasOwn(NARRATORS, id) ? (id as NarratorId) : null))(localStorageGet('pp:host'));
/** The game on the TV, or null in the lobby. */
let onAir: GameId | null = null;
export const hostOf = (game: GameId | null): NarratorId => onlyHost ?? (game && GAME_HOST[game]) ?? 'rita';
/** Everyone in charge of a game: usually one, two in the booth for Botched. */
export const allHostsOf = (game: GameId | null): NarratorId[] => (onlyHost || !game ? [hostOf(game)] : hostsOf(game));
/** How many chapters of each host's story have been heard, and who to tell when another one has. */
let heard: Record<string, number> = {};
let onHeard: (host: NarratorId, chapters: number) => void = () => {};
export function setStories(h: Record<string, number>, tell: typeof onHeard) {
  // Never backwards: a chapter just finished may not have reached the server yet.
  for (const [id, n] of Object.entries(h)) heard[id] = Math.max(n, heard[id] ?? 0);
  onHeard = tell;
}
/** The room's content setting, which the hosts mind too. */
let rating: Rating = 'mature';
export const setNarratorRating = (r: Rating) => void (rating = r);
/** The chapter each host has opened since this page did, so cutting a game short doesn't mean hearing the same opening again. */
const opened = new Map<NarratorId, number>();
/** 0 off, 0.5 soft, 1 full. Before there was real music it was off unless asked for, so an old "off" was nobody's choice. */
let musicLevel = Number(localStorageGet('pp:music') ?? '0.5') || 0;
/** The exact voice picked in Settings, by name. Empty: everyone has their own. */
let voiceName = localStorageGet('pp:voice') ?? '';
let calm = localStorageGet('rumpus:calm') === '1';
/** Master volume 0..1 for effects, music and the narrator voice. */
let volume = Math.max(0, Math.min(1, Number(localStorageGet('rumpus:volume') ?? '0.8') || 0));
if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm', calm);
const listeners = new Set<() => void>();

function localStorageGet(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function localStorageSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
}

export const audioPrefs = {
  get muted() {
    return muted;
  },
  get voice() {
    return voiceOn();
  },
  get narrator() {
    return narrator;
  },
  get host() {
    return onlyHost;
  },
  /** One host for every game, or null for each game's own. They say hello either way. */
  setHost(id: NarratorId | null) {
    onlyHost = id;
    localStorageSet('pp:host', id ?? '');
    sayHello();
    listeners.forEach((l) => l());
  },
  get music() {
    return musicLevel;
  },
  get voiceName() {
    return voiceName;
  },
  /** An exact voice, or '' to go back to picking one automatically. */
  setVoiceName(name: string) {
    voiceName = name;
    localStorageSet('pp:voice', name);
    sayHello();
    listeners.forEach((l) => l());
  },
  /** Calm = fewer animations. Defaults off (full motion) regardless of the OS setting. */
  get volume() {
    return volume;
  },
  setVolume(v: number) {
    volume = Math.max(0, Math.min(1, v));
    localStorageSet('rumpus:volume', String(volume));
    duck();
    listeners.forEach((l) => l());
  },
  get calm() {
    return calm;
  },
  setCalm(v: boolean) {
    calm = v;
    localStorageSet('rumpus:calm', v ? '1' : '0');
    document.documentElement.classList.toggle('calm', v);
    listeners.forEach((l) => l());
  },
  setMuted(v: boolean) {
    muted = v;
    localStorageSet('rumpus:muted', v ? '1' : '0');
    if (v) stopSpeech();
    updateMusic();
    listeners.forEach((l) => l());
  },
  setVoice(v: boolean) {
    audioPrefs.setNarrator(v ? 'both' : 'captions');
  },
  setNarrator(m: NarratorMode) {
    narrator = m;
    localStorageSet('rumpus:narrator', m);
    if (!voiceOn()) stopSpeech();
    if (m === 'skip') skipNarration();
    else if (!captionsOn()) showCaption(null);
    listeners.forEach((l) => l());
  },
  /** Next mode in the host-bar cycle. */
  cycleNarrator() {
    audioPrefs.setNarrator(NARRATOR_MODES[(NARRATOR_MODES.indexOf(narrator) + 1) % NARRATOR_MODES.length]);
  },
  setMusic(v: number) {
    musicLevel = v;
    localStorageSet('pp:music', String(v));
    updateMusic();
    listeners.forEach((l) => l());
  },
  /** Apply the room's shared volume/mute (phones). Pass null to go back to this device's own. */
  setRoom(r: { volume: number; muted: boolean } | null) {
    room = r;
    if (isMuted()) stopSpeech();
    updateMusic();
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Must be called from a user gesture once (browsers block audio until then). */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* no audio */
  }
  updateMusic();
}

/** Everything is played into here: straight out, plus a little of it through a small room, so nothing sounds like a bare beep. */
let bus: GainNode | null = null;
function out(): AudioNode {
  if (bus) return bus;
  const c = ctx!;
  bus = c.createGain();
  const wet = c.createGain(), room = c.createConvolver(), n = Math.floor(c.sampleRate * 1.1), echo = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = echo.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  room.buffer = echo;
  wet.gain.value = 0.16;
  bus.connect(c.destination);
  bus.connect(room).connect(wet).connect(c.destination);
  return bus;
}
function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, slideTo?: number) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * level()), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + dur + 0.02);
}
/** A note on one of the band's instruments, by MIDI number. */
function note(voice: Voice, midi: number, start: number, dur: number, vol: number) {
  if (ctx) VOICES[voice](ctx, out(), 440 * 2 ** ((midi - 69) / 12), ctx.currentTime + start, dur, vol * level());
}

function noise(start: number, dur: number, vol = 0.12, hp = 800) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = buf;
  f.type = 'highpass';
  f.frequency.value = hp;
  g.gain.value = vol * level();
  s.connect(f).connect(g).connect(out());
  s.start(t);
}

/** Zion the beagle: sniffs, barks and a proper howl, going by what the caption says. It is part of the narration, so it goes quiet with it. */
function bark(text: string) {
  if (!ctx || isMuted() || !voiceOn()) return;
  const c = ctx;
  /** A voice from the throat: a buzz bent through [when, pitch] points, with the honk of a long nose on it. */
  const throat = (start: number, dur: number, vol: number, bend: [number, number][], wobble = 0) => {
    const t = c.currentTime + start, o = c.createOscillator(), nose = c.createBiquadFilter(), soft = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(bend[0][1], t);
    for (const [at, hz] of bend.slice(1)) o.frequency.linearRampToValueAtTime(hz, t + at * dur);
    nose.type = 'peaking'; nose.frequency.value = 950; nose.Q.value = 1.6; nose.gain.value = 14;
    soft.type = 'lowpass'; soft.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * level(), t + Math.min(0.05, dur / 4));
    g.gain.setValueAtTime(vol * level(), t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (wobble) { const w = c.createOscillator(), by = c.createGain(); w.frequency.value = 6.5; by.gain.value = wobble; w.connect(by).connect(o.frequency); w.start(t); w.stop(t + dur); }
    o.connect(nose).connect(soft).connect(g).connect(out());
    o.start(t); o.stop(t + dur + 0.03);
  };
  let at = 0.05;
  for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (word.startsWith('sniff')) { noise(at, 0.09, 0.09, 2600); noise(at + 0.13, 0.07, 0.07, 3200); at += 0.27; }
    else if (word.startsWith('crunch')) { for (let i = 0; i < 3; i++) noise(at + i * 0.07, 0.05, 0.12, 1500); at += 0.38; }
    else if (word.startsWith('woof')) { throat(at, 0.17, 0.13, [[0, 330], [0.3, 560], [1, 240]]); noise(at, 0.08, 0.05, 700); at += 0.36; }
    else if (word.startsWith('aroo')) { throat(at, 0.14, 0.12, [[0, 300], [0.4, 480], [1, 380]]); throat(at + 0.15, 1.15, 0.1, [[0, 400], [0.25, 640], [0.6, 660], [1, 430]], 9); at += 1.35; }
    else { tone(150, at, 0.7, 'sine', 0.06, 95); at += 0.8; }
  }
}

export function playSfx(name: SfxName) {
  if (isMuted() || !ctx) return;
  switch (name) {
    case 'join': note('marimba', 76, 0, 0.2, 0.3); note('marimba', 83, 0.08, 0.3, 0.3); break;
    case 'start': [60, 64, 67].forEach((m, i) => note('brass', m, i * 0.11, 0.12, 0.2)); [60, 64, 67, 72].forEach((m) => note('brass', m, 0.36, 0.55, 0.14)); tone(98, 0.36, 0.5, 'sine', 0.3); break;
    case 'tick': tone(1200, 0, 0.04, 'square', 0.04); break;
    case 'submit': note('marimba', 72, 0, 0.12, 0.25); note('marimba', 79, 0.06, 0.2, 0.25); break;
    case 'reveal': noise(0, 0.3, 0.06, 2200); [67, 71, 74, 79].forEach((m, i) => note('bell', m, i * 0.05, 0.8, 0.11)); break;
    case 'correct': note('bell', 79, 0, 0.3, 0.2); note('bell', 84, 0.09, 0.6, 0.22); break;
    case 'wrong': tone(220, 0, 0.25, 'square', 0.07, 140); break;
    case 'drum': for (let i = 0; i < 26; i++) noise(i * 0.045, 0.06, 0.03 + i * 0.004, 900); tone(104, 1.2, 0.6, 'sine', 0.4, 88); noise(1.2, 0.5, 0.1, 3500); break;
    case 'win': [[67, 0], [67, 0.14], [67, 0.28], [72, 0.42], [70, 0.72], [74, 0.9]].forEach(([m, t]) => note('brass', m, t, 0.13, 0.22)); [60, 67, 72, 76, 79].forEach((m) => note('brass', m, 1.08, 1.1, 0.13)); tone(98, 1.08, 0.9, 'sine', 0.35); noise(1.08, 0.9, 0.09, 4000); break;
    case 'lose': [62, 61, 60].forEach((m, i) => note('muted', m, i * 0.3, 0.26, 0.2)); note('muted', 59, 0.9, 0.9, 0.22); break;
    case 'whoosh': noise(0, 0.35, 0.08, 1500); break;
    case 'coin': note('bell', 83, 0, 0.1, 0.16); note('bell', 88, 0.07, 0.4, 0.18); break;
    case 'build': tone(180, 0, 0.08, 'square', 0.08); noise(0.02, 0.1, 0.1, 400); tone(240, 0.12, 0.1, 'square', 0.08); break;
    case 'crash': noise(0, 0.6, 0.25, 100); tone(90, 0, 0.5, 'sawtooth', 0.12, 40); break;
    case 'buzz': tone(150, 0, 0.4, 'sawtooth', 0.1); break;
    case 'pop': tone(400, 0, 0.06, 'sine', 0.15, 900); break;
    case 'sting': [48, 54, 57, 63].forEach((m) => note('brass', m, 0, 0.7, 0.13)); tone(65, 0, 0.7, 'sine', 0.35); break;
    case 'select': tone(880, 0, 0.05, 'triangle', 0.08); tone(1320, 0.04, 0.08, 'triangle', 0.06); break;
    case 'open': tone(330, 0, 0.12, 'sine', 0.1, 660); break;
    case 'tock': tone(700, 0, 0.06, 'square', 0.06); tone(350, 0.02, 0.08, 'sine', 0.08); break;
    case 'timeup': tone(880, 0, 0.12, 'square', 0.07); tone(660, 0.14, 0.12, 'square', 0.07); tone(440, 0.28, 0.3, 'square', 0.07); break;
    case 'cheer': for (let i = 0; i < 22; i++) noise(0.03 + i * 0.05 + (i % 3) * 0.013, 0.05, 0.07 * (1 - i / 26), 1100); [72, 76, 79].forEach((m, i) => note('marimba', m, i * 0.08, 0.3, 0.2)); break;
    case 'swoosh': noise(0, 0.25, 0.06, 2500); tone(500, 0, 0.25, 'sine', 0.05, 1400); break;
    case 'blip': tone(1500, 0, 0.03, 'sine', 0.08); break;
  }
}

// ---------- music ----------
let band: Band | null = null;
/** What is going on, told by the TV. Phones never set it, so they never play. */
let scene: { name: GameId | 'lobby'; energy: Energy; hurry: boolean } | null = null;
/** The TV says which game's tune to play and how much of it. */
export function setScene(next: typeof scene) {
  scene = next;
  updateMusic();
}
function updateMusic() {
  if (!ctx) return;
  if (!scene || !musicLevel || isMuted()) return void band?.stop();
  band ??= new Band(ctx, ctx.destination);
  band.energy = scene.energy;
  band.hurry = scene.hurry;
  band.play(scene.name);
  duck();
}
/** The band drops back while the narrator talks. */
function duck() {
  band?.volume(level() * musicLevel * 0.55 * (speaking && voiceOn() ? 0.3 : 1), speaking ? 0.25 : 1.2);
}

// ---------- narration ----------
/** `line`: the piece of the caption to show now, or null. `talking`: the narrator is mid-line, captioned or not. */
type OnCaption = (line: string | null, talking: boolean, who: Speaker | null) => void;
const captionListeners = new Set<OnCaption>();
interface Line { text: string; /** Somebody other than this game's host. */ who?: Speaker; aside?: boolean; /** The rest of the game's own line, so it is let in a little later than a joke would be. */ half?: boolean; /** Letters to be said before it makes sense to stop, when others answer it. */ whole?: number; /** Called once it has been said to the end. */ after?: () => void }
let queue: Line[] = [];
let current: Line | undefined;
/** How long until the screen moves on, so an aside is never cut off halfway. Endless while people are answering. */
let timeLeft: () => number = () => Infinity;
export function setNarratorScene(game: GameId | null, left: () => number) {
  onAir = game;
  timeLeft = left;
}
let speaking = false;
let captionTimer: number | null = null;
let pieceTimers: number[] = [];

export function onCaption(l: OnCaption) {
  captionListeners.add(l);
  // A game's first line is already under way when its first screen turns up.
  if (speaking) l(line, true, saidBy);
  return () => captionListeners.delete(l);
}
let line: string | null = null;
/** Whose line that is: null for the game's own host. */
let saidBy: Speaker | null = null;
function showCaption(t: string | null, talking = false) {
  line = t;
  captionListeners.forEach((l) => l(t, talking, saidBy));
}
/** Cut into pieces that fit two lines of the bottom bar, at the ends of sentences where possible. */
export function captionPieces(text: string, max = 125): string[] {
  const out: string[] = [];
  const add = (bit: string) => {
    const last = out.at(-1);
    if (last && last.length + bit.length + 1 <= max) out[out.length - 1] = `${last} ${bit}`;
    else out.push(bit);
  };
  for (const sentence of text.split(/(?<=[.!?]["”’)]*)\s+/)) {
    const t = sentence.trim();
    if (!t) continue;
    if (t.length <= max) add(t);
    // One long sentence: fill each piece with words.
    else {
      let piece = '';
      for (const w of t.split(/\s+/)) {
        if (piece && piece.length + w.length + 1 > max) { out.push(piece); piece = w; } else piece = piece ? `${piece} ${w}` : w;
      }
      if (piece) out.push(piece);
    }
  }
  return out;
}
/** Shows the caption piece by piece, `msPerLetter` apart. Returns a way to jump to the letter actually being spoken. */
function runCaption(text: string, msPerLetter: number) {
  pieceTimers.forEach(clearTimeout);
  pieceTimers = [];
  if (!captionsOn()) return showCaption(null, true), () => {};
  const pieces = captionPieces(text), starts = pieces.map((_, i) => pieces.slice(0, i).reduce((n, p) => n + p.length + 1, 0));
  let at = 0;
  const show = (i: number) => { at = i; showCaption(pieces[i], true); };
  show(0);
  pieceTimers = starts.slice(1).map((n, i) => window.setTimeout(() => show(i + 1), n * msPerLetter));
  return (letter: number) => {
    // The voice reports its place, so the guesswork can stop.
    pieceTimers.forEach(clearTimeout);
    pieceTimers = [];
    const i = starts.filter((n) => letter >= n).length - 1;
    if (i > at) show(i);
  };
}

/** First names of the male voices that Windows, Edge, macOS and Chrome ship. Anything else counts as a woman's voice. */
const MALE = /\b(male|david|mark|james|george|richard|ravi|sean|guy|andrew|brian|christopher|eric|roger|steffan|ryan|thomas|william|liam|connor|mitchell|prabhat|luke|wayne|sam|abeo|chilemba|elimu|daniel|alex|fred|aaron|arthur|gordon|rishi|oliver|tom|albert|ralph|junior|reed|rocko|eddy|grandpa)\b/i;
/** Natural voices (Edge has them) sound far better than the old desktop ones, which matters most over a call. Chrome's own come next. */
const quality = (v: SpeechSynthesisVoice) => (/natural|neural|online|premium|enhanced|siri/i.test(v.name) ? 10 : /google/i.test(v.name) ? 6 : 0);
const voicesHere = () => (typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en')) : []);
// Browsers only start fetching voices once somebody asks, and the first line of the night needs them.
voicesHere();
/** Every English voice this browser has, best first, for the picker in Settings. */
export function voiceList() {
  return voicesHere().sort((a, b) => quality(b) - quality(a) || +/en[-_]US/i.test(b.lang) - +/en[-_]US/i.test(a.lang) || a.name.localeCompare(b.name))
    .map((v) => ({ name: v.name, label: v.name.replace(/^Microsoft |\s*Online|\s*\(Natural\)|\s*-\s*English.*$|\s*Desktop/g, '').trim() + (/en[-_]US/i.test(v.lang) ? '' : ` (${v.lang.slice(3)})`), natural: quality(v) >= 10 }));
}
/** Voices arrive a moment after the page does. */
export function onVoices(f: () => void) {
  if (typeof speechSynthesis === 'undefined') return () => {};
  speechSynthesis.addEventListener?.('voiceschanged', f);
  return () => speechSynthesis.removeEventListener?.('voiceschanged', f);
}
const talker = () => hostOf(onAir);
/** Whose voice the line being said needs. */
const speaker = (): NarratorId => (current?.who && current.who !== 'zion' ? current.who : talker());
/** The voice picked by name, or this host's own: the first of theirs this browser has, or else the best of the right kind. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = voicesHere(), exact = voices.find((v) => v.name === voiceName);
  if (exact) return exact;
  const me = NARRATORS[speaker()];
  const cast = (v: SpeechSynthesisVoice) => {
    const i = quality(v) < 10 ? -1 : me.voices.findIndex((n) => new RegExp(`\\b${n}\\b`, 'i').test(v.name));
    return i < 0 ? 0 : 200 - i * 20;
  };
  const rank = (v: SpeechSynthesisVoice) => cast(v) + (MALE.test(v.name) === me.male ? 100 : 0) + quality(v) + (/en[-_]US/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0);
  return voices.sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
/** What the voice is given to say: the caption without the marks it would stumble over or read out loud. */
const UNITS: [RegExp, string, string][] = [
  [/secs?|s/, 'second', 'seconds'], [/mins?/, 'minute', 'minutes'], [/hrs?/, 'hour', 'hours'], [/m/, 'meter', 'meters'], [/km/, 'kilometer', 'kilometers'], [/cm/, 'centimeter', 'centimeters'],
  [/ft/, 'foot', 'feet'], [/mi/, 'mile', 'miles'], [/mph/, 'mile an hour', 'miles an hour'], [/km\/h/, 'kilometer an hour', 'kilometers an hour'],
  [/lbs?/, 'pound', 'pounds'], [/kg/, 'kilo', 'kilos'], [/pts?/, 'point', 'points'], [/°\s?F?/, 'degree', 'degrees'], [/°\s?C/, 'degree Celsius', 'degrees Celsius'],
];
/** "10 s" is ten seconds, but "the 90s" and "1980s" are years. */
const units = (text: string) => text.replace(/(\bthe\s+)?(?<![\d.,])(\d[\d,]*(?:\.\d+)?)(\s?)(km\/h|mph|secs?|mins?|hrs?|km|cm|kg|lbs?|pts?|ft|mi|m|s|°\s?[FC]?)(?![\p{L}\d'’])/gu, (all, the, n, gap, unit) => {
  if (unit === 's' && !gap && (the || /^(\d{4}|[2-9]0)$/.test(n) && !/^[1-6]0$/.test(n))) return all;
  const u = UNITS.find(([re]) => re.exec(unit)?.[0] === unit);
  return u ? `${the ?? ''}${n} ${n === '1' ? u[1] : u[2]}` : all;
});
export function sayable(text: string) {
  return units(text)
    // Reginald rhymes "in a row" with "cow".
    .replace(/\brow(s?)\b/g, 'roe$1')
    // Ratings like "7/10" are read as fractions ("seven tenths"), so the voice says just the number; captions keep "/10".
    .replace(/(\d+(?:\.\d+)?)\s*\/\s*10(?!\d)/g, '$1')
    .replace(/(^|\s)\+(\d)/g, '$1plus $2')
    .replace(/(\d)\s*×/g, '$1 times').replace(/×/g, ' times ')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\bvs\.?(?=\s)/gi, 'versus')
    .replace(/#(\d)/g, 'number $1')
    .replace(/[“”"«»]/g, '')
    .replace(/\s*[·•→—–]\s*/g, ', ')
    .replace(/…+|\.{3,}/g, ', ')
    // A shouted word gets spelled out by some voices.
    .replace(/\b[A-Z]{4,}\b/g, (w) => w[0] + w.slice(1).toLowerCase())
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+([,.!?])/g, '$1').replace(/,\s*([.!?])/g, '$1').replace(/^[\s,]+/, '').replace(/\s{2,}/g, ' ').trim();
}
/** One of these, and not one from the last few if it can be helped. */
let recent: string[] = [];
function oneOf(lines: string[]) {
  const fresh = lines.filter((l) => !recent.includes(l)), from = fresh.length ? fresh : lines.filter((l) => l !== recent[0] || lines.length === 1);
  const pick = from[Math.floor(Math.random() * from.length)];
  recent = [pick, ...recent].slice(0, 12);
  return pick;
}
function entrance() {
  const id = talker(), at = heard[id] ?? 0, chapter = STORIES[id][at];
  if (!chapter || opened.get(id) === at) return oneOf(rated(NARRATORS[id].back, undefined, AFTER_DARK[id]?.back, rating));
  opened.set(id, at);
  return at ? chapter.open : NARRATORS[id].hello;
}
/** The last word of a game: the next chapter of the host's story, or when that's all told, a goodbye. */
function goodbye(): Line | null {
  // Two hosts take turns to tell the next bit of their story: whoever is further behind.
  const host = talker(), duo = coHost(), id = duo && (heard[duo.who] ?? 0) < (heard[host] ?? 0) ? duo.who : host, who = id === host ? undefined : id;
  const at = heard[id] ?? 0, chapter = STORIES[id][at], over = NARRATORS[id].asides.over;
  if (chapter) return { who, text: (rating === 'adult' && AFTER_DARK[id]?.story?.[at + 1]) || chapter.close, aside: true, after: () => { heard[id] = at + 1; onHeard(id, at + 1); } };
  return over ? { who, text: oneOf(rated(over, BOLD[id]?.over, AFTER_DARK[id]?.asides.over, rating)), aside: true } : null;
}
/** Settings: hear the host, or the new voice. */
function sayHello() {
  stopSpeech();
  narrate(NARRATORS[talker()].hello, true);
}
/** These come round all the time, so they often pass without comment. */
const OFTEN = new Set<NarrationCue>(['good', 'nobody', 'start', 'build', 'win']);

/** Which line we are on, so one that was cut off can't end the one that replaced it. */
let turn = 0;
/** An urgent line is waiting for the last one to be cut off, and mustn't be replaced by whatever follows it. */
let cutting = false;
function next() {
  const mine = ++turn;
  // Lines that are cut off never get here with themselves still current.
  current?.after?.();
  cutting = false;
  queueMicrotask(duck);
  // An aside only goes ahead if there is time to finish it, and what follows would make no sense without it.
  const first = queue[0], letters = first?.whole ?? first?.text.length ?? 0;
  if (first?.aside && timeLeft() < (first.half ? 300 + letters * 62 : 900 + letters * 75)) queue = [];
  current = queue.shift();
  const text = current?.text;
  pieceTimers.forEach(clearTimeout);
  if (text == null) {
    speaking = false;
    showCaption(line);
    captionTimer = window.setTimeout(() => showCaption(null), 1500);
    return;
  }
  speaking = true;
  saidBy = current?.who ?? null;
  if (captionTimer) clearTimeout(captionTimer);
  const silent = Math.min(9000, 1200 + text.length * 55);
  const fallback = () => (runCaption(text, silent / text.length), window.setTimeout(() => mine === turn && next(), silent));
  // A dog's lines are only written down: what you hear is the dog.
  if (current?.who === 'zion') { bark(text); runCaption(text, 60); return void window.setTimeout(() => mine === turn && next(), 1900); }
  if (isMuted() || !voiceOn() || typeof speechSynthesis === 'undefined') return void fallback();
  try {
    const said = sayable(text), u = new SpeechSynthesisUtterance(said);
    const v = pickVoice();
    if (v) u.voice = v;
    u.volume = level();
    // The older Windows voices get buzzy when they are bent, and call software makes that worse, so only natural ones get any:
    // a short shout goes quicker, and a long explanation takes its time.
    // On top of that, everyone has a pace and pitch of their own, unless one voice was picked for the lot of them.
    const lively = v && quality(v) >= 10, me = voiceName ? { rate: 1.03, pitch: 1 } : NARRATORS[speaker()];
    u.rate = !lively ? 1 : me.rate * (said.length < 60 && /!/.test(said) ? 1.05 : said.length > 180 ? 0.96 : 1);
    u.pitch = lively ? me.pitch * (said.length < 60 && /!$/.test(said) ? 1.05 : 1) : 1;
    const finish = () => { if (mine === turn) next(); };
    const follow = runCaption(text, 68);
    u.onboundary = (e) => follow(Math.round((e.charIndex * text.length) / Math.max(1, said.length)));
    u.onend = finish;
    u.onerror = finish;
    // Some browsers never fire onend; do not get stuck.
    window.setTimeout(finish, 2500 + text.length * 90);
    speechSynthesis.speak(u);
  } catch {
    fallback();
  }
}

/** Said one after the other, or not at all: the first only starts if there is time for all of them. */
const chat = (x: Exchange): Line[] => x.map(([who, text], i) => ({ who: who === talker() ? undefined : who, text, aside: true, whole: x.slice(i).reduce((n, l) => n + l[1].length + 12, 0) }));
const picked = (xs: Exchange[]) => { const first = oneOf(xs.map((x) => x[0][1])); return xs.find((x) => x[0][1] === first)!; };
const coHost = () => (onlyHost || !onAir ? undefined : CO_HOST[onAir]);
/** Whether the co-host has introduced themselves yet, and whether this is one of the few games with a guest, who hasn't spoken so far. */
let metCoHost = false, guest = false, guestQuiet = false;
/** The TV can draw a guest who is here for this game. */
export const guestHere = () => guest;
function chatter(cue: NarrationCue): Line[] | null {
  if (onlyHost || !onAir) return null;
  const guests = CAMEOS[onAir]?.[cue], duo = coHost();
  if (guests && guest && guestQuiet && Math.random() < 0.6) { guestQuiet = false; return chat(picked(guests)); }
  const banter = duo ? banterFor(duo, cue, rating) : [];
  return banter.length && Math.random() < 0.75 ? chat(picked(banter)) : null;
}
/** A line for two is marked with who has the next part: "[rita] Welcome! [bob] Don't get comfortable." One host alone says all of it. */
function parts(text: string): Line[] {
  const bits = text.split(/\s*\[([a-z]+)\]\s*/), duo = coHost(), host = talker();
  if (!duo) return [{ text: bits.filter((_, i) => i % 2 === 0).join(' ').trim() }];
  const out: Line[] = [];
  for (let i = 0; i < bits.length; i += 2) if (bits[i].trim()) out.push({ text: bits[i].trim(), who: i && bits[i - 1] !== host ? (bits[i - 1] as NarratorId) : undefined });
  return out;
}

export function narrate(text: string, interrupt = false, hello = false, cue?: NarrationCue, game?: GameId, /** Called when the line itself has been said, before anybody adds to it. */ said?: () => void) {
  if (game) onAir = game;
  const duo = coHost();
  // Decided even when nobody is talking, because a guest may be seen as well as heard.
  if (hello) guest = guestQuiet = !onlyHost && !!(onAir && CAMEOS[onAir]) && Math.random() < CAMEO_CHANCE;
  if (narrator === 'skip') return;
  let main = parts(text);
  // A host introduces themselves, which makes "Welcome to…" one welcome too many.
  if (hello) {
    const plain = (main[0]?.who ? '' : main.shift()?.text ?? '').replace(/^Welcome to [^.!?]+[.!?]\s*/, '');
    main = [{ text: `${entrance()} ${duo ? '' : plain}`.trim() }, ...(duo ? [{ who: duo.who, text: metCoHost ? oneOf(duo.back) : duo.hello }, ...(plain ? [{ text: plain }] : [])] : []), ...main];
    if (duo) metCoHost = true;
  } else {
    // The winner of a game with two hosts is hers to announce.
    if (cue === 'over' && duo) main[0].who = duo.who;
    // The second half of a line for two is dropped rather than cut short.
    main = main.map((l, i) => (i ? { ...l, aside: true, half: true } : l));
  }
  if (said && main.length) main[main.length - 1] = { ...main[main.length - 1], after: said };
  // Two hosts have mostly said it between them already, so there is less to add.
  const often = cue && OFTEN.has(cue) && Math.random() >= (main.length > 1 ? 0.45 : 0.6), asides = cue && NARRATORS[talker()].asides[cue];
  const extra: Line | null = cue === 'over' ? goodbye() : asides && !often ? { text: oneOf(rated(asides, BOLD[talker()]?.[cue!], AFTER_DARK[talker()]?.asides[cue!], rating)), aside: true } : null;
  const more = cue && !often ? chatter(cue) : null;
  // Only the newest pending line is kept: lines are tied to phases, and a backlog would leave the
  // captions describing a phase that already ended. The line being spoken finishes first.
  queue = cutting && !interrupt ? [queue[0], ...main] : main;
  if (more) queue.push(...more); else if (extra) queue.push(extra);
  if (!speaking) return next();
  if (!interrupt) return;
  cutting = true;
  current = undefined;
  // The browser gets a moment to drop the old line before it is handed the new one.
  const mine = ++turn;
  stopSpeech();
  window.setTimeout(() => mine === turn && next(), 60);
}

export function stopSpeech() {
  try {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

/** Host "skip narration". */
export function skipNarration() {
  queue = [];
  turn++;
  cutting = false;
  current = undefined;
  stopSpeech();
  speaking = false;
  duck();
  pieceTimers.forEach(clearTimeout);
  showCaption(null);
}
