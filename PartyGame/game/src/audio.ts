// Original synthesized sound effects (WebAudio) and browser text-to-speech narration with captions.
import type { SfxName } from '../shared/types';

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
/** The two narrators. Whichever voice actually speaks says its own name. */
export type NarratorWho = 'rita' | 'bob';
export const NARRATOR_NAME: Record<NarratorWho, string> = { rita: 'Robo Rita', bob: 'Byte Bob' };
let who: NarratorWho = localStorageGet('rumpus:who') === 'bob' ? 'bob' : 'rita';
/** Who has said hello since this page opened. */
const greeted = new Set<NarratorWho>();
let musicOn = localStorageGet('rumpus:music') === '1';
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
  get who() {
    return who;
  },
  setWho(w: NarratorWho) {
    who = w;
    localStorageSet('rumpus:who', w);
    stopSpeech();
    narrate(helloLine(), true);
    listeners.forEach((l) => l());
  },
  get music() {
    return musicOn;
  },
  /** Calm = fewer animations. Defaults off (full motion) regardless of the OS setting. */
  get volume() {
    return volume;
  },
  setVolume(v: number) {
    volume = Math.max(0, Math.min(1, v));
    localStorageSet('rumpus:volume', String(volume));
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
  setMusic(v: boolean) {
    musicOn = v;
    localStorageSet('rumpus:music', v ? '1' : '0');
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
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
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
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t);
}

export function playSfx(name: SfxName) {
  if (isMuted() || !ctx) return;
  switch (name) {
    case 'join': tone(660, 0, 0.08, 'triangle'); tone(990, 0.07, 0.12, 'triangle'); break;
    case 'start': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.12)); break;
    case 'tick': tone(1200, 0, 0.04, 'square', 0.04); break;
    case 'submit': tone(520, 0, 0.06, 'sine'); tone(780, 0.05, 0.1, 'sine'); break;
    case 'reveal': tone(300, 0, 0.35, 'sawtooth', 0.06, 900); break;
    case 'correct': tone(784, 0, 0.1, 'triangle'); tone(1175, 0.09, 0.2, 'triangle'); break;
    case 'wrong': tone(220, 0, 0.25, 'square', 0.07, 140); break;
    case 'drum': for (let i = 0; i < 10; i++) noise(i * 0.07, 0.06, 0.08 + i * 0.01, 200); tone(110, 0.72, 0.4, 'sine', 0.3); break;
    case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.12)); break;
    case 'lose': [392, 370, 349, 330].forEach((f, i) => tone(f, i * 0.22, 0.3, 'sawtooth', 0.06)); break;
    case 'whoosh': noise(0, 0.35, 0.08, 1500); break;
    case 'coin': tone(988, 0, 0.07, 'square', 0.06); tone(1319, 0.07, 0.25, 'square', 0.06); break;
    case 'build': tone(180, 0, 0.08, 'square', 0.08); noise(0.02, 0.1, 0.1, 400); tone(240, 0.12, 0.1, 'square', 0.08); break;
    case 'crash': noise(0, 0.6, 0.25, 100); tone(90, 0, 0.5, 'sawtooth', 0.12, 40); break;
    case 'buzz': tone(150, 0, 0.4, 'sawtooth', 0.1); break;
    case 'pop': tone(400, 0, 0.06, 'sine', 0.15, 900); break;
    case 'sting': tone(440, 0, 0.15, 'sawtooth', 0.08); tone(466, 0.15, 0.5, 'sawtooth', 0.08); break;
    case 'select': tone(880, 0, 0.05, 'triangle', 0.08); tone(1320, 0.04, 0.08, 'triangle', 0.06); break;
    case 'open': tone(330, 0, 0.12, 'sine', 0.1, 660); break;
    case 'tock': tone(700, 0, 0.06, 'square', 0.06); tone(350, 0.02, 0.08, 'sine', 0.08); break;
    case 'timeup': tone(880, 0, 0.12, 'square', 0.07); tone(660, 0.14, 0.12, 'square', 0.07); tone(440, 0.28, 0.3, 'square', 0.07); break;
    case 'cheer': noise(0, 1.1, 0.07, 900); [659, 784, 988].forEach((f, i) => tone(f, 0.05 + i * 0.08, 0.3, 'triangle', 0.07)); break;
    case 'swoosh': noise(0, 0.25, 0.06, 2500); tone(500, 0, 0.25, 'sine', 0.05, 1400); break;
    case 'blip': tone(1500, 0, 0.03, 'sine', 0.08); break;
  }
}

