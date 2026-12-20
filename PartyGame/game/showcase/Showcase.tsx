// Offline showcase: replays a recorded bot game of each title through the real TV screen.
import { useEffect, useRef, useState } from 'react';
import { GAMES } from '../shared/games';
import type { Snapshot } from '../shared/types';
import { HostApp } from '../src/screens/HostApp';
import { PhoneRoom } from '../src/screens/PhoneApp';
import { drawingStore, getNet, hostCommands } from './mock-net';

type Ev = { t: number; kind: 'snap' | 'phone' | 'sfx' | 'narrate' | 'draw'; data: any };
type Mode = 'tv' | 'both' | 'phone';
const PHONE_W = 390;
const MAX_GAP = 4000; // long waits in the recording are cut to this
const MIN_SCENE = 4000; // and no screen flashes by faster than this
const VIRTUAL_W = 1280;

const sceneKey = (s: Snapshot) => {
  const v: any = s.view ?? {};
  return [s.stage, v.phase, v.round, v.step, v.turn, v.index, v.q?.id, v.event].join('|');
};

function prepare(raw: Ev[]) {
  let prev = 0;
  let t = 0;
  let key = '';
  let sceneStart = 0;
  let playing = false; // a scene the TV animates on its own (a Botched race): keep its real length
  const evs = raw.map((e) => {
    const gap = e.t - prev;
    t += playing ? gap : Math.min(gap, MAX_GAP);
    prev = e.t;
    if (e.kind === 'snap') {
      const k = sceneKey(e.data);
      if (k !== key) {
        // every screen stays up at least MIN_SCENE, even when the bots raced through it
        if (key && t - sceneStart < MIN_SCENE) t = sceneStart + MIN_SCENE;
        sceneStart = t;
        key = k;
        playing = !!(e.data.view as any)?.sim;
      }
    }
    return { ...e, t };
  });
  const scenes: number[] = [];
  key = '';
  evs.forEach((e, i) => {
    if (e.kind !== 'snap') return;
    const k = sceneKey(e.data);
    if (k !== key) scenes.push(i);
    key = k;
  });
  return { evs, scenes, end: t };
}

