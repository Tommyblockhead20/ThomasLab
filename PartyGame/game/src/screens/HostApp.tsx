// The presentation screen: lobby, game stage, results and host controls.
import { useEntrances, useFit } from '../ui/fit';
import { TRIALS } from '../../shared/trials';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { currentPace, GAMES, GAME_BY_ID, timeLabel, roundsLabel } from '../../shared/games';
import type { Snapshot } from '../../shared/types';
import { clearHost, getNet, loadHost, saveHost, serverNow, useNet } from '../net';
import { allHostsOf, audioPrefs, hostOf, narrate, onCaption, onVoices, playSfx, setNarratorRating, setNarratorScene, setScene, setStories, skipNarration, unlockAudio, voiceList } from '../audio';
import { NARRATORS, NARRATOR_IDS } from '../narrators';
import { NarratorFace } from '../ui/NarratorFace';
import { energyOf } from '../music';
import { Character } from '../ui/character';
import { andList } from '../../shared/text';
import { Avatar, BOARD_SETTLE, Modal, Presenter, ResultsView, Timer } from '../ui/common';
import { useGame, useGameAhead } from '../games';
import { ModeSwitch, NextUp, PickBadges } from '../ui/lobby';
import { TIPS } from '../../shared/tips';
import { BotOptions, GroupProfile, PlayOptions, SettingsPanel, hasBotOptions } from '../ui/settings';
import { PackLogo } from '../ui/PackLogo';
import { graphics, useClassic } from '../ui/graphics';
import { PartyStage } from '../ui/PartyStage';
import { Cast } from '../ui/Cast';
import { Guard } from '../ui/Guard';
import { watchRoom } from '../ui/health';
import { Broken, doFix, FixIt, Offline, onFixIt, openFixIt, useRedraw, useTrouble, type Fix } from '../ui/FixIt';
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
  useMusic(snap);
  useWinnerCall(snap);
  useEffect(() => setNarratorScene(!snap || snap.stage === 'lobby' ? null : snap.gameId, () => {
    const s = getNet().state.snap;
    return s?.stage === 'playing' && s.timer?.fixed ? s.timer.endsAt - serverNow() : Infinity;
  }), [snap?.stage, snap?.gameId]);
  const stories = snap?.stories, rating = snap?.global.rating;
  useEffect(() => { if (rating) setNarratorRating(rating); }, [rating]);
  useEffect(() => setStories(stories ?? {}, (host, chapters) => void getNet().host('storyHeard', { host, chapters }).catch(() => {})), [JSON.stringify(stories)]);
  // Back in the lobby, whoever was hosting is done talking.
  useEffect(() => { if (snap?.stage === 'lobby') skipNarration(); }, [snap?.stage]);

  useEffect(() => {
    const net = getNet();
    let skipTimer: number | undefined;
    net.onNarrate = (e) => {
      if (e.skip) return skipNarration();
      // Narrator set to Skip: nothing is spoken or captioned and intros jump straight to play. The
      // server ignores this outside an intro phase, so mid-game lines are simply dropped.
      if (audioPrefs.narrator === 'skip') {
        clearTimeout(skipTimer);
        void net.host('spoken', { id: e.id }).catch(() => {});
        skipTimer = window.setTimeout(() => void getNet().host('skipNarration').catch(() => {}), 150);
        return;
      }
      narrate(e.text, e.interrupt, e.hello, e.cue, e.game, () => void getNet().host('spoken', { id: e.id }).catch(() => {}));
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
    watchRoom();
    net.socket.on('fix', (d: { what: Fix }) => doFix(d.what));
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
        {(hostError || error) && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && (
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
      {!connected && <Offline />}
      {snap.stage === 'lobby' && <Lobby snap={snap} />}
      {snap.stage === 'playing' && <Stage snap={snap} />}
      {snap.stage === 'results' && snap.results && (
        <Finished snap={snap} />
      )}
      {snap.stage !== 'lobby' && <HostBar snap={snap} />}
      <Curtain snap={snap} />
      {/* During a game it is in the pause menu. */}
      {snap.stage !== 'playing' && <SettingsFab snap={snap} />}
      {snap.dev && <DevPanel snap={snap} />}
    </div>
  );
}

/** Opens on the first screen of every game, in that game's colours. What's behind it holds still until then. */
function Curtain({ snap }: { snap: Snapshot }) {
  const [at, setAt] = useState<'shut' | 'open' | null>(null), was = useRef<string | null>(null);
  const game = snap.stage === 'playing' ? String(snap.gameSeq) : '', meta = GAME_BY_ID[snap.gameId];
  useLayoutEffect(() => {
    const old = was.current;
    was.current = game;
    // Not when the TV is reloaded in the middle of a game.
    if (old === null || old === game) return;
    if (!game || document.documentElement.classList.contains('calm')) return setAt(null);
    setAt('shut');
    const open = setTimeout(() => setAt('open'), 1300), gone = setTimeout(() => setAt(null), 2200);
    return () => { clearTimeout(open); clearTimeout(gone); };
  }, [game]);
  if (!at) return null;
  return (
    <div className={`curtain ${at}`} aria-hidden>
      <i /><i />
      <div className="curtain-sign"><span>{meta.icon}</span><b>{meta.title}</b><div className="curtain-host">{allHostsOf(snap.gameId).map((id) => <NarratorFace key={id} who={id} />)}with {allHostsOf(snap.gameId).map((id) => NARRATORS[id].name).join(' and ')}</div></div>
    </div>
  );
}

function Finished({ snap }: { snap: Snapshot }) {
  const wrap = useRef<HTMLDivElement>(null);
  useFit(wrap, `results${snap.results!.gameId}`);
  useEntrances(wrap, 'results');
  return <div className="results-wrap" ref={wrap}><ResultsView snap={snap} results={snap.results!} /></div>;
}

/** Once the podium is up, the host names the winner and signs off. */
function useWinnerCall(snap: Snapshot | null) {
  const stage = snap?.stage ?? null, was = useRef<string | null>(null), latest = useRef(snap);
  latest.current = snap;
  useEffect(() => {
    const old = was.current;
    was.current = stage;
    // Not when the TV is reloaded on the results.
    if (stage !== 'results' || old !== 'playing') return;
    const t = setTimeout(() => {
      const s = latest.current;
      if (!s?.results) return;
      const top = s.results.standings.filter((x) => x.rank === 1).flatMap((x) => s.players.find((p) => p.id === x.id)?.name ?? []);
      narrate(!top.length || top.length > 3 ? 'That’s the game!' : `${andList(top)} ${top.length > 1 ? 'win' : 'wins'}!`, false, false, 'over');
    }, 3600);
    return () => clearTimeout(t);
  }, [stage]);
}

/** Tells the band what is going on: which game, how busy the moment is, and whether the clock is nearly out. */
function useMusic(snap: Snapshot | null) {
  const stage = snap?.stage, phase = snap?.view?.phase as string | undefined, game = snap?.gameId, paused = !!snap?.paused, ends = snap?.timer && !snap.timer.fixed ? snap.timer.endsAt : 0;
  const [hurry, setHurry] = useState(false);
  useEffect(() => {
    setHurry(false);
    if (!ends || paused || stage !== 'playing') return;
    // Not worth speeding up a clock that only ever had a few seconds on it.
    const left = ends - serverNow() - 10_000;
    if (left < 5000) return;
    const t = setTimeout(() => setHurry(true), left);
    return () => clearTimeout(t);
  }, [ends, paused, stage]);
  useEffect(() => {
    if (!stage || !game) return;
    setScene({ name: stage === 'lobby' ? 'lobby' : game, energy: paused ? 'hush' : energyOf(stage, phase), hurry });
  }, [stage, game, phase, paused, hurry]);
  useEffect(() => () => setScene(null), []);
}

function Logo({ big = false }: { big?: boolean }) {
  return <PackLogo size={big ? 'lg' : 'md'} />;
}

const SHELF = GAMES.filter((g) => !g.hidden);
const HIDDEN = GAMES.filter((g) => g.hidden);
/** Extra games stay off the lobby shelf unless switched on in Settings. Kept per TV. */
function useShowHidden() {
  const [on, setOn] = useState(() => localStorage.getItem('pp-show-hidden') === '1');
  useEffect(() => {
    const sync = () => setOn(localStorage.getItem('pp-show-hidden') === '1');
    window.addEventListener('pp-show-hidden', sync);
    return () => window.removeEventListener('pp-show-hidden', sync);
  }, []);
  const set = (v: boolean) => (localStorage.setItem('pp-show-hidden', v ? '1' : '0'), window.dispatchEvent(new Event('pp-show-hidden')));
  return [on, set] as const;
}

/**
 * Lobby shelf layout: one row of posters while every title and detail line fits on a single line, two rows when
 * any would wrap, and a vertical list when even two rows are too tight. Re-measured on resize and font load.
 */
type ShelfFit = 'one' | 'two' | 'list';
function useShelfFit(count: number) {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  // The fit is kept with the width and count it was measured at; anything else starts over: from one row, or two if one would be tiny.
  const start: ShelfFit = count > 8 ? 'two' : 'one';
  const key = `${width}:${count}`;
  const [measured, setMeasured] = useState<{ key: string; fit: ShelfFit }>({ key: '', fit: 'one' });
  const fit = measured.key === key ? measured.fit : start;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    void document.fonts?.ready.then(() => setWidth((w) => w + 0.001));
    return () => ro.disconnect();
  }, []);
  // Steps down before paint: one row, then two, then the list.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fit === 'list') return;
    const lines = el.querySelectorAll<HTMLElement>('.poster b, .poster small');
    if ([...lines].some((t) => t.scrollWidth > t.clientWidth + 1)) setMeasured({ key, fit: fit === 'one' ? 'two' : 'list' });
  }, [fit, key]);
  return [ref, fit] as const;
}

