// The presentation screen: lobby, game stage, results and host controls.
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { currentPace, GAMES, GAME_BY_ID, timeLabel, roundsLabel } from '../../shared/games';
import type { Snapshot } from '../../shared/types';
import { clearHost, getNet, loadHost, saveHost, useNet } from '../net';
import { audioPrefs, narrate, playSfx, skipNarration, unlockAudio } from '../audio';
import { Avatar, Modal, Presenter, ResultsView, Timer } from '../ui/common';
import { CLIENT_GAMES } from '../games';
import { GlobalOptions, SettingsPanel } from '../ui/settings';
import { PackLogo } from '../ui/PackLogo';
import { Backdrop, FxLayer, callout, phaseKey, sfxVisual, useSceneChange } from '../ui/fx';

export function joinUrl(code: string, lanHost?: string) {
  const server = new URLSearchParams(location.search).get('server');
  const url = new URL(location.pathname, location.origin);
  if (lanHost) url.hostname = lanHost;
  url.searchParams.set('room', code);
  if (server) url.searchParams.set('server', server);
  return url.href;
}

function useAudioPrefs() {
  const [, force] = useState(0);
  useEffect(() => {
    const off = audioPrefs.subscribe(() => force((x) => x + 1));
    return () => {
      off();
    };
  }, []);
  return audioPrefs;
}

const NARRATOR_LABEL = { both: 'Voice & captions', voice: 'Voice', captions: 'Captions', skip: 'Skip narrator' } as const;

export function HostApp() {
  const { snap, connected, error, kicked, kickReason } = useNet();
  const [hostError, setHostError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const curGame = useRef<any>('lobby');
  // The TV's volume and mute are the room's: push them so every phone follows (debounced while dragging).
  const roomSound = useRef('');
  const hasSnap = !!snap;
  useEffect(() => {
    if (!hasSnap) return;
    let t: number | undefined;
    const push = () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        const key = `${audioPrefs.volume}|${audioPrefs.muted}`;
        if (key === roomSound.current) return;
        roomSound.current = key;
        void getNet().host('setGlobal', { volume: audioPrefs.volume, muted: audioPrefs.muted }).catch(() => (roomSound.current = ''));
      }, 250);
    };
    roomSound.current = '';
    push();
    const off = audioPrefs.subscribe(push);
    return () => {
      off();
      clearTimeout(t);
    };
  }, [hasSnap]);
  curGame.current = !snap || snap.stage === 'lobby' ? 'lobby' : snap.gameId;

  useEffect(() => {
    const net = getNet();
    let skipTimer: number | undefined;
    net.onNarrate = (e) => {
      if (e.skip) return skipNarration();
      // Narrator set to Skip: nothing is spoken or captioned and intros jump straight to play. The
      // server ignores this outside an intro phase, so mid-game lines are simply dropped.
      if (audioPrefs.narrator === 'skip') {
        clearTimeout(skipTimer);
        skipTimer = window.setTimeout(() => void getNet().host('skipNarration').catch(() => {}), 150);
        return;
      }
      narrate(e.text, e.interrupt);
    };
    net.onSfx = (n) => {
      playSfx(n);
      sfxVisual(n, curGame.current);
    };
    const connect = async () => {
      const saved = loadHost();
      if (saved) {
        try {
          await net.request('room:host-resume', saved);
          return;
        } catch {
          clearHost();
        }
      }
      try {
        const r = await net.request<{ code: string; hostToken: string }>('room:create');
        saveHost(r);
      } catch (e) {
        setHostError((e as Error).message);
      }
    };
    net.onReconnect = () => void connect();
    if (net.socket.connected) void connect();
  }, []);

  if (kicked)
    return (
      <div className="center-page">
        <Logo big />
        <h2>{kickReason === 'idle' ? 'This room closed after a long quiet spell.' : 'This room has closed.'}</h2>
        <button className="btn big" onClick={() => location.reload()}>
          Open a new room
        </button>
      </div>
    );
  if (!snap)
    return (
      <div className="center-page">
        <Logo big />
        <p>{hostError ?? error ?? (connected ? 'Opening a room…' : 'Connecting to the game server…')}</p>
        {(hostError || error) && (
          <p className="small">
            If you are running it yourself, start the server with <code>npm run dev</code> in the PartyGame folder.
          </p>
        )}
      </div>
    );

  const meta = GAME_BY_ID[snap.gameId];
  const style = { '--bg': meta.palette.bg, '--bg2': meta.palette.bg2, '--accent': meta.palette.accent, '--accent2': meta.palette.accent2, '--ink': meta.palette.ink } as React.CSSProperties;

  return (
    <div className={`host stage-${snap.stage} game-${snap.gameId}`} style={snap.stage === 'lobby' ? undefined : style} onClick={() => !started && (unlockAudio(), setStarted(true))}>
      <Backdrop game={snap.gameId} lobby={snap.stage === 'lobby'} />
      <FxLayer />
      {!started && <div className="audio-hint">Click anywhere to turn on sound</div>}
      {!connected && <div className="banner warn">Reconnecting to the server…</div>}
      {snap.stage === 'lobby' && <Lobby snap={snap} />}
      {snap.stage === 'playing' && <Stage snap={snap} />}
      {snap.stage === 'results' && snap.results && (
        <div className="results-wrap">
          <ResultsView snap={snap} results={snap.results} />
          <div className="row center gap">
            <button className="btn big" onClick={() => getNet().host('restart')}>
              Play again
            </button>
            <button className="btn big alt" onClick={() => getNet().host('lobby')}>
              Pick another game
            </button>
          </div>
        </div>
      )}
      <Presenter compact={snap.stage === 'playing'} />
      {snap.stage === 'playing' && <HostBar snap={snap} />}
      <SettingsFab snap={snap} />
      {snap.dev && <DevPanel snap={snap} />}
    </div>
  );
}

