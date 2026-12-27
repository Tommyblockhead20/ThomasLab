// The players' characters on a 3D stage, with a label for each. Falls back to `flat` until 3D is ready, without WebGL, or
// when Graphics is set to Classic.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlayerInfo } from '../../shared/types';
import { useClassic } from './graphics';
import { runLoop } from './health';
import { keepApart } from './tags';
import type { Guest, Party } from './three/party';

type Kit = typeof import('./three/party');
let kit: Kit | null = null, asked: Promise<Kit | null> | null = null;
const load = () => (asked ??= import('./three/party').then((m) => (kit = m)).catch((e) => (console.warn('The 3D stage is unavailable.', e), null)));

export function PartyStage({ guests, mode, accent = '#ffd166', label, flat, className = '' }: { guests: Guest[]; mode: 'lobby' | 'podium' | 'cast'; accent?: string; label: (p: PlayerInfo) => ReactNode; flat: ReactNode; className?: string }) {
  const classic = useClassic();
  const [ready, setReady] = useState(!!kit), [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null), party = useRef<Party | null>(null), live = useRef(guests);
  live.current = guests;
  useEffect(() => {
    if (!classic && !ready) void load().then((k) => (k ? setReady(true) : setFailed(true)));
  }, [classic, ready]);
  const on = ready && !classic && !failed;
  useEffect(() => {
    if (!on || !host.current) return;
    let last = performance.now(), spread = 0;
    const el = host.current;
    try {
      party.current = new kit!.Party(el, mode, accent);
      party.current.set(live.current);
    } catch (e) {
      console.warn('The 3D stage could not start.', e);
      setFailed(true);
      return;
    }
    const tick = (now: number) => {
      const p = party.current;
      if (!p) return;
      // Background company needn't be silky; the game needs the time more.
      if (mode === 'cast' && now - last < 30) return;
      p.draw(Math.min(0.1, (now - last) / 1000), document.documentElement.classList.contains('calm'));
      last = now;
      const apart = now - spread > 250, placed: { el: HTMLElement; x: number; y: number }[] = [];
      if (apart) spread = now;
      for (const tag of el.querySelectorAll<HTMLElement>('[data-guest]')) {
        const s = p.spot(tag.dataset.guest!);
        tag.style.opacity = s?.on ? '1' : '0';
        if (s) tag.style.transform = `translate(-50%, 0) translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
        if (s?.on && apart) placed.push({ el: tag, x: s.x, y: s.y });
      }
      if (apart) keepApart(placed);
    };
    const stop = runLoop(`${mode} stage`, tick, () => setFailed(true));
    return () => { stop(); party.current?.dispose(); party.current = null; };
  }, [on, mode, accent]);
  const key = guests.map((g) => `${g.p.id}${g.p.avatar}${g.p.color}${(g.p.look ?? []).join()}${g.p.connected}${g.rank ?? ''}${g.mood ?? ''}`).join('|');
  useEffect(() => party.current?.set(live.current), [key]);
  if (!on) return <>{flat}</>;
  return (
    <div className={`party-stage ps-${mode} ${className}`} ref={host}>
      {guests.map(({ p }) => <div key={p.id} data-guest={p.id} className="party-tag">{label(p)}</div>)}
    </div>
  );
}