function Lobby({ snap }: { snap: Snapshot }) {
  const page = useRef<HTMLDivElement>(null);
  useFit(page, `lobby${snap.players.length > 0}`);
  useGameAhead(snap.gameId, 'Screen');
  const [qr, setQr] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);
  const [opts, setOpts] = useState(false);
  const [touched, setTouched] = useState(false);
  const [tick, setTick] = useState(0);
  const [lanHost, setLanHost] = useState<string>();
  const [showHidden] = useShowHidden();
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
  const meta = attract ? SHELF[tick % SHELF.length] : GAME_BY_ID[snap.gameId];
  const shelfGames = GAMES.filter((g) => showHidden || !g.hidden || g.id === meta.id);
  const [shelfRef, shelfFit] = useShelfFit(shelfGames.length);
  const tooFew = n < meta.players[0],
    tooMany = n > meta.players[1];
  const pick = (id: string) => {
    setTouched(true);
    if (id !== snap.gameId) playSfx('select');
    void getNet().host('selectGame', { gameId: id });
  };
  const pal = { '--bg': meta.palette.bg, '--bg2': meta.palette.bg2, '--accent': meta.palette.accent, '--accent2': meta.palette.accent2, '--ink': meta.palette.ink } as React.CSSProperties;
  /** The players as separate little pictures: without 3D, and while nobody is here yet. */
  const flatPlayers = (
    <div className="lobby-players">
        {snap.players.map((p) => (
          <div key={p.id} className={`lobby-player${snap.trackWins && p.wins && p.wins === topWins ? ' leader' : ''}`}>
            {snap.trackWins && p.wins != null && p.wins === topWins && p.wins > 0 && <span className="crown" aria-label="In the lead" />}
            <div className={`lobby-char${p.connected ? '' : ' dim'}`} title={p.name}>
              <Character p={p} size={84} />
              {p.vip && <em className="avatar-badge">★</em>}
            </div>
            <div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div>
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
  );
  return (
    <div className="lobby2" ref={page}>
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
        <figure className="spot-host" data-hosts={allHostsOf(meta.id).length}>{allHostsOf(meta.id).map((id) => <NarratorFace key={id} who={id} />)}<figcaption>{allHostsOf(meta.id).map((id) => NARRATORS[id].name).join(' and ')}</figcaption></figure>
      </section>

      <nav
        ref={shelfRef}
        className={`shelf shelf-${shelfFit}`}
        style={{ ['--cols' as any]: shelfFit === 'one' ? shelfGames.length : Math.ceil(shelfGames.length / 2) }}
        aria-label="Games"
      >
        {shelfGames.map((g, i) => (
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
        {n > 0 ? (
          <PartyStage guests={snap.players.map((p) => ({ p }))} mode="lobby" flat={flatPlayers} label={(p) => (
            <div className={`lobby-player${snap.trackWins && p.wins && p.wins === topWins ? ' leader' : ''}${p.connected ? '' : ' dim'}`}>
              <div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.vip ? '★ ' : ''}{p.name}</div>
              {snap.trackWins && <span className="win-count">{p.wins ?? 0} win{p.wins === 1 ? '' : 's'}</span>}
              <button className="kick" aria-label={`Remove ${p.name}`} title={`Remove ${p.name}`} onClick={() => getNet().host('kick', { id: p.id })}>
                ×
              </button>
            </div>
          )} />
        ) : flatPlayers}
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
    // These build up to something of their own. Say it on the screen that follows instead of over the top of them.
    if (['dethrone', 'lineupReveal', 'hot', 'betReveal'].includes(snap.view?.phase)) return;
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
    // On a screen with a scoreboard, let its rows change places first.
    const after = document.querySelector('.scoreboard') ? BOARD_SETTLE + 900 : 0;
    if (now.leader && now.leader !== was.leader && now.leader === wasLast && ps.length >= 3) callout('LAST TO FIRST', { sub: top.name, tone: 'hot', burst: 'confetti', after });
    else if (now.leader && was.leader && now.leader !== was.leader && snap.view?.phase !== 'scores') callout('NEW LEADER', { sub: top.name, tone: 'gold', burst: 'sparkle', after });
    else fired = false;
    if (fired) quietUntil.current = Date.now() + 45000;
  }, [key, snap.stage]);
}

function Stage({ snap }: { snap: Snapshot }) {
  const Screen = useGame(snap.gameId, 'Screen');
  const meta = GAME_BY_ID[snap.gameId];
  const main = useRef<HTMLElement>(null);
  useSceneChange(phaseKey(snap.view), main, true);
  // These two size themselves, and one has a map to tap.
  useFit(main, phaseKey(snap.view), 56, snap.gameId === 'factory' || snap.gameId === 'seektopia');
  useEntrances(main, phaseKey(snap.view));
  useStandingsCallouts(snap);
  const [drawn, redraw] = useRedraw(), trouble = useTrouble(snap, main, redraw);
  return (
    <div className="stage">
      <header className="stage-top">
        <div className="stage-title">
          <span className="stage-icon">{meta.icon}</span> {meta.title}
        </div>
        <div className="stage-code">
          Join: <b>{snap.code}</b>
        </div>
        {snap.introReady && snap.introReady.need > 0 && <div className="stage-ready">Read it? Tap Got it · {snap.introReady.count}/{snap.introReady.need}</div>}
        <Timer timer={snap.timer} big tick />
      </header>
      <Cast snap={snap} main={main} />
      <main className={`stage-main scene phase-${snap.view?.phase ?? 'none'}`} ref={main}>
        {snap.view?.phase === 'error' || trouble === 'blank' ? <Broken again={redraw} /> : Screen && (
          <Guard key={drawn} name={`${snap.gameId} screen`} at={`${snap.gameSeq}|${phaseKey(snap.view)}`} broken={(again) => <Broken again={again} />}>
            <Screen snap={snap} view={snap.view} />
          </Guard>
        )}
      </main>
      {trouble === 'stuck' && <div className="fix-nudge" role="alert">Stuck? <button className="btn" onClick={() => void getNet().host('advance').catch(() => {})}>Skip ahead</button><button className="btn ghost" onClick={openFixIt}>More fixes</button></div>}
    </div>
  );
}

/** The strip along the bottom: the narrator, and the way into the menu. */
function HostBar({ snap }: { snap: Snapshot }) {
  const playing = snap.stage === 'playing', tip = usePhaseTip(snap), opening = playing && snap.view?.phase === 'intro', robbed = useRobbed(snap);
  useAudioPrefs();
  const [fixing, setFixing] = useState(false);
  useEffect(() => onFixIt(() => setFixing(true)), []);
  const host = (cmd: 'pause' | 'resume') => void getNet().host(cmd).catch(() => {});
  useEffect(() => {
    if (!playing) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.repeat) host(snap.paused ? 'resume' : 'pause'); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, snap.paused]);
  return (
    <>
      <footer className="hostbar">
        <Presenter tip={tip} who={hostOf(snap.gameId)} pair={allHostsOf(snap.gameId)} grand={(opening && snap.gameId !== 'factory') || robbed} bare={snap.gameId === 'kingskill' && !opening} />
        {snap.stage === 'results' && (
          <>
            <button className="go" onClick={() => void getNet().host('restart')}>Play again</button>
            <button onClick={() => void getNet().host('lobby')}>Pick another game</button>
          </>
        )}
        <button onClick={() => setFixing(true)} title="Blank, frozen or stuck? Start here">🔧 Fix it</button>
        {playing && <button onClick={() => host('pause')} title="Pause, skip ahead, restart, settings">Menu <kbd>Esc</kbd></button>}
      </footer>
      {playing && snap.paused && !fixing && <PauseMenu snap={snap} />}
      {fixing && <FixIt snap={snap} onClose={() => setFixing(false)} />}
    </>
  );
}

/** Pausing (here, with Esc, or from a phone) brings up everything the host can do. Each choice sets the game going again. */
function PauseMenu({ snap }: { snap: Snapshot }) {
  const [confirm, setConfirm] = useState<null | 'lobby' | 'restart' | 'advance'>(null), [settings, setSettings] = useState(false);
  const go = async (cmd?: 'advance' | 'extend', data?: unknown) => {
    try {
      await getNet().host('resume');
      if (cmd) await getNet().host(cmd, data);
    } catch { /* the phase ended first */ }
  };
  return (
    <div className="paused" role="dialog" aria-label="Paused">
      <h1>Paused</h1>
      <div className="pause-menu">
        <button className="btn big" autoFocus onClick={() => void go()}>Resume</button>
        <button className="btn" onClick={() => (snap.gameId === 'seektopia' && ['regional', 'local'].includes(snap.view?.phase) ? setConfirm('advance') : void go('advance'))} title="End this step now, even if someone hasn't answered (dead phone, AFK)">Skip ahead</button>
        {snap.timer && !snap.timer.fixed && <button className="btn" onClick={() => void go('extend', { seconds: 10 })}>+10 seconds</button>}
        <button className="btn" onClick={() => setSettings(true)}>Settings</button>
        <button className="btn" onClick={openFixIt}>Something wrong?</button>
        <button className="btn" onClick={() => setConfirm('restart')}>Restart game</button>
        <button className="btn" onClick={() => setConfirm('lobby')}>Quit to lobby</button>
      </div>
      {settings && <SettingsModal snap={snap} onClose={() => setSettings(false)} />}
      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <h2>{confirm === 'lobby' ? 'Quit to the lobby?' : confirm === 'advance' ? 'End this round?' : 'Restart this game?'}</h2>
          <p>{confirm === 'advance' ? 'The hider gets away, and scores the time so far.' : 'Scores from this game will be lost.'}</p>
          <button className="btn big" onClick={() => (confirm === 'advance' ? void go('advance') : void getNet().host(confirm))}>Yes</button>
        </Modal>
      )}
    </div>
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
      <details className="dev-trials" open>
        <summary>Try a final round</summary>
        <small>Starts it right away, skipping the rest of the game. Play again repeats it.</small>
        {[...new Set(TRIALS.map((t) => t.game))].map((g) => (
          <div key={g}>
            <h4>{GAME_BY_ID[g].title}</h4>
            {TRIALS.filter((t) => t.game === g).map((t) => (
              <button key={t.id} onClick={() => { setDevError(''); void dev('trial', { game: g, id: t.id }).then(() => setOpen(false), (e: Error) => setDevError(e.message)); }}><b>{t.name}</b> <small>{t.what}</small></button>
            ))}
          </div>
        ))}
        {devError && <p role="alert">{devError}</p>}
      </details>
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

/** Any voice this browser has. Windows' own are the old robotic ones; Edge brings natural ones, so offer a way over there. */
function VoicePicker() {
  const prefs = useAudioPrefs(), [, again] = useState(0);
  useEffect(() => onVoices(() => again((n) => n + 1)), []);
  const voices = voiceList(), natural = voices.filter((v) => v.natural), rest = voices.filter((v) => !v.natural);
  const list = (vs: typeof voices) => vs.map((v) => <option key={v.name} value={v.name}>{v.label}</option>);
  return (
    <>
      {voices.length > 1 && (
        <select value={prefs.voiceName} onChange={(e) => prefs.setVoiceName(e.target.value)} aria-label="Pick a voice">
          <option value="">Everyone’s own voice</option>
          {natural.length > 0 && <optgroup label="Natural">{list(natural)}</optgroup>}
          {rest.length > 0 && <optgroup label={natural.length ? 'Classic' : 'Voices'}>{list(rest)}</optgroup>}
        </select>
      )}
      {!natural.length && /Windows/.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent) && (
        <a className="mode-chip edge-link" href={`microsoft-edge:${location.href}`}>Natural voices: open in Edge</a>
      )}
    </>
  );
}

/** In full screen a browser takes Esc for itself, so ask for it back: a tap opens the menu, holding it leaves full screen. */
async function toggleFullscreen() {
  if (document.fullscreenElement) return document.exitFullscreen();
  await document.documentElement.requestFullscreen?.();
  await (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {});
}
/** Everything that isn't specific to one game, in columns by theme so it all fits on one screen. */
function SettingsModal({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const prefs = useAudioPrefs();
  const classic = useClassic();
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHidden, setShowHidden] = useShowHidden();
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
    <Modal onClose={onClose} wide>
      <h2>Settings</h2>
      <div className="set-cols">
        <section>
          <h3>Gameplay</h3>
          <div className="setting" role="radiogroup" aria-label="Pace for every game">
            <span title="Presets for each game’s timing settings">Game pace{pace === null && ' (custom)'}</span>
            <div className="set-row">
              {(['fast', 'normal', 'slow'] as const).map((p) => (
                <button key={p} role="radio" aria-checked={pace === p} className={`mode-chip ${pace === p ? 'on' : ''}`} onClick={() => run('setPace', { pace: p })}>
                  {p === 'fast' ? 'Fast' : p === 'normal' ? 'Normal' : 'Relaxed'}
                </button>
              ))}
            </div>
          </div>
          <PlayOptions snap={snap} />
        </section>

        <section>
          <h3>Sound</h3>
          <div className="setting">
            <span>Volume</span>
            <input type="range" min={0} max={100} value={Math.round(prefs.volume * 100)} onChange={(e) => prefs.setVolume(Number(e.target.value) / 100)} onPointerUp={() => playSfx('join')} aria-label="Volume" />
            <div className="set-row">
              <button className={`mode-chip ${prefs.muted ? '' : 'on'}`} onClick={() => prefs.setMuted(!prefs.muted)}>{prefs.muted ? 'Muted' : 'Sound on'}</button>
            </div>
          </div>
          <div className="setting" role="radiogroup" aria-label="Music">
            <span>Music</span>
            <div className="set-row">
              {([[0, 'Off'], [0.5, 'Soft'], [1, 'Full']] as const).map(([v, label]) => (
                <button key={label} role="radio" aria-checked={prefs.music === v} className={`mode-chip ${prefs.music === v ? 'on' : ''}`} onClick={() => prefs.setMusic(v)}>{label}</button>
              ))}
            </div>
          </div>
          <label className="setting">
            <span>Narrator</span>
            <select value={prefs.narrator} onChange={(e) => prefs.setNarrator(e.target.value as typeof prefs.narrator)}>
              {(['both', 'voice', 'captions', 'skip'] as const).map((m) => <option key={m} value={m}>{NARRATOR_LABEL[m]}</option>)}
            </select>
          </label>
          <div className="setting" role="radiogroup" aria-label="Host">
            <span>Host{prefs.host && `: ${NARRATORS[prefs.host].name}`}</span>
            <div className="set-row">
              <button role="radio" aria-checked={!prefs.host} className={`mode-chip ${prefs.host ? '' : 'on'}`} onClick={() => prefs.setHost(null)}>Each game’s own</button>
            </div>
            <div className="nar-pick">
              {NARRATOR_IDS.map((id) => (
                <button key={id} role="radio" aria-checked={prefs.host === id} aria-label={NARRATORS[id].name} title={NARRATORS[id].name} className={prefs.host === id ? 'on' : ''} onClick={() => prefs.setHost(id)}><NarratorFace who={id} /></button>
              ))}
            </div>
            <VoicePicker />
          </div>
        </section>

        <section>
          <h3>Room</h3>
          <div className="setting">
            <span>Code</span>
            <div className="set-row">
              <b className="set-code">{snap.code}</b>
              <button className="mode-chip" disabled={busy} onClick={newCode}>New code</button>
            </div>
          </div>
          <div className="setting">
            <span>Max players</span>
            <div className="set-row">
              <button className="mode-chip" aria-label="Fewer" disabled={snap.maxPlayers <= Math.max(2, n)} onClick={() => run('setRoom', { maxPlayers: snap.maxPlayers - 1 })}>−</button>
              <b className="set-count">{snap.maxPlayers}</b>
              <button className="mode-chip" aria-label="More" disabled={snap.maxPlayers >= 16} onClick={() => run('setRoom', { maxPlayers: snap.maxPlayers + 1 })}>+</button>
              <button className={`mode-chip ${snap.locked ? 'on' : ''}`} aria-pressed={snap.locked} onClick={() => run('lock', { locked: !snap.locked })}>{snap.locked ? 'Locked' : 'Lock room'}</button>
            </div>
          </div>
          <div className="setting">
            <span>Win tracker</span>
            <div className="set-row">
              <button className={`mode-chip ${snap.trackWins ? 'on' : ''}`} onClick={() => run('setRoom', { trackWins: !snap.trackWins })}>{snap.trackWins ? 'On' : 'Off'}</button>
              {snap.trackWins && <button className="mode-chip" onClick={() => run('setRoom', { resetWins: true })}>Reset wins</button>}
            </div>
          </div>
          {snap.group?.available && <GroupProfile name={snap.group.name} />}
        </section>

        <section>
          <h3>Screen</h3>
          <div className="setting">
            <span>Motion</span>
            <div className="set-row">
              <button className={`mode-chip ${prefs.calm ? '' : 'on'}`} onClick={() => prefs.setCalm(false)}>Full</button>
              <button className={`mode-chip ${prefs.calm ? 'on' : ''}`} onClick={() => prefs.setCalm(true)}>Calm</button>
            </div>
          </div>
          <div className="setting">
            <span title="Classic draws everything flat. Try it if the TV stutters.">Graphics</span>
            <div className="set-row">
              <button className={`mode-chip ${classic ? '' : 'on'}`} onClick={() => graphics.setClassic(false)}>3D</button>
              <button className={`mode-chip ${classic ? 'on' : ''}`} onClick={() => graphics.setClassic(true)}>Classic 2D</button>
            </div>
          </div>
          <div className="setting">
            <span>Window</span>
            <div className="set-row">
              <button className={`mode-chip ${full ? 'on' : ''}`} onClick={() => void toggleFullscreen()}>
                {full ? 'Exit fullscreen' : 'Fullscreen'}
              </button>
            </div>
          </div>
          {HIDDEN.length > 0 && (
            <div className="setting">
              <span title={HIDDEN.map((g) => g.title).join(', ')}>Extra games</span>
              <div className="set-row">
                <button className={`mode-chip ${showHidden ? 'on' : ''}`} onClick={() => setShowHidden(!showHidden)}>{showHidden ? 'Shown' : 'Hidden'}</button>
              </div>
            </div>
          )}
        </section>

        {hasBotOptions(snap) && (
          <section>
            <h3>Bots</h3>
            <BotOptions snap={snap} />
          </section>
        )}
      </div>
      {err && <p className="error">{err}</p>}
    </Modal>
  );
}

