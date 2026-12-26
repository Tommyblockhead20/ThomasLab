// The phone controller: join, lobby, game controls and results.
import { useEffect, useRef, useState } from 'react';
import { Character } from '../ui/character';
import { useSavedLook, Wardrobe } from '../ui/Wardrobe';
import { GAMES, GAME_BY_ID, timeLabel, roundsLabel } from '../../shared/games';
import { ModeSwitch, NextUp, PickBadges, pickOf } from '../ui/lobby';
import { PackLogo } from '../ui/PackLogo';
import { AccountPanel, GameStats, UnlockedBanner } from '../ui/GameStats';
import { ACHIEVEMENTS } from '../../shared/achievements';
import type { Snapshot } from '../../shared/types';
import { clearSession, getNet, lastName, loadSession, saveName, saveSession, serverUrl, useNet } from '../net';
import { audioPrefs, playSfx, unlockAudio } from '../audio';
import { Avatar, ErrorText, LookAtTV, Timer } from '../ui/common';
import { useGame, useGameAhead } from '../games';
import { ProfileForm } from '../games/whoknew/ProfileForm';
import { GlobalOptions, SettingsPanel } from '../ui/settings';
import { Guard } from '../ui/Guard';
import { Backdrop, CountUp, FxLayer, phaseKey, sfxVisual, useSceneChange } from '../ui/fx';

let phoneGame: any = 'lobby';

export function PhoneApp({ initialCode }: { initialCode: string }) {
  const { snap, connected, kicked, kickReason } = useNet();
  const [resuming, setResuming] = useState(true);
  // Sound is room-wide: phones play at the host's volume and go quiet when the host mutes.
  const roomVol = snap?.global.volume, roomMuted = snap?.global.muted;
  useEffect(() => {
    audioPrefs.setRoom(roomVol == null && roomMuted == null ? null : { volume: roomVol ?? 0.8, muted: !!roomMuted });
  }, [roomVol, roomMuted]);

  useEffect(() => {
    const net = getNet();
    net.onSfx = (n) => {
      playSfx(n);
      // Phones get the light effects only; big bursts stay on the TV.
      if (n === 'correct' || n === 'wrong' || n === 'coin' || n === 'buzz' || n === 'sting') sfxVisual(n, phoneGame);
    };
    const resume = async () => {
      const s = loadSession();
      if (!s || (initialCode && s.code !== initialCode)) return setResuming(false);
      try {
        await net.request('room:resume', s);
      } catch {
        clearSession();
      }
      setResuming(false);
    };
    net.onReconnect = () => void resume();
    if (net.socket.connected) void resume();
  }, [initialCode]);

  if (kicked)
    return (
      <div className="phone center-page">
        <h2>{kickReason === 'replaced' ? 'Your seat moved to another tab or device.' : kickReason === 'newCode' ? 'The host switched to a new room code.' : kickReason === 'idle' ? 'The room closed after a long quiet spell.' : 'You were removed from the room.'}</h2>
        {kickReason === 'newCode' && <p>Ask for the new code on the TV.</p>}
        <a className="btn big" href={location.pathname + '#join'}>
          Join again
        </a>
      </div>
    );
  if (!snap || snap.role !== 'player') return <JoinForm initialCode={initialCode} busy={resuming} connected={connected} />;
  return <PhoneRoom snap={snap} connected={connected} />;
}

