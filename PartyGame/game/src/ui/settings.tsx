import { useState } from 'react';
import { GAME_BY_ID } from '../../shared/games';
import type { Snapshot } from '../../shared/types';
import { getNet } from '../net';

export function SettingsPanel({ snap, compact = false }: { snap: Snapshot; compact?: boolean }) {
  const [more, setMore] = useState(false);
  const meta = GAME_BY_ID[snap.gameId];
  const set = (key: string, value: unknown) => void getNet().host('setSettings', { [key]: value });
  const defs = meta.settings.filter((s) => !s.internal && (more || !s.advanced));
  return (
    <div className={`settings ${compact ? 'compact' : ''}`}>
      {snap.gameId === 'seektopia' && <HiderPicker snap={snap} />}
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

/** Seektopia: everyone hides, a few at random, or the people tapped here, in that order. */
function HiderPicker({ snap }: { snap: Snapshot }) {
  const picks = snap.hiders ?? [], count = snap.settings.hiderCount ?? 'auto', n = snap.players.length;
  const pick = (ids: string[]) => void getNet().host('setHiders', { ids }).catch(() => {});
  const choose = (value: unknown) => { if (picks.length) pick([]); void getNet().host('setSettings', { hiderCount: value }).catch(() => {}); };
  const everyone = count === 'all' || (count === 'auto' && n <= 6);
  return (
    <div className="setting hider-pick">
      <span>Who hides</span>
      <div className="set-row" role="group" aria-label="How many hide">
        <button className={`mode-chip ${!picks.length && everyone ? 'on' : ''}`} onClick={() => choose('all')}>Everyone</button>
        {[1, 2, 3, 4].filter((k) => k < Math.max(n, 3)).map((k) => (
          <button key={k} className={`mode-chip ${!picks.length && !everyone && (count === 'auto' ? 4 : count) === k ? 'on' : ''}`} onClick={() => choose(k)}>{k} at random</button>
        ))}
      </div>
      {n > 0 && (
        <div className="set-row" role="group" aria-label="Pick who hides">
          {snap.players.map((p) => {
            const at = picks.indexOf(p.id);
            return (
              <button key={p.id} aria-pressed={at >= 0} className={`mode-chip ${at >= 0 ? 'on' : ''}`} onClick={() => pick(at >= 0 ? picks.filter((id) => id !== p.id) : [...picks, p.id])}>
                {at >= 0 && <b>{at + 1}. </b>}{p.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const RULES_LABEL = { first: 'First time only', always: 'Every time', never: 'Never' } as const;
/** Content, units, timers and the rules screen. */
export function PlayOptions({ snap }: { snap: Snapshot }) {
  const set = (data: Record<string, unknown>) => void getNet().host('setGlobal', data);
  return (
    <>
      <label className="setting">
        <span>Content</span>
        <select value={snap.global.rating} onChange={(e) => set({ rating: e.target.value })}>
          <option value="family">Family friendly</option>
          <option value="mature">Mixed (some 18+)</option>
          <option value="adult">18+ only</option>
        </select>
      </label>
      <label className="setting">
        <span>Show rules</span>
        <select value={snap.global.rules ?? 'first'} onChange={(e) => set({ rules: e.target.value })}>
          {(['first', 'always', 'never'] as const).map((r) => <option key={r} value={r}>{RULES_LABEL[r]}</option>)}
        </select>
      </label>
      <label className="setting">
        <span>Units</span>
        <select value={snap.global.units ?? 'imperial'} onChange={(e) => set({ units: e.target.value })}>
          <option value="imperial">Imperial (miles, °F)</option>
          <option value="metric">Metric (km, °C)</option>
        </select>
      </label>
      <label className="setting">
        <span title="Multiplies timed phases that support extra time, after game pace is applied">Timer multiplier</span>
        <select value={snap.global.timerScale} onChange={(e) => set({ timerScale: Number(e.target.value) })}>
          <option value={1}>Normal timers</option>
          <option value={1.5}>1.5× longer</option>
          <option value={2}>2× longer</option>
        </select>
      </label>
    </>
  );
}
/** True when the bot settings have anything to act on. */
export const hasBotOptions = (snap: Snapshot) => !!snap.botsAllowed || snap.players.some((p) => p.bot);
export function BotOptions({ snap }: { snap: Snapshot }) {
  const set = (data: Record<string, unknown>) => void getNet().host('setGlobal', data);
  if (!hasBotOptions(snap)) return null;
  return (
    <>
      {snap.botsAllowed && !snap.dev && (
        <div className="setting">
          <span>Add bots</span>
          <span>
            <button className="btn small ghost" onClick={() => void getNet().request('dev', { cmd: 'bots', n: 1 })}>+1 bot</button>{' '}
            <button className="btn small ghost" onClick={() => void getNet().request('dev', { cmd: 'bots', n: 3 })}>+3 bots</button>
          </span>
        </div>
      )}
      <label className="setting">
        <span>Skill</span>
        <select value={snap.global.botSkill ?? 'smart'} onChange={(e) => set({ botSkill: e.target.value })}>
          <option value="smart">Smart (plays to win)</option>
          <option value="dumb">Dumb (fills a seat)</option>
        </select>
      </label>
      {snap.players.some((p) => p.bot) && (
        <label className="setting">
          <span>Speed</span>
          <select value={snap.global.botSpeed ?? 'normal'} onChange={(e) => set({ botSpeed: e.target.value })}>
            <option value="slow">Slow (easy to follow)</option>
            <option value="normal">Normal</option>
            <option value="fast">Fast</option>
          </select>
        </label>
      )}
    </>
  );
}
/** The room-wide options as one block, for the VIP's phone. The TV splits them into its own columns. */
export function GlobalOptions({ snap }: { snap: Snapshot }) {
  return (
    <div className="settings">
      <PlayOptions snap={snap} />
      <BotOptions snap={snap} />
    </div>
  );
}

/** TV only. The host's password opens a group profile: everyone in the room then saves stats by name, no passwords on phones. */
export function GroupProfile({ name }: { name: string | null }) {
  const [pwd, setPwd] = useState('');
  const [label, setLabel] = useState('');
  const [making, setMaking] = useState(false);
  const [changing, setChanging] = useState(false);
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const go = async (data: Record<string, unknown>) => {
    setErr(null);
    setOk(null);
    try {
      await getNet().host(data.out ? 'groupSignOut' : data.change ? 'groupPassword' : 'groupSignIn', data);
      if (data.change) setOk('Password changed.');
      setPwd('');
      setLabel('');
      setMaking(false);
      setChanging(false);
      setShow(false);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const pwdInput = (placeholder: string, auto: string) => (
    <>
      <input type={show ? 'text' : 'password'} value={pwd} onChange={(e) => setPwd(e.target.value.slice(0, 128))} placeholder={placeholder} autoComplete={auto} />
      <button type="button" className="btn small ghost" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
    </>
  );
  if (name)
    return (
      <form className="setting group-form" onSubmit={(e) => (e.preventDefault(), void go({ change: true, password: pwd }))}>
        <span>Saving stats for</span>
        <span>
          <b>{name}</b>{' '}
          {changing ? (
            <>
              {pwdInput('New password', 'new-password')}
              <button className="btn small" disabled={pwd.length < 4}>Save</button>
              <button type="button" className="btn small ghost" onClick={() => (setChanging(false), setPwd(''), setErr(null))}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" className="btn small ghost" onClick={() => (setChanging(true), setOk(null))}>Change password</button>
              <button type="button" className="btn small ghost" onClick={() => void go({ out: true })}>Sign out</button>
            </>
          )}
          {err && <small className="error">{err}</small>}
          {ok && <small>{ok}</small>}
        </span>
      </form>
    );
  return (
    <form className="setting group-form" onSubmit={(e) => (e.preventDefault(), void go({ password: pwd, create: making, name: label }))}>
      <span title="Everyone in the room saves stats and achievements by name under this group. Without one, each phone keeps its own.">Group profile</span>
      <span>
        {making && <input value={label} onChange={(e) => setLabel(e.target.value.slice(0, 30))} placeholder="Group name" maxLength={30} />}
        {pwdInput(making ? 'New password' : 'Host password', making ? 'new-password' : 'current-password')}
        <button className="btn small" disabled={!pwd}>{making ? 'Create' : 'Open'}</button>{' '}
        <button type="button" className="btn small ghost" onClick={() => (setMaking(!making), setErr(null))}>{making ? 'Cancel' : 'New group'}</button>
        {err && <small className="error">{err}</small>}
      </span>
    </form>
  );
}