export function Showcase() {
  const [gi, setGi] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [scene, setScene] = useState({ at: 0, of: 0 });
  const [err, setErr] = useState<string | null>(null);
  const [fit, setFit] = useState(() => innerWidth < 1000);
  const [zoom, setZoom] = useState(1);
  // follow one player's phone next to the TV (recordings made before phones were captured have none)
  const [mode, setMode] = useState<Mode>(() => (innerWidth >= 1200 ? 'both' : 'tv'));
  const [phone, setPhone] = useState<Snapshot | null>(null);
  const [hasPhone, setHasPhone] = useState(false);
  const showTv = mode !== 'phone' || !hasPhone;
  const showPhone = mode !== 'tv' && hasPhone;
  const st = useRef({ evs: [] as Ev[], scenes: [] as number[], i: 0, head: 0, end: 0, playing: true, speed: 1, doneAt: 0 });
  st.current.playing = playing;
  st.current.speed = speed;

  // fit a 1280-wide TV into small screens
  useEffect(() => {
    const on = () => setZoom(fit ? Math.min(1, (innerWidth - (showPhone ? PHONE_W + 16 : 0)) / VIRTUAL_W) : 1);
    on();
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, [fit, showPhone]);

  const apply = (e: Ev, quiet: boolean) => {
    const net = getNet();
    if (e.kind === 'phone') setPhone({ ...e.data, dev: false, paused: false, canHost: false });
    else if (e.kind === 'snap') net.set({ snap: { ...e.data, dev: false, paused: false }, skew: e.data.serverNow - Date.now() });
    else if (!quiet && e.kind === 'sfx') net.onSfx(e.data);
    else if (!quiet && e.kind === 'narrate') net.onNarrate(e.data);
  };

  const jump = (toIdx: number) => {
    const s = st.current;
    toIdx = Math.max(0, Math.min(s.evs.length - 1, toIdx));
    let lastSnap = -1;
    let lastPhone = -1;
    for (let k = 0; k <= toIdx; k++) {
      if (s.evs[k].kind === 'snap') lastSnap = k;
      else if (s.evs[k].kind === 'phone') lastPhone = k;
    }
    // the phone's own update for this scene usually lands a moment after the TV's
    for (let k = toIdx + 1; k < s.evs.length && s.evs[k].t - s.evs[toIdx].t < 2500 && s.evs[k].kind !== 'snap'; k++) if (s.evs[k].kind === 'phone') lastPhone = k;
    if (lastSnap >= 0) apply(s.evs[lastSnap], true);
    setPhone(lastPhone >= 0 ? { ...s.evs[lastPhone].data, dev: false, paused: false, canHost: false } : null);
    s.i = toIdx + 1;
    s.head = s.evs[toIdx].t;
    s.doneAt = 0;
  };

  const sceneOf = (i: number) => {
    const sc = st.current.scenes;
    let n = 0;
    while (n + 1 < sc.length && sc[n + 1] < i) n++;
    return n;
  };
  const nextScene = () => {
    const s = st.current;
    const n = sceneOf(s.i);
    if (n + 1 < s.scenes.length) jump(s.scenes[n + 1]);
    else setGi((g) => (g + 1) % GAMES.length);
  };
  const prevScene = () => {
    const s = st.current;
    const n = sceneOf(s.i);
    jump(s.scenes[Math.max(0, n - 1)] ?? 0);
  };

  hostCommands.on = (cmd) => {
    if (cmd === 'advance' || cmd === 'skip') nextScene();
    else if (cmd === 'pause') setPlaying(false);
    else if (cmd === 'resume') setPlaying(true);
    else if (cmd === 'restart' || cmd === 'lobby') jump(0);
    else if (cmd === 'selectGame') {
      /* picking in the lobby does nothing in a replay */
    }
  };

  // load a game
  useEffect(() => {
    let dead = false;
    const id = GAMES[gi].id;
    setErr(null);
    fetch(`./data/${id}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`No recording for ${GAMES[gi].title}.`);
        return r.json();
      })
      .then((raw: Ev[]) => {
        if (dead) return;
        const p = prepare(raw);
        drawingStore.clear();
        setHasPhone(p.evs.some((e) => e.kind === 'phone'));
        for (const e of p.evs) if (e.kind === 'draw') drawingStore.set(e.data.id, e.data.d);
        Object.assign(st.current, { evs: p.evs, scenes: p.scenes, end: p.end, i: 0, head: 0, doneAt: 0 });
        // skip the empty lobby: start a moment before the game starts
        const firstPlay = p.evs.findIndex((e) => e.kind === 'snap' && e.data.stage === 'playing');
        jump(Math.max(0, firstPlay - 1));
        setScene({ at: 0, of: p.scenes.length });
      })
      .catch((e) => !dead && setErr(e.message));
    return () => {
      dead = true;
    };
  }, [gi]);

  // playback clock
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = st.current;
      const dt = Math.min(250, now - last);
      last = now;
      if (s.playing && s.evs.length) {
        s.head += dt * s.speed;
        while (s.i < s.evs.length && s.evs[s.i].t <= s.head) apply(s.evs[s.i++], false);
        if (s.i >= s.evs.length) {
          s.doneAt ||= now;
          if (now - s.doneAt > 6000) {
            s.doneAt = 0;
            s.evs = [];
            setGi((g) => (g + 1) % GAMES.length);
          }
        }
      }
      const at = sceneOf(s.i);
      setScene((o) => (o.at === at && o.of === s.scenes.length ? o : { at, of: s.scenes.length }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextScene();
      else if (e.key === 'ArrowLeft') prevScene();
      else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  });

  const g = GAMES[gi];
  return (
    <>
      <div className="sc-bar">
        <div className="sc-games" role="tablist" aria-label="Games">
          {GAMES.map((m, i) => (
            <button key={m.id} role="tab" aria-selected={i === gi} className={`sc-game pick-${m.id} ${i === gi ? 'on' : ''}`} style={{ background: `linear-gradient(135deg, ${m.palette.bg}, ${m.palette.bg2})`, color: m.palette.ink }} onClick={() => setGi(i)}>
              <span>{m.icon}</span>
              <b>{m.title}</b>
            </button>
          ))}
        </div>
        <div className="sc-ctl">
          <button onClick={prevScene} aria-label="Previous scene">⏮</button>
          <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? '⏸' : '▶'}
          </button>
          <button onClick={nextScene} aria-label="Next scene">⏭</button>
          <button onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)} aria-label="Speed">
            {speed}×
          </button>
          <button onClick={() => setMode(mode === 'tv' ? 'both' : mode === 'both' ? 'phone' : 'tv')} aria-label="Switch between TV, TV and phone, and phone only" title="Follow one player's phone" disabled={!hasPhone}>
            {!hasPhone ? '📺' : mode === 'tv' ? '📺' : mode === 'both' ? '📺+📱' : '📱'}
          </button>
          <button onClick={() => setFit(!fit)} aria-label="Toggle fit to screen">
            {fit ? 'Fit' : '1:1'}
          </button>
          <span className="sc-pos">
            {g.title} · scene {Math.min(scene.at + 1, scene.of)}/{scene.of}
          </span>
        </div>
      </div>
      {err ? (
        <div className="center-page">
          <p>{err}</p>
        </div>
      ) : (
        <div className={`sc-body ${showPhone ? 'with-phone' : ''} ${showTv ? '' : 'phone-only'}`}>
          {showTv && (
            <div className="sc-frame" style={{ zoom, width: zoom < 1 ? VIRTUAL_W : undefined, ['--z' as any]: zoom }}>
              <HostApp />
            </div>
          )}
          {showPhone && (
            <aside className="sc-phone" aria-label="One player's phone">
              <div className="sc-phone-cap">📱 Following one player’s phone (the computer plays it)</div>
              <div className="sc-phone-screen">{phone?.you ? <PhoneRoom snap={phone} connected /> : <div className="center-page"><p>Waiting to join…</p></div>}</div>
            </aside>
          )}
        </div>
      )}
    </>
  );
}