/** King of the Skill: the host stays up front while the first player walks off with his crown. */
function useRobbed(snap: Snapshot) {
  const phase = snap.view?.phase, was = useRef({ phase, robbed: false });
  if (was.current.phase !== phase) was.current = { phase, robbed: snap.gameId === 'kingskill' && was.current.phase === 'intro' && phase === 'handoff' };
  return was.current.robbed;
}

/** The first time a phase with a tip comes up in a game, show the tip for a while. Later times stay quiet. */
function usePhaseTip(snap: Snapshot): string | null {
  const seen = useRef({ seq: -1, phases: new Set<string>() });
  const [tip, setTip] = useState<string | null>(null), [talking, setTalking] = useState(false);
  const phase: string | undefined = snap.stage === 'playing' ? snap.view?.phase : undefined;
  // It waits while the narrator is captioned, and only counts as seen once it has been up.
  useEffect(() => { const off = onCaption((line) => setTalking(!!line)); return () => void off(); }, []);
  useEffect(() => {
    if (seen.current.seq !== snap.gameSeq) seen.current = { seq: snap.gameSeq, phases: new Set() };
    const villain: string | undefined = snap.view?.villain;
    const text = phase && !seen.current.phases.has(phase) && TIPS[snap.gameId]?.[phase]?.replace(/murderer/g, villain ?? 'murderer');
    setTip(text || null);
  }, [snap.gameSeq, snap.gameId, phase]);
  useEffect(() => {
    if (!tip || talking || !phase) return;
    seen.current.phases.add(phase);
    const t = window.setTimeout(() => setTip(null), 10000);
    return () => window.clearTimeout(t);
  }, [tip, talking]);
  return tip;
}
