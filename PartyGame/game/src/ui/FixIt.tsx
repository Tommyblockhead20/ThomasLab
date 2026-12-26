// The Fix it panel on the TV, and everything that opens it: its button, a phone, or a screen that notices it is blank or stuck.
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Snapshot } from '../../shared/types';
import { getNet, report, serverNow } from '../net';
import { Modal } from './common';
import { graphics, useClassic } from './graphics';
import { drawing, graphicsChip, hasContent, note, recent, speed } from './health';

export type Fix = 'redraw' | 'simple' | 'full' | 'reload';
const fixes = new Set<() => void>();
export function doFix(f: Fix) {
  note(`fix used: ${f}`);
  if (f === 'reload') return location.reload();
  if (f === 'simple') { graphics.setClassic(true); graphics.setSafe(false); }
  if (f === 'full') { graphics.setSafe(false); graphics.setClassic(false); }
  fixes.forEach((go) => go());
}

const openers = new Set<() => void>();
/** Brings up the panel, from wherever trouble was noticed. The strip along the bottom owns it, so there is only ever one. */
export const openFixIt = () => openers.forEach((f) => f());
export const onFixIt = (f: () => void) => { openers.add(f); return () => void openers.delete(f); };

/** Counts up each time the game's screen should be built again from nothing. */
export function useRedraw() {
  const [n, setN] = useState(0), go = useRef(() => setN((x) => x + 1)).current;
  useEffect(() => { fixes.add(go); return () => void fixes.delete(go); }, [go]);
  return [n, go] as const;
}

/**
 * Watches the game's part of the screen. Nothing on it for a few seconds: draw it again, and if that doesn't help, say so. A clock that ran
 * out a while ago with nothing happening counts as trouble too.
 */
export function useTrouble(snap: Snapshot, main: RefObject<HTMLElement | null>, redraw: () => void): 'blank' | 'stuck' | null {
  const [bad, setBad] = useState<'blank' | 'stuck' | null>(null), live = useRef(snap), seen = useRef({ at: '', tries: 0, empty: 0 });
  live.current = snap;
  useEffect(() => {
    const t = setInterval(() => {
      const s = live.current, at = `${s.gameSeq}|${s.view?.phase}|${s.timer?.endsAt ?? ''}`, k = seen.current;
      if (k.at !== at) { Object.assign(k, { at, tries: 0, empty: 0 }); setBad(null); }
      if (s.stage !== 'playing' || s.paused || document.visibilityState !== 'visible' || !getNet().state.connected || !main.current) return;
      if (s.timer && s.timer.remaining == null && serverNow() - s.timer.endsAt > 7000) {
        report('the clock ran out and nothing happened', s.view?.phase);
        return setBad('stuck');
      }
      // Its own message counts as content, so once it is up it stays until the next screen.
      if (k.tries > 1) return;
      // The curtain and the slide between screens take a moment.
      if (hasContent(main.current)) return void (k.empty = 0);
      if (++k.empty < 5) return;
      k.empty = 0;
      report(`blank screen in ${s.gameId} ${s.view?.phase}`, drawing().join(', ') || 'nothing was being drawn');
      if (++k.tries < 2) redraw(); else setBad('blank');
    }, 1000);
    return () => clearInterval(t);
  }, []);
  return bad;
}

/** In place of a screen that won't draw. The game itself is still running, so the clock and the phones carry on. */
export function Broken({ again }: { again: () => void }) {
  return (
    <div className="fix-card">
      <h1>The picture broke. The game didn’t.</h1>
      <div className="fix-row">
        <button className="btn big" onClick={again}>Draw it again</button>
        <button className="btn big" onClick={() => void getNet().host('advance').catch(() => {})}>Skip ahead</button>
        <button className="btn big ghost" onClick={openFixIt}>More fixes</button>
      </div>
    </div>
  );
}