// ---------- procedural background music (very quiet, optional) ----------
let musicTimer: number | null = null;
function updateMusic() {
  const should = musicOn && !isMuted() && !!ctx;
  if (should && musicTimer == null) {
    const scale = [0, 3, 5, 7, 10, 12];
    let step = 0;
    musicTimer = window.setInterval(() => {
      if (!ctx) return;
      const root = [196, 174.6, 220, 164.8][Math.floor(step / 16) % 4];
      if (step % 4 === 0) tone(root / 2, 0, 0.5, 'sine', 0.05);
      if (Math.random() < 0.55) tone(root * 2 ** (scale[Math.floor(Math.random() * scale.length)] / 12), 0, 0.22, 'triangle', 0.025);
      step++;
    }, 260);
  } else if (!should && musicTimer != null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

// ---------- narration ----------
/** `line`: the piece of the caption to show now, or null. `talking`: the narrator is mid-line, captioned or not. */
type OnCaption = (line: string | null, talking: boolean) => void;
const captionListeners = new Set<OnCaption>();
let queue: string[] = [];
let speaking = false;
let captionTimer: number | null = null;
let pieceTimers: number[] = [];

export function onCaption(l: OnCaption) {
  captionListeners.add(l);
  return () => captionListeners.delete(l);
}
let line: string | null = null;
function showCaption(t: string | null, talking = false) {
  line = t;
  captionListeners.forEach((l) => l(t, talking));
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
const whoOf = (v: SpeechSynthesisVoice): NarratorWho => (MALE.test(v.name) ? 'bob' : 'rita');
/** The best English voice for the chosen narrator; the other narrator steps in if this device has only one. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : [];
  // Natural voices (Edge has them) sound far better than the old desktop ones, which matters most over a call.
  const rank = (v: SpeechSynthesisVoice) =>
    (whoOf(v) === who ? 100 : 0) + (/natural|neural|online|premium|enhanced/i.test(v.name) ? 10 : 0) + (/en[-_]US/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0);
  return voices.filter((v) => v.lang.startsWith('en')).sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
function helloLine() {
  const v = pickVoice();
  const me = v ? whoOf(v) : who;
  greeted.add(me);
  return `Hi, I'm ${NARRATOR_NAME[me]}.`;
}
function needsHello() {
  const v = pickVoice();
  return !greeted.has(v ? whoOf(v) : who);
}

function next() {
  const text = queue.shift();
  pieceTimers.forEach(clearTimeout);
  if (text == null) {
    speaking = false;
    showCaption(line);
    captionTimer = window.setTimeout(() => showCaption(null), 1500);
    return;
  }
  speaking = true;
  if (captionTimer) clearTimeout(captionTimer);
  const silent = Math.min(9000, 1200 + text.length * 55);
  const fallback = () => (runCaption(text, silent / text.length), window.setTimeout(next, silent));
  if (isMuted() || !voiceOn() || typeof speechSynthesis === 'undefined') return void fallback();
  try {
    // Ratings like "7/10" are read as fractions ("seven tenths"), so the voice says just the number; captions keep "/10".
    const u = new SpeechSynthesisUtterance(text.replace(/(\d+(?:\.\d+)?)\s*\/\s*10(?!\d)/g, '$1'));
    const v = pickVoice();
    if (v) u.voice = v;
    u.volume = level();
    // Left alone: the older Windows voices get buzzy when their pitch is shifted, and call software makes that worse.
    u.rate = 1;
    u.pitch = 1;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      next();
    };
    const follow = runCaption(text, 68);
    u.onboundary = (e) => follow(e.charIndex);
    u.onend = finish;
    u.onerror = finish;
    // Some browsers never fire onend; do not get stuck.
    window.setTimeout(finish, 2500 + text.length * 90);
    speechSynthesis.speak(u);
  } catch {
    fallback();
  }
}

export function narrate(text: string, interrupt = false, hello = false) {
  if (narrator === 'skip') return;
  if (hello && needsHello()) text = `${helloLine()} ${text}`;
  if (interrupt) {
    queue = [];
    stopSpeech();
  }
  // Only the newest pending line is kept: lines are tied to phases, and a backlog would leave the
  // captions describing a phase that already ended. The line being spoken finishes first.
  queue = [text];
  if (!speaking) next();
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
  stopSpeech();
  speaking = false;
  pieceTimers.forEach(clearTimeout);
  showCaption(null);
}
