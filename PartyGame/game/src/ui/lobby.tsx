// Lobby pieces the TV and the VIP's phone share.
import { useState } from 'react';
import { currentPace, type GAMES } from '../../shared/games';
import type { Snapshot } from '../../shared/types';
import { getNet } from '../net';

const NO_PICK: Snapshot['pick'] = { votes: {}, vetoes: {}, myVote: null, myVeto: null, playlist: [] };
/** Tolerates a server that predates voting. */
export const pickOf = (snap: Snapshot) => snap.pick ?? NO_PICK;

/** Votes and vetoes on a poster. */
export function PickBadges({ snap: s, id }: { snap: Snapshot; id: string }) {
  const snap = { pick: pickOf(s) };
  const v = snap.pick.votes[id as keyof typeof snap.pick.votes] ?? 0;
  const x = snap.pick.vetoes[id as keyof typeof snap.pick.vetoes] ?? 0;
  const at = snap.pick.playlist.indexOf(id as (typeof snap.pick.playlist)[number]);
  if (!v && !x && at < 0) return null;
  return (
    <span className="pick-badges">
      {v > 0 && <span className="pb-vote">🗳 {v}</span>}
      {x > 0 && <span className="pb-veto">👎 {x}</span>}
      {at > 0 && <span className="pb-list">#{at + 1}</span>}
    </span>
  );
}

export function NextUp({ snap, withPace }: { snap: Snapshot; withPace?: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  const run = (cmd: 'pickNext' | 'playlist' | 'setPace', data: unknown) =>
    getNet()
      .host(cmd, data)
      .then(() => setErr(null))
      .catch((e) => setErr(e.message));
  const pick = pickOf(snap);
  const votes = Object.values(pick.votes).reduce((a, b) => a + (b ?? 0), 0);
  const vetoes = Object.values(pick.vetoes).reduce((a, b) => a + (b ?? 0), 0);
  const list = pick.playlist;
  const pace = currentPace(snap.gameId, snap.settings);
  return (
    <div className="next-up">
      {withPace && (
        <div className="next-row" role="radiogroup" aria-label="Pace for every game">
          <span className="next-label">Pace</span>
          {(['fast', 'normal', 'slow'] as const).map((p) => (
            <button key={p} role="radio" aria-checked={pace === p} className={`mode-chip ${pace === p ? 'on' : ''}`} onClick={() => run('setPace', { pace: p })}>
              {p === 'fast' ? 'Fast' : p === 'normal' ? 'Normal' : 'Relaxed'}
            </button>
          ))}
          {pace === null && <small className="next-note">custom</small>}
        </div>
      )}
      <div className="next-row">
        <span className="next-label">What's next?</span>
        <button className="mode-chip" disabled={!votes} title="The game with the most votes (ties broken at random)" onClick={() => run('pickNext', { how: 'top' })}>
          Top vote
        </button>
        <button className="mode-chip" disabled={!votes} title="Random, but each vote is a raffle ticket" onClick={() => run('pickNext', { how: 'weighted' })}>
          Weighted
        </button>
        <button className="mode-chip" title="Any game that fits the group and isn't vetoed" onClick={() => run('pickNext', { how: 'random' })}>
          Random
        </button>
        <button className={`mode-chip ${list.length ? 'on' : ''}`} onClick={() => run('playlist', { on: !list.length })}>
          {list.length ? `Playlist · ${list.length} left · Stop` : 'Play every game once'}
        </button>
      </div>
      {votes || vetoes ? (
        <small className="next-note">
          {votes} vote{votes === 1 ? '' : 's'}, {vetoes} veto{vetoes === 1 ? '' : 'es'}. Vetoed games are never picked.
        </small>
      ) : null}
      {err && <p className="error">{err}</p>}
    </div>
  );
}

/** One-tap mode chips for games with a Mode setting, so switching never needs the settings sheet. */
export function ModeSwitch({ meta, settings }: { meta: (typeof GAMES)[number]; settings: Record<string, unknown> }) {
  const def = meta.settings.find((d) => d.key === 'mode');
  if (!def) return null;
  return (
    <div className="mode-switch" role="radiogroup" aria-label="Mode">
      {def.options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={settings.mode === o.value}
          className={`mode-chip ${settings.mode === o.value ? 'on' : ''}`}
          onClick={() => void getNet().host('setSettings', { mode: o.value })}
        >
          {o.label.split(/[:(]/)[0].trim()}
        </button>
      ))}
    </div>
  );
}