type Step = Fix | 'skip' | 'lobby';
const TRY: { fix: Step; icon: string; label: string; when?: (classic: boolean, playing: boolean) => boolean }[] = [
  { fix: 'redraw', icon: '🖌️', label: 'Draw this screen again', when: (_, playing) => playing },
  { fix: 'simple', icon: '✏️', label: 'Use simple graphics', when: (classic) => !classic },
  { fix: 'full', icon: '🧊', label: 'Back to 3D', when: (classic) => classic },
  { fix: 'skip', icon: '⏭️', label: 'Skip ahead', when: (_, playing) => playing },
  { fix: 'reload', icon: '🔄', label: 'Restart this screen' },
  { fix: 'lobby', icon: '🚪', label: 'Give up on this game', when: (_, playing) => playing },
];
export function FixIt({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const classic = useClassic(), [fps, setFps] = useState(speed), [saved, setSaved] = useState(''), wasPaused = useRef(snap.paused), playing = snap.stage === 'playing';
  const net = getNet(), chip = graphicsChip(), weak = /swiftshader|basic render|llvmpipe|software|no 3D/i.test(chip);
  useEffect(() => { const t = setInterval(() => setFps(speed()), 500); return () => clearInterval(t); }, []);
  // The clock shouldn't run out while someone is looking for the right button.
  useEffect(() => { if (playing && !snap.paused) void net.host('pause').catch(() => {}); }, []);
  const back = async (then?: 'advance' | 'lobby') => {
    onClose();
    if (then !== 'lobby' && (then || !wasPaused.current) && net.state.snap?.stage === 'playing') await net.host('resume').catch(() => {});
    if (then) await net.host(then).catch(() => {});
  };
  const go = (f: Step) => (f === 'skip' ? void back('advance') : f === 'lobby' ? void back('lobby') : void back().then(() => doFix(f)));
  const away = snap.players.filter((p) => !p.connected && !p.bot);
  const checks: [boolean, string][] = [
    [net.state.connected, net.state.connected ? 'Connected to the game' : 'Not connected. Is the black window still open?'],
    [!away.length, away.length ? `Dropped off: ${away.map((p) => p.name).join(', ')}` : 'Every phone is connected'],
    [classic || !weak, classic ? 'Simple graphics' : weak ? 'No graphics chip for 3D. Use simple graphics' : 'Graphics chip works'],
    ...(fps == null ? [] : [[fps >= 20, fps >= 20 ? 'Running smoothly' : `Running slowly (${fps} pictures a second). Use simple graphics`] as [boolean, string]]),
  ];
  const save = async () => {
    const server = await net.request('screen:diagnose').catch((e: Error) => ({ unreachable: e.message }));
    const text = [`Party Pack report, ${new Date().toString()}`, `Build: ${import.meta.env.VITE_BUILD ?? 'from source'}`, `Page: ${innerWidth}x${innerHeight} at ${devicePixelRatio}x, ${navigator.userAgent}`,
      `Graphics: ${classic ? 'simple' : '3D'}, ${chip}`, `Drawing: ${drawing().join(', ') || 'nothing'}`, `Now: ${snap.stage} ${snap.gameId} ${snap.view?.phase ?? ''}`, '', 'On this screen:', ...recent(), '', 'On the server:', JSON.stringify(server, null, 1)].join('\n').slice(0, 40000);
    const r = await net.request<{ file?: string }>('screen:report', { text }).catch(() => ({ file: undefined }));
    if (r.file) return setSaved(r.file);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'party-pack-report.txt';
    a.click();
    setSaved('Your Downloads folder');
  };
  return (
    <Modal onClose={() => void back()} wide>
      <h2>Something wrong?</h2>
      <div className="fix-panel">
        <div className="fix-list">
          {TRY.filter((t) => t.when?.(classic, playing) ?? true).map((t) => <button key={t.fix} className="fix-btn" onClick={() => go(t.fix)}><i aria-hidden>{t.icon}</i>{t.label}</button>)}
        </div>
        <div className="fix-state">
          <ul>{checks.map(([ok, text]) => <li key={text} className={ok ? 'ok' : 'bad'}>{text}</li>)}</ul>
          <button className="btn small ghost" onClick={() => void save()}>{saved ? 'Report saved ✓' : 'Save a report'}</button>
          {saved && <small className="fix-file">{saved}</small>}
        </div>
      </div>
    </Modal>
  );
}

/** Nothing from the server for a while: the black window was probably closed. This page picks up by itself once it is back. */
export function Offline() {
  const [long, setLong] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLong(true), 7000); return () => clearTimeout(t); }, []);
  if (!long) return <div className="banner warn">Reconnecting to the server…</div>;
  const here = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return (
    <div className="modal-back"><div className="fix-card">
      <h1>The game’s engine stopped.</h1>
      <p>{here ? 'Start the pack again on this computer. This screen comes back on its own.' : 'Waiting for it to come back…'}</p>
      <div className="dots" aria-hidden><i /><i /><i /></div>
    </div></div>
  );
}