function Logo({ big = false }: { big?: boolean }) {
  return <PackLogo size={big ? 'lg' : 'md'} />;
}

function Lobby({ snap }: { snap: Snapshot }) {
  const [qr, setQr] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);
  const [opts, setOpts] = useState(false);
  const [touched, setTouched] = useState(false);
  const [tick, setTick] = useState(0);
  const [lanHost, setLanHost] = useState<string>();
  useEffect(() => {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || import.meta.env.VITE_SEEKTOPIA_LOCAL !== '1') return;
    const abort = new AbortController();
    void fetch('/api/lan', { signal: abort.signal }).then(r => r.json()).then(r => {
      if (typeof r.host === 'string' && /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$/i.test(r.host)) setLanHost(r.host);
    }).catch(() => {});
    return () => abort.abort();
  }, []);
  const url = joinUrl(snap.code, lanHost);
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#1b1b2f', light: '#ffffff' } }).then(setQr, () => setQr(''));
  }, [url]);
  const n = snap.players.length;
  const topWins = Math.max(0, ...snap.players.map((p) => p.wins ?? 0));
  // Attract mode: until anyone joins or the host picks something, the spotlight tours the whole pack.
  const attract = n === 0 && !touched;
  useEffect(() => {
    if (!attract) return;
    const t = setInterval(() => setTick((x) => x + 1), 4500);
    return () => clearInterval(t);
  }, [attract]);
  const meta = attract ? GAMES[tick % GAMES.length] : GAME_BY_ID[snap.gameId];
  const tooFew = n < meta.players[0],
    tooMany = n > meta.players[1];
  const pick = (id: string) => {
    setTouched(true);
    if (id !== snap.gameId) playSfx('select');
    void getNet().host('selectGame', { gameId: id });
  };
  const pal = { '--bg': meta.palette.bg, '--bg2': meta.palette.bg2, '--accent': meta.palette.accent, '--accent2': meta.palette.accent2, '--ink': meta.palette.ink } as React.CSSProperties;
  return (
    <div className="lobby2">
      <header className="lobby2-top">
        <span aria-hidden />
        <Logo big />
        <div className="join-card">
          {qr && <img className="qr" src={qr} alt={`QR code for ${url}`} />}
          <div className="join-text">
            <div className="code-label">Join at</div>
            <div className="join-url"><a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '').replace(/\?.*$/, '')}</a></div>
            <div className="code-label">Room code</div>
            <div className="code">{snap.code}</div>
          </div>
        </div>
      </header>

      <section className={`spotlight pick-${meta.id} ${attract ? "tour" : "live"}`} style={pal} key={meta.id}>
        <div className="spot-art" aria-hidden>
          <span className="spot-icon">{meta.icon}</span>
          <span className="spot-ring" />
        </div>
        <div className="spot-body">
          <h2 className="spot-title">
            {meta.title} {meta.experimental && <em className="tag">Experimental</em>}
          </h2>
          <p className="spot-tagline">{meta.tagline}</p>
          <div className="spot-chips">
            <span className={tooFew || tooMany ? 'bad' : ''}>{meta.players[0]}–{meta.players[1]} players</span>
            <span>{timeLabel(meta, n, attract ? undefined : snap.settings)}</span>
            <span>{roundsLabel(meta, n, attract ? {} : snap.settings)}</span>
            {meta.genres.map((g) => (
              <span key={g} className="genre">{g}</span>
            ))}
          </div>
          <div className="mode-slot">{!attract && <ModeSwitch meta={meta} settings={snap.settings} />}</div>
          {!attract && (
            <div className="spot-actions">
              <button
                className="btn huge"
                disabled={tooFew || tooMany}
                onClick={() =>
                  getNet()
                    .host('start')
                    .then(() => setErr(null))
                    .catch((e) => setErr(e.message))
                }
              >
                {tooFew ? `Need ${meta.players[0] - n} more player${meta.players[0] - n === 1 ? '' : 's'}` : tooMany ? `Too many players (max ${meta.players[1]})` : `Start ${meta.title}`}
              </button>
              <button className="btn big ghost" onClick={() => { playSfx('open'); setOpts(true); }}>
                Setup
              </button>
            </div>
          )}
          {err && <p className="error">{err}</p>}
        </div>
      </section>

      <nav className="shelf" aria-label="Games">
        {GAMES.map((g, i) => (
          <button
            key={g.id}
            className={`poster pick-${g.id} ${g.id === meta.id ? 'on' : ''} ${n > 0 && (n < g.players[0] || n > g.players[1]) ? 'blocked' : ''}`}
            title={n > 0 && (n < g.players[0] || n > g.players[1]) ? `Needs ${g.players[0]}–${g.players[1]} players` : undefined}
            style={{ background: `linear-gradient(160deg, ${g.palette.bg}, ${g.palette.bg2})`, color: g.palette.ink, animationDelay: `${i * 60}ms`, ['--a' as any]: g.palette.accent }}
            onClick={() => pick(g.id)}
          >
            <span className="poster-icon" style={{ animationDelay: `${-i * 0.4}s` }}>
              {g.icon}
            </span>
            <b>{g.title}</b>
            <small>
              {g.players[0]}–{g.players[1]} players{n > 0 ? ` · ${timeLabel(g, n).replace(' min', 'm')}` : ''}
            </small>
            {n > 0 && n < g.players[0] && <em className="poster-need">+{g.players[0] - n} needed</em>}
            {n > g.players[1] && <em className="poster-need">max {g.players[1]}</em>}
            {g.experimental && <em className="tag">Beta</em>}
            <PickBadges snap={snap} id={g.id} />
          </button>
        ))}
      </nav>
      <NextUp snap={snap} />

      <footer className="lobby2-players">
        {snap.interrupted && <div className="code-label">The server restarted during {snap.interrupted}. Everyone is still here, so start it again when ready.</div>}
        <div className="lobby-players">
          {snap.players.map((p) => (
            <div key={p.id} className={`lobby-player${snap.trackWins && p.wins && p.wins === topWins ? ' leader' : ''}`}>
              {snap.trackWins && p.wins != null && p.wins === topWins && p.wins > 0 && <span className="crown" aria-label="In the lead" />}
              <Avatar p={p} badge={p.vip ? '★' : undefined} />
              {snap.trackWins && <span className="win-count">{p.wins ?? 0} win{p.wins === 1 ? '' : 's'}</span>}
              <button className="kick" aria-label={`Remove ${p.name}`} title={`Remove ${p.name}`} onClick={() => getNet().host('kick', { id: p.id })}>
                ×
              </button>
            </div>
          ))}
          {Array.from({ length: Math.max(0, Math.min(snap.maxPlayers, meta.players[0]) - n) }, (_, i) => (
            <div key={i} className="lobby-player empty">
              <div className="avatar md">
                <div className="avatar-face">?</div>
              </div>
            </div>
          ))}
          {n === 0 && <span className="lobby-wait">Waiting for players</span>}
        </div>
      </footer>

      {opts && (
        <Modal onClose={() => setOpts(false)}>
          <h2>
            {meta.icon} {meta.title}
          </h2>
          <ul className="rules">
            {meta.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {meta.settings.length > 0 && <SettingsPanel snap={snap} />}
          <p className="small">Room-wide options (pace, sound, content, bots) are under Settings, bottom right.</p>
          {snap.gameId === 'whoknew' && <p className="small">Players who skipped the profile questions won't be featured.</p>}
        </Modal>
      )}
    </div>
  );
}