function JoinForm({ initialCode, busy, connected }: { initialCode: string; busy: boolean; connected: boolean }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(lastName());
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setSending(true);
    setError(null);
    try {
      const r = await getNet().request<{ code: string; id: string; token: string }>('room:join', {
        code,
        name,
      });
      saveSession({ ...r, name });
      saveName(name);
      history.replaceState(null, '', `${location.pathname}?room=${r.code}${location.search.match(/&server=[^&]+/)?.[0] ?? ''}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="phone join">
      <h1 className="phone-brand">
        <PackLogo size="sm" />
      </h1>
      <form onSubmit={submit} className="join-form">
        <label>
          Room code
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" inputMode="text" />
        </label>
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 16))} placeholder="Name" maxLength={16} autoComplete="nickname" autoFocus={!!code} />
        </label>
        <ErrorText error={error} />
        <button className="btn big" disabled={code.length !== 4 || !name.trim() || sending || busy || !connected}>
          {!connected ? 'Connecting…' : busy ? 'Checking…' : 'Join'}
        </button>
      </form>
    </div>
  );
}

/** Keeps the screen on during a game: a phone that locks itself drops out of the room. Browsers only allow it on secure (https) pages. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const hold = () => { if (document.visibilityState === 'visible') void navigator.wakeLock.request('screen').then((l) => (gone ? void l.release() : (lock = l)), () => {}); };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { gone = true; document.removeEventListener('visibilitychange', hold); void lock?.release(); };
  }, [on]);
}

export function PhoneRoom({ snap, connected }: { snap: Snapshot; connected: boolean }) {
  useAwake(snap.stage === 'playing');
  const you = snap.you!;
  const meta = GAME_BY_ID[snap.gameId];
  const [menu, setMenu] = useState(false);
  phoneGame = snap.stage === 'lobby' ? 'lobby' : snap.gameId;
  const main = useRef<HTMLElement>(null);
  useSceneChange(snap.stage + '|' + phaseKey(snap.view) + '|' + snap.paused, main);
  const style = snap.stage !== 'lobby' ? ({ '--bg': meta.palette.bg, '--bg2': meta.palette.bg2, '--accent': meta.palette.accent, '--accent2': meta.palette.accent2, '--ink': meta.palette.ink } as React.CSSProperties) : undefined;
  return (
    <div className={`phone stage-${snap.stage} game-${snap.gameId}`} style={style}>
      <Backdrop game={snap.gameId} lobby={snap.stage === 'lobby'} />
      <FxLayer />
      <header className="phone-top">
        <Avatar p={you} size="sm" showName={false} />
        <b className="phone-name">{you.name}</b>
        {snap.stage === 'playing' && <Timer timer={snap.timer} />}
        {snap.canHost && snap.stage === 'playing' && snap.timer && !snap.timer.fixed && !snap.paused && (
          <button className="btn small ghost add-time" onClick={() => void getNet().host('extend', { seconds: 10 }).catch(() => {})} aria-label="Add 10 seconds">
            +10s
          </button>
        )}
        <PhoneScore value={you.score} game={`${snap.gameSeq}`} hold={/^(accuse|vote)Reveal$/.test(snap.view?.phase ?? '') ? 2100 : 0} suffix={snap.stage !== 'playing' ? ' pts' : ''} />
        {snap.canHost && snap.stage !== 'lobby' && (
          <button className="menu-btn" onClick={() => setMenu(!menu)} aria-label="Host menu">
            ☰
          </button>
        )}
      </header>
      {!connected && <div className="banner warn">Reconnecting…</div>}
      {menu && snap.canHost && snap.stage !== 'lobby' && <VipMenu snap={snap} close={() => setMenu(false)} />}
      <main className="phone-main scene" ref={main}>
        {snap.paused && snap.stage === 'playing' ? (
          <LookAtTV text="Paused" sub="The host paused the game." />
        ) : snap.stage === 'lobby' ? (
          <PhoneLobby snap={snap} />
        ) : snap.stage === 'playing' ? (
          !you.inGame ? (
            <LookAtTV text="You're in!" sub="You'll join the next game." />
          ) : (
            <>
              <GamePhone snap={snap} />
              {snap.introReady && <GotIt r={snap.introReady} />}
            </>
          )
        ) : (
          <PhoneResults snap={snap} />
        )}
      </main>
    </div>
  );
}

/** Your score, with what you just won floating off it. `hold`: milliseconds to keep it quiet, while the TV builds up to a reveal. */
function PhoneScore({ value, game, hold, suffix }: { value: number; game: string; hold: number; suffix: string }) {
  const was = useRef({ value, game });
  const [shown, setShown] = useState(value), [gain, setGain] = useState({ by: 0, n: 0 });
  useEffect(() => {
    const go = () => {
      const by = was.current.game === game ? Math.round(value - was.current.value) : 0;
      was.current = { value, game };
      setShown(value);
      if (by) setGain((g) => ({ by, n: g.n + 1 }));
    };
    if (!hold || was.current.value === value) return go();
    const t = setTimeout(go, hold);
    return () => clearTimeout(t);
  }, [value, game, hold]);
  return (
    <span className="phone-score">
      <CountUp value={shown} />{suffix}
      {gain.n > 0 && <em key={gain.n} className={`phone-gain ${gain.by < 0 ? 'loss' : ''}`} aria-hidden>{gain.by > 0 ? '+' : '−'}{Math.abs(gain.by).toLocaleString()}</em>}
    </span>
  );
}

/** On a game's rules screen: tap once you've read them; it moves on when everyone has. */
function GotIt({ r }: { r: NonNullable<Snapshot['introReady']> }) {
  return (
    <div className="got-it">
      <button className="btn big" disabled={r.mine} onClick={() => void getNet().act('intro:ready').catch(() => {})}>
        {r.mine ? 'Waiting for the others' : 'Got it'}
      </button>
      <small>{r.count}/{r.need} ready</small>
    </div>
  );
}

function GamePhone({ snap }: { snap: Snapshot }) {
  const Phone = useGame(snap.gameId, 'Phone');
  if (!snap.view || snap.view.phase === 'error') return <LookAtTV />;
  if (!Phone) return <div className="look"><div className="dots" role="status" aria-label="Loading"><i /><i /><i /></div></div>;
  return (
    <Guard key={snap.gameSeq} name={`${snap.gameId} phone`} at={phaseKey(snap.view)} broken={() => <div className="look"><h2>Your screen broke</h2><button className="btn big" onClick={() => location.reload()}>Fix it</button></div>}>
      <Phone snap={snap} view={snap.view} />
    </Guard>
  );
}

function PhoneLobby({ snap }: { snap: Snapshot }) {
  useGameAhead(snap.gameId, 'Phone');
  const you = snap.you!;
  const [picking, setPicking] = useState(false);
  const [profile, setProfile] = useState(false);
  const [trophies, setTrophies] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const [opts, setOpts] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const meta = GAME_BY_ID[snap.gameId];
  const n = snap.players.length;
  const vip = snap.canHost;
  useSavedLook(snap);
  if (profile) return <ProfileForm onClose={() => setProfile(false)} />;
  const shown = GAME_BY_ID[(peek ?? snap.gameId) as keyof typeof GAME_BY_ID] ?? meta;
  const pal = (g: typeof meta) => ({ '--bg': g.palette.bg, '--bg2': g.palette.bg2, '--accent': g.palette.accent, '--accent2': g.palette.accent2, '--ink': g.palette.ink }) as React.CSSProperties;
  return (
    <div className="phone-lobby2">
      <div className="me-card">
        <button className="avatar-btn" onClick={() => setPicking(!picking)} aria-label="Change your character">
          <Character p={you} size={78} />
          <span className="me-dress">Dress up</span>
        </button>
        <div className="me-text">
          <b>You're in, {you.name}!</b>
          <small>
            {vip ? '★ You’re the VIP' : `Waiting for ${snap.players.find((p) => p.vip)?.name ?? 'the VIP'} to start.`}
            {' · '}
            {snap.account ? `🏆 ${Object.keys(snap.account.achievements).length}/${ACHIEVEMENTS.length}` : 'Guest'}
          </small>
        </div>
        <span className="me-count">👥 {n}</span>
      </div>
      {picking && <Wardrobe snap={snap} onClose={() => setPicking(false)} />}
      <ErrorText error={err} />

      <section className={`phone-spot pick-${shown.id}`} style={pal(shown)} key={shown.id}>
        <span className="phone-spot-icon" aria-hidden>
          {shown.icon}
        </span>
        <h2 className="spot-title">{shown.title}</h2>
        <p className="spot-tagline">{shown.tagline}</p>
        <div className="spot-chips">
          <span className={n < shown.players[0] || n > shown.players[1] ? 'bad' : ''}>👥 {shown.players[0]}–{shown.players[1]}</span>
          <span>⏱ {timeLabel(shown, n, shown.id === snap.gameId ? snap.settings : undefined)}</span>
          <span>🔁 {roundsLabel(shown, n, shown.id === snap.gameId ? snap.settings : {})}</span>
        </div>
        <div className="vote-row">
          <button className={`mode-chip ${pickOf(snap).myVote === shown.id ? 'on' : ''}`} onClick={() => getNet().act('vote', { gameId: shown.id }).catch((e) => setErr(e.message))}>
            {pickOf(snap).myVote === shown.id ? 'Voted' : 'Vote'}
          </button>
          <button className={`mode-chip veto ${pickOf(snap).myVeto === shown.id ? 'on' : ''}`} onClick={() => getNet().act('veto', { gameId: shown.id }).catch((e) => setErr(e.message))}>
            {pickOf(snap).myVeto === shown.id ? 'Vetoed' : 'Veto'}
          </button>
        </div>
        {vip && shown.id === snap.gameId && <ModeSwitch meta={shown} settings={snap.settings} />}
        {vip && shown.id === snap.gameId && (
          <>
            <button
              className="btn huge"
              disabled={n < meta.players[0] || n > meta.players[1]}
              onClick={() =>
                getNet()
                  .host('start')
                  .then(() => setErr(null))
                  .catch((e) => setErr(e.message))
              }
            >
              {n < meta.players[0] ? `Need ${meta.players[0] - n} more` : n > meta.players[1] ? `Too many (max ${meta.players[1]})` : `▶ Start ${meta.title}`}
            </button>
            <button className="btn small ghost" onClick={() => setOpts(!opts)}>
              {opts ? 'Hide setup' : 'Setup'}
            </button>
            {opts && (
              <div className="phone-opts">
                <ul className="rules">
                  {meta.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <SettingsPanel snap={snap} compact />
                <GlobalOptions snap={snap} />
              </div>
            )}
          </>
        )}
        {vip && shown.id !== snap.gameId && (
          <button
            className="btn big"
            onClick={() => {
              setPeek(null);
              void getNet().host('selectGame', { gameId: shown.id });
            }}
          >
            Play this one
          </button>
        )}
        {shown.id !== snap.gameId && (
          <button className="btn small ghost" onClick={() => setPeek(null)}>
            Back
          </button>
        )}
      </section>

      <h3 className="shelf-label">{vip ? 'Pick a game' : 'Games'}</h3>
      <div className="phone-shelf">
        {GAMES.filter((g) => !g.hidden || g.id === snap.gameId).map((g, i) => (
          <button
            key={g.id}
            className={`poster pick-${g.id} ${g.id === snap.gameId ? 'on' : ''} ${g.id === shown.id ? 'peek' : ''}`}
            style={{ background: `linear-gradient(160deg, ${g.palette.bg}, ${g.palette.bg2})`, color: g.palette.ink, animationDelay: `${i * 50}ms` }}
            onClick={() => {
              setPeek(g.id === snap.gameId ? null : g.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="poster-icon" style={{ animationDelay: `${-i * 0.4}s` }}>
              {g.icon}
            </span>
            <b>{g.title}</b>
            <small>
              {g.players[0]}–{g.players[1]} · {timeLabel(g, n).replace(' min', 'm')}
            </small>
            {g.id === snap.gameId && <em className="poster-next">Up next</em>}
            <PickBadges snap={snap} id={g.id} />
          </button>
        ))}
      </div>
      {vip && <NextUp snap={snap} withPace />}

      {snap.gameId === 'whoknew' ? (
        <button className={`btn big ${snap.profileComplete ? 'ghost' : 'alt'}`} onClick={() => setProfile(true)}>
          {snap.profileComplete ? 'Edit your Who Knew? answers' : 'Answer a few questions about yourself (for Who Knew?)'}
        </button>
      ) : null}
      <button className="btn small ghost" onClick={() => setTrophies(!trophies)}>
        {trophies
          ? 'Hide achievements'
          : snap.account
            ? `🏆 Achievements & stats (${Object.keys(snap.account.achievements).length}/${ACHIEVEMENTS.length})`
            : `🏆 View achievements (${ACHIEVEMENTS.length})`}
      </button>
      {trophies && <AccountPanel account={snap.account ?? null} focusGame={shown.id} />}
      <button
        className="btn small ghost"
        onClick={async () => {
          if (confirm('Leave this room?')) {
            try {
              await getNet().request('room:leave', {}, 1500);
            } catch {
              /* offline or room already closed */
            }
            clearSession();
            location.href = location.pathname + '#join';
            location.reload();
          }
        }}
      >
        Leave room
      </button>
    </div>
  );
}

function VipMenu({ snap, close }: { snap: Snapshot; close: () => void }) {
  const [tv, setTv] = useState(false);
  const fix = (what: string) => () => { void getNet().request('screen:fix', { what }).catch(() => {}); close(); };
  const h = (cmd: string, data?: unknown) => () => {
    void getNet().host(cmd, data).catch(() => {});
    close();
  };
  return (
    <div className="vip-menu">
      {snap.stage === 'playing' && (
        <>
          {snap.paused ? <button onClick={h('resume')}>Resume</button> : <button onClick={h('pause')}>Pause</button>}
          <button onClick={h('skipNarration')}>Skip narrator</button>
          <button onClick={() => confirm('Force this phase to end now? Anyone who has not answered is skipped.') && h('advance')()}>Skip ahead</button>
          <button onClick={() => confirm('Restart this game?') && h('restart')()}>Restart</button>
        </>
      )}
      {snap.stage !== 'lobby' && <button onClick={() => setTv(!tv)} aria-expanded={tv}>🔧 Fix the TV</button>}
      {tv && <div className="vip-fix">
        <button onClick={fix('redraw')}>Draw it again</button>
        <button onClick={fix('simple')}>Simple graphics</button>
        <button onClick={fix('reload')}>Restart it</button>
      </div>}
      {snap.stage !== 'lobby' && <button onClick={() => confirm('Back to the lobby? Scores will be lost.') && h('lobby')()}>Lobby</button>}
      <button onClick={close}>Close</button>
    </div>
  );
}

function PhoneResults({ snap }: { snap: Snapshot }) {
  const r = snap.results;
  const mine = r?.standings.find((s) => s.id === snap.you!.id);
  const ranked = mine && mine.rank > 0 ? mine : undefined;
  return (
    <div className="phone-results">
      <LookAtTV mood={!ranked ? 'wave' : ranked.rank === 1 ? 'dance' : ranked.rank <= 3 ? 'clap' : 'sad'} text={ranked ? `You finished #${ranked.rank}` : r?.headline ?? 'Game over!'} sub={ranked ? `${ranked.score.toLocaleString()} points` : undefined} />
      <UnlockedBanner unlocked={r?.unlocked} mineId={snap.you!.id} />
      {mine && r?.myStats?.length ? <GameStats gameId={r.gameId} rows={r.myStats} rank={mine.rank} of={r.standings.length} score={mine.score} account={snap.account} /> : null}
      {snap.canHost && (
        <div className="col gap">
          <button className="btn big" onClick={() => void getNet().host('restart')}>
            Play again
          </button>
          <button className="btn big alt" onClick={() => void getNet().host('lobby')}>
            Back to lobby
          </button>
        </div>
      )}
    </div>
  );
}
