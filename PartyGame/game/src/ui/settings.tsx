import { useState } from 'react';
import { GAME_BY_ID } from '../../shared/games';
import type { Snapshot } from '../../shared/types';
import { getNet } from '../net';

export function SettingsPanel({ snap, compact = false }: { snap: Snapshot; compact?: boolean }) {
  const [more, setMore] = useState(false);
  const meta = GAME_BY_ID[snap.gameId];
  const set = (key: string, value: unknown) => void getNet().host('setSettings', { [key]: value });
  const defs = meta.settings.filter((s) => more || !s.advanced);
  return (
    <div className={`settings ${compact ? 'compact' : ''}`}>
      {defs.map((s) => (
        <label key={s.key} className="setting">
          <span>{s.label}</span>
          <select
            value={JSON.stringify(snap.settings[s.key])}
            onChange={(e) => set(s.key, JSON.parse(e.target.value))}
          >
            {s.options.map((o) => (
              <option key={String(o.value)} value={JSON.stringify(o.value)}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {more && (
        <button className="btn small ghost" onClick={() => void getNet().host('resetSettings')}>
          Reset to defaults
        </button>
      )}
      {meta.settings.some((s) => s.advanced) && (
        <button className="btn small ghost" onClick={() => setMore(!more)}>
          {more ? 'Fewer options' : 'More options'}
        </button>
      )}
    </div>
  );
}

/** Room-wide options that apply to every game: content, extra time, bots. Lives in the global Settings. */
export function GlobalOptions({ snap }: { snap: Snapshot }) {
  return (
    <div className="settings">
          <label className="setting">
            <span>Content</span>
            <select value={snap.global.rating} onChange={(e) => void getNet().host('setGlobal', { rating: e.target.value })}>
              <option value="family">Family friendly</option>
              <option value="mature">Grown-ups (mild innuendo, darker jokes)</option>
            </select>
          </label>
          <label className="setting">
            <span>Extra time (accessibility)</span>
            <select value={snap.global.timerScale} onChange={(e) => void getNet().host('setGlobal', { timerScale: Number(e.target.value) })}>
              <option value={1}>Normal timers</option>
              <option value={1.5}>1.5× longer</option>
              <option value={2}>2× longer</option>
            </select>
          </label>
          {snap.players.some((p) => p.bot) && (
            <label className="setting">
              <span>Bot speed</span>
              <select value={snap.global.botSpeed ?? 'normal'} onChange={(e) => void getNet().host('setGlobal', { botSpeed: e.target.value })}>
                <option value="slow">Slow (easy to follow)</option>
                <option value="normal">Normal</option>
                <option value="fast">Fast</option>
              </select>
            </label>
          )}
          {(snap.botsAllowed || snap.players.some((p) => p.bot)) && (
            <label className="setting">
              <span>Bot skill</span>
              <select value={snap.global.botSkill ?? 'smart'} onChange={(e) => void getNet().host('setGlobal', { botSkill: e.target.value })}>
                <option value="smart">Smart (plays to win, a bit below average)</option>
                <option value="dumb">Dumb (just fills a seat)</option>
              </select>
            </label>
          )}
          {snap.botsAllowed && !snap.dev && (
            <div className="setting">
              <span>Bots</span>
              <span>
                <button className="btn small ghost" onClick={() => void getNet().request('dev', { cmd: 'bots', n: 1 })}>+1 bot</button>{' '}
                <button className="btn small ghost" onClick={() => void getNet().request('dev', { cmd: 'bots', n: 3 })}>+3 bots</button>
              </span>
            </div>
          )}
    </div>
  );
}