/** Watches the scoreboard between screens and calls out the big moments, at most one every 8 seconds.
 *  Order: last to first, new leader, big swing, dead heat. */
function useStandingsCallouts(snap: Snapshot) {
  const prev = useRef<{ scores: Map<string, number>; leader: string | null; tie: boolean } | null>(null);
  const quietUntil = useRef(0);
  const key = phaseKey(snap.view);
  useEffect(() => {
    const ps = snap.players;
    if (snap.stage !== 'playing' || ps.length < 2) return void (prev.current = null);
    const sorted = [...ps].sort((a, b) => b.score - a.score);
    const top = sorted[0];
    const tie = sorted[1].score === top.score && top.score > 0;
    const now = { scores: new Map(ps.map((p) => [p.id, p.score])), leader: tie ? null : top.id, tie };
    const was = prev.current;
    prev.current = now;
    if (!was || Date.now() < quietUntil.current) return;
    const gains = ps.map((p) => ({ p, g: p.score - (was.scores.get(p.id) ?? p.score) }));
    if (!gains.some((x) => x.g !== 0)) return;
    const wasLast = [...was.scores.entries()].sort((a, b) => a[1] - b[1])[0]?.[0];
    // Overlays are for the rare, earned moments only. Ties, runaways and ordinary lead changes are told by the
    // scoreboard title itself (useScoresTitle), so a scores screen never gets an overlay on top of its headline.
    let fired = true;
    if (now.leader && now.leader !== was.leader && now.leader === wasLast && ps.length >= 3) callout('LAST TO FIRST', { sub: top.name, tone: 'hot', burst: 'confetti' });
    else if (now.leader && was.leader && now.leader !== was.leader && snap.view?.phase !== 'scores') callout('NEW LEADER', { sub: top.name, tone: 'gold', burst: 'sparkle' });
    else fired = false;
    if (fired) quietUntil.current = Date.now() + 45000;
  }, [key, snap.stage]);
}

