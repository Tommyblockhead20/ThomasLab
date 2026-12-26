// Player characters for the rest of the app: a live one (<Character>) and still pictures for places that draw many of
// them or draw on a canvas (useCharacterPic, characterPic). three.js is only fetched once something asks for a character;
// until then, or on a device without WebGL, everything falls back to the player's emoji.
import { useEffect, useReducer, useRef } from 'react';
import type { PlayerInfo } from '../../shared/types';
import type { CharacterStudio, Mood, Rig } from './character-models';

type Who = Pick<PlayerInfo, 'avatar' | 'color' | 'look'>;
interface Kit { build: (typeof import('./character-models'))['buildCharacter']; studio: CharacterStudio }
let kit: Kit | null = null;
let loading: Promise<Kit | null> | null = null;
export function loadCharacters(): Promise<Kit | null> {
  return (loading ??= import('./character-models')
    .then((m) => (kit = { build: m.buildCharacter, studio: new m.CharacterStudio() }))
    .catch((e) => {
      console.warn('3D characters are unavailable; using emoji.', e);
      return null;
    }));
}
const keyOf = (p: Who) => `${p.avatar}|${p.color}|${(p.look ?? []).join()}`;
const calm = () => document.documentElement.classList.contains('calm');
/** Re-renders once the models are in. */
function useKit() {
  const [, again] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    let live = true;
    if (!kit) void loadCharacters().then((k) => k && live && again());
    return () => void (live = false);
  }, []);
  return kit;
}

// ---------- still pictures ----------
const PIC = 256;
const pics = new Map<string, HTMLCanvasElement>();
/** Moments to photograph for each mood; cheering has an up and a down. */
const MOMENTS: Record<Mood, number[]> = { idle: [0.6], cheer: [0.285, 0.571], sad: [0.4], walk: [0.17, 0.52], wave: [0.16, 0.47], clap: [0, 0.17], dance: [0.24, 0.72], think: [0.6], shock: [0.1] };
/** A picture of this player's character, or null while the models load (ask again later). */
export function characterPic(p: Who | undefined, mood: Mood = 'idle', frame = 0, face = false): HTMLCanvasElement | null {
  if (!p) return null;
  if (!kit) {
    void loadCharacters();
    return null;
  }
  const base = `${keyOf(p)}|${mood}|${face ? 'face' : ''}`;
  const key = base + (frame % MOMENTS[mood].length);
  const hit = pics.get(key);
  if (hit) return hit;
  // A long night of outfit changes shouldn't pile up pictures.
  if (pics.size > 160) pics.clear();
  const rig = kit.build(p);
  MOMENTS[mood].forEach((t, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = PIC;
    rig.pose(t, mood);
    kit!.studio.shoot(rig, cv.getContext('2d')!, PIC, -0.25, face);
    pics.set(base + i, cv);
  });
  return pics.get(key)!;
}
const urls = new WeakMap<HTMLCanvasElement, string>();
/** The same picture as an address for <img> or SVG <image>. Null until it is ready. */
export function useCharacterPic(p: Who | undefined, mood: Mood = 'idle', face = false, frame = 0): string | null {
  useKit();
  const memo = useRef({ key: '', url: '' });
  if (!p) return null;
  const key = keyOf(p) + mood + face + frame;
  if (memo.current.key !== key) {
    const cv = characterPic(p, mood, frame, face);
    if (!cv) return null;
    let url = urls.get(cv);
    if (!url) urls.set(cv, (url = cv.toDataURL()));
    memo.current = { key, url };
  }
  return memo.current.url;
}

// ---------- live characters ----------
interface Stage { ctx: CanvasRenderingContext2D; px: number; rig: Rig; mood: Mood; spin: boolean; t0: number }
const stages = new Set<Stage>();
let raf = 0,
  last = 0;
function loop(now: number) {
  raf = stages.size ? requestAnimationFrame(loop) : 0;
  // 30 a second is plenty, and leaves the TV room for everything else.
  if (now - last < 30) return;
  last = now;
  const still = calm();
  for (const s of stages) {
    const t = still ? 0.6 : (now - s.t0) / 1000;
    try {
      s.rig.pose(t, still ? 'idle' : s.mood);
      kit!.studio.shoot(s.rig, s.ctx, s.px, still ? -0.25 : s.spin ? t * 0.8 : Math.sin(t * 0.7) * 0.4);
    } catch (e) {
      // One that won't draw keeps its last picture; the others carry on.
      stages.delete(s);
      console.warn('A character could not be drawn.', e);
    }
  }
}

/** A player's character, moving. `size` is in CSS pixels; `spin` turns it all the way round. */
export function Character({ p, size = 96, mood = 'idle', spin = false }: { p: Who | undefined; size?: number; mood?: Mood; spin?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const t0 = useRef(performance.now() - Math.random() * 5000);
  const stage = useRef<Stage | null>(null);
  const ready = !!useKit();
  const key = p ? keyOf(p) : '';
  const px = Math.round(size * Math.min(2, window.devicePixelRatio || 1));
  useEffect(() => {
    if (!kit || !p || !ref.current) return;
    const s: Stage = { ctx: ref.current.getContext('2d')!, px, rig: kit.build(p), mood, spin, t0: t0.current };
    stage.current = s;
    stages.add(s);
    raf ||= requestAnimationFrame(loop);
    return () => void stages.delete(s);
    // Avatar, colour and outfit are all in `key`; mood and spin change below without a rebuild.
  }, [ready, key, px]);
  useEffect(() => {
    if (stage.current) Object.assign(stage.current, { mood, spin });
  }, [mood, spin]);
  if (!p) return null;
  return (
    <span className="character" style={{ width: size, height: size }} aria-hidden>
      {ready ? <canvas ref={ref} width={px} height={px} /> : <i style={{ fontSize: size * 0.4, background: p.color }}>{p.avatar}</i>}
    </span>
  );
}