function Stage({ snap }: { snap: Snapshot }) {
  const G = CLIENT_GAMES[snap.gameId];
  const meta = GAME_BY_ID[snap.gameId];
  const main = useRef<HTMLElement>(null);
  useSceneChange(phaseKey(snap.view), main, true);
  useStandingsCallouts(snap);
  return (
    <div className="stage">
      <header className="stage-top">
        <div className="stage-title">
          <span className="stage-icon">{meta.icon}</span> {meta.title}
        </div>
        <div className="stage-code">
          Join: <b>{snap.code}</b>
        </div>
        <Timer timer={snap.timer} big tick />
      </header>
      <main className={`stage-main scene phase-${snap.view?.phase ?? 'none'}`} ref={main}>{snap.view?.phase === 'error' ? <p>This screen broke. The game is fine; the next screen will load.</p> : <G.Screen snap={snap} view={snap.view} />}</main>
      {snap.paused && (
        <div className="paused">
          <h1>Paused</h1>
          <button className="btn big" onClick={() => getNet().host('resume')}>
            Resume
          </button>
        </div>
      )}
    </div>
  );
}

function HostBar({ snap }: { snap: Snapshot }) {
  const [confirm, setConfirm] = useState<null | 'lobby' | 'restart'>(null);
  const h = (cmd: string, data?: unknown) => () => getNet().host(cmd, data).catch(() => {});
  const playing = snap.stage === 'playing';
  return (
    <nav className="hostbar" aria-label="Host controls">
      {playing && (
        <>
          {snap.paused ? <button onClick={h('resume')}>Resume</button> : <button onClick={h('pause')}>Pause</button>}
          <button onClick={h('advance')} title="End this phase now, even if someone hasn't answered (dead phone, AFK)">Skip ahead</button>
          <button onClick={() => setConfirm('restart')}>Restart</button>
          <button onClick={() => setConfirm('lobby')}>Lobby</button>
        </>
      )}
      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <h2>{confirm === 'lobby' ? 'Quit to the lobby?' : 'Restart this game?'}</h2>
          <p>Scores from this game will be lost.</p>
          <button
            className="btn big"
            onClick={() => {
              void getNet().host(confirm);
              setConfirm(null);
            }}
          >
            Yes
          </button>
        </Modal>
      )}
    </nav>
  );
}

function DevPanel({ snap }: { snap: Snapshot }) {
  const [open, setOpen] = useState(false);
  const [dump, setDump] = useState('');
  const [auto, setAuto] = useState(false);
  const [pins, setPins] = useState<Record<string, { team?: string; role?: string }>>({});
  const [seedInput, setSeedInput] = useState('');
  const [cardKey, setCardKey] = useState('');
  const [devError, setDevError] = useState('');
  const dev = (cmd: string, data: object = {}) => getNet().request('dev', { cmd, ...data });
  const gameAction = (action: string, data?: unknown) => {
    setDevError('');
    void dev('game', { action, data }).catch((e: Error) => setDevError(e.message));
  };
  if (!open)
    return (
      <button className="dev-toggle" onClick={() => setOpen(true)}>
        🛠 Dev
      </button>
    );
  return (
    <div className="dev-panel">
      <b>Developer tools</b>
      <div className="row gap">
        <button onClick={() => dev('bots', { n: 1 })}>+1 bot</button>
        <button onClick={() => dev('bots', { n: 3 })}>+3 bots</button>
        <button onClick={() => dev('bots', { n: 7 })}>+7 bots</button>
        <button
          onClick={() => {
            setAuto(!auto);
            void dev('autoplay', { on: !auto });
          }}
        >
          Autoplay humans: {auto ? 'on' : 'off'}
        </button>
        <button onClick={() => dev('debug').then((r: any) => setDump(JSON.stringify(r.state, null, 1)))}>Inspect state</button>
        <button onClick={() => setOpen(false)}>Close</button>
      </div>
      {snap.gameId === 'seektopia' && snap.stage === 'playing' && <details open>
        <summary>Seektopia playtest controls</summary>
        <div className="row gap">
          <button onClick={() => gameAction('regional')}>Jump to regional</button>
          <button onClick={() => gameAction('local')}>Jump to local</button>
          <button onClick={() => gameAction('restart')}>Restart round</button>
          <label>Clock <select aria-label="Clock" defaultValue={snap.view.rate} onChange={e => gameAction('rate', Number(e.target.value))}>{[1, 2, 5, 10, 30, 60].map(n => <option key={n} value={n}>{n}×</option>)}</select></label>
          <label>Travel <select aria-label="Travel speed" defaultValue={snap.view.speed} onChange={e => gameAction('travel', Number(e.target.value))}>{[.7, 1, 1.6, 3].map(n => <option key={n} value={n}>{n}×</option>)}</select></label>
          <label>Departure interval <select aria-label="Departure interval" defaultValue={snap.view.schedule} onChange={e => gameAction('schedule', Number(e.target.value))}>{[.25, .5, 1, 2].map(n => <option key={n} value={n}>{n}×</option>)}</select></label>
        </div>
        <div className="row gap">
          <label>Atlas seed <input value={seedInput} onChange={e => setSeedInput(e.target.value)} type="number" /></label>
          <button disabled={!seedInput.trim()} onClick={() => gameAction('seed', Number(seedInput))}>Load seed and restart</button>
          <label>Card key <input value={cardKey} onChange={e => setCardKey(e.target.value)} placeholder="e.g. veto, bells, 45" /></label>
          <button disabled={!cardKey.trim()} onClick={() => gameAction('card', cardKey.trim())}>Give hider card</button>
        </div>
        {devError && <p role="alert">{devError}</p>}
      </details>}
      <details className="dev-pins">
        <summary>Pin teams &amp; sides</summary>
        <small>Applies when the next game starts. Team = Plotpourri team stories (6+ players). Side = Chain, Sketchy Alibi, Silent Witness.</small>
        {snap.players.map((p) => {
          const pin = pins[p.id] ?? {};
          const set = (next: { team?: string; role?: string }) => {
            const v = { ...pin, ...next };
            setPins({ ...pins, [p.id]: v });
            void dev('pin', { id: p.id, team: v.team === '' || v.team === undefined ? null : Number(v.team), role: v.role || null });
          };
          return (
            <div key={p.id} className="row gap">
              <span style={{ minWidth: 110 }}>{p.bot ? '🤖 ' : ''}{p.name}</span>
              <select value={pin.team ?? ''} onChange={(e) => set({ team: e.target.value })}>
                <option value="">Team: random</option>
                {[0, 1, 2, 3].map((t) => <option key={t} value={t}>Team {t + 1}</option>)}
              </select>
              <select value={pin.role ?? ''} onChange={(e) => set({ role: e.target.value })}>
                <option value="">Side: random</option>
                <option value="good">Good</option>
                <option value="evil">Evil</option>
                <option value="murderer">Culprit / murderer</option>
                <option value="witness">True witness (SW)</option>
                <option value="falsewitness">False witness (SW)</option>
              </select>
            </div>
          );
        })}
      </details>
      {dump && <pre>{dump}</pre>}
    </div>
  );
}

/** One-tap mode chips for games with a Mode setting, so switching never needs the settings sheet. */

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

/** The one global Settings button, bottom right on every host screen. */
function SettingsFab({ snap }: { snap: Snapshot }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="settings-fab" onClick={() => { playSfx('open'); setOpen(true); }}>
        Settings
      </button>
      {open && <SettingsModal snap={snap} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Everything that isn't specific to one game: pace, size, sound, screen, content, bots, code, win tracker. */
function SettingsModal({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const prefs = useAudioPrefs();
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = (cmd: 'setRoom' | 'setPace' | 'lock', data: unknown) =>
    getNet()
      .host(cmd, data)
      .then(() => setErr(null))
      .catch((e) => setErr(e.message));
  const pace = currentPace(snap.gameId, snap.settings);
  const n = snap.players.length;
  const newCode = () => {
    setBusy(true);
    getNet()
      .request('room:new-code', { hostToken: loadHost()?.hostToken })
      .then(() => setErr(null))
      .catch((e: Error) => setErr(e.message))
      .finally(() => setBusy(false));
  };
  return (
    <Modal onClose={onClose}>
      <h2>Settings</h2>
      <div className="room-grid">
        <span className="next-label">Pace</span>
        <div role="radiogroup" aria-label="Pace for every game" className="room-row">
          {(['fast', 'normal', 'slow'] as const).map((p) => (
            <button key={p} role="radio" aria-checked={pace === p} className={`mode-chip ${pace === p ? 'on' : ''}`} onClick={() => run('setPace', { pace: p })}>
              {p === 'fast' ? 'Fast' : p === 'normal' ? 'Normal' : 'Relaxed'}
            </button>
          ))}
          {pace === null && <small className="next-note">custom</small>}
        </div>

        <span className="next-label">Max players</span>
        <div className="room-row stepper">
          <button className="mode-chip" aria-label="Fewer" disabled={snap.maxPlayers <= Math.max(2, n)} onClick={() => run('setRoom', { maxPlayers: snap.maxPlayers - 1 })}>−</button>
          <b>{snap.maxPlayers}</b>
          <button className="mode-chip" aria-label="More" disabled={snap.maxPlayers >= 16} onClick={() => run('setRoom', { maxPlayers: snap.maxPlayers + 1 })}>+</button>
          <label className="check">
            <input type="checkbox" checked={snap.locked} onChange={(e) => run('lock', { locked: e.target.checked })} /> Lock room
          </label>
        </div>

        <span className="next-label">Volume</span>
        <div className="room-row">
          <input type="range" min={0} max={100} value={Math.round(prefs.volume * 100)} onChange={(e) => prefs.setVolume(Number(e.target.value) / 100)} onPointerUp={() => playSfx('join')} aria-label="Volume" />
          <button className={`mode-chip ${prefs.muted ? '' : 'on'}`} onClick={() => prefs.setMuted(!prefs.muted)}>{prefs.muted ? 'Muted' : 'Sound'}</button>
          <button className={`mode-chip ${prefs.music ? 'on' : ''}`} onClick={() => prefs.setMusic(!prefs.music)}>Music</button>
        </div>

        <span className="next-label">Narrator</span>
        <div role="radiogroup" aria-label="Narrator" className="room-row">
          {(['both', 'voice', 'captions', 'skip'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={prefs.narrator === m} className={`mode-chip ${prefs.narrator === m ? 'on' : ''}`} onClick={() => prefs.setNarrator(m)}>
              {NARRATOR_LABEL[m]}
            </button>
          ))}
        </div>

        <span className="next-label">Motion</span>
        <div className="room-row">
          <button className={`mode-chip ${prefs.calm ? '' : 'on'}`} onClick={() => prefs.setCalm(false)}>Full</button>
          <button className={`mode-chip ${prefs.calm ? 'on' : ''}`} onClick={() => prefs.setCalm(true)}>Calm</button>
        </div>

        <span className="next-label">Screen</span>
        <div className="room-row">
          <button className={`mode-chip ${full ? 'on' : ''}`} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
            {full ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        </div>

        <span className="next-label">Win tracker</span>
        <div className="room-row">
          <button className={`mode-chip ${snap.trackWins ? 'on' : ''}`} onClick={() => run('setRoom', { trackWins: !snap.trackWins })}>{snap.trackWins ? 'On' : 'Off'}</button>
          {snap.trackWins && <button className="mode-chip" onClick={() => run('setRoom', { resetWins: true })}>Reset wins</button>}
        </div>

        <span className="next-label">Code</span>
        <div className="room-row">
          <b className="room-code">{snap.code}</b>
          <button className="mode-chip" disabled={busy} onClick={newCode}>New code</button>
          <small className="next-note">Everyone has to rejoin with the new code.</small>
        </div>
      </div>
      <GlobalOptions snap={snap} />
      {err && <p className="error">{err}</p>}
    </Modal>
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
