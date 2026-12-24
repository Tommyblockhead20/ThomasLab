import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, achievementText, type AchievementDef } from '../../shared/achievements';
import { REWARD_OF } from '../../shared/cosmetics';
import { GAMES, GAME_BY_ID } from '../../shared/games';
import type { AccountView, GameId, StatRow, UnlockedAchievement } from '../../shared/types';

const headOf = (rows: StatRow[]) => rows.find((r) => typeof r.value === 'number');
const gameName = (id: string) => GAME_BY_ID[id as GameId]?.title ?? id;

/** Guests (no group profile open on the TV) keep their achievements on this device. */
const ACH_KEY = 'party-achievements';
export function localAchievements(): Record<string, { at: number }> {
  try {
    const v = JSON.parse(localStorage.getItem(ACH_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
function saveLocal(ids: string[]) {
  const all = localAchievements();
  let changed = false;
  for (const id of ids) if (!all[id]) (all[id] = { at: Date.now() }), (changed = true);
  if (changed) localStorage.setItem(ACH_KEY, JSON.stringify(all));
}

/** Celebratory banner for achievements newly unlocked in the match that just ended. */
export function UnlockedBanner({ unlocked, mineId }: { unlocked?: UnlockedAchievement[]; mineId: string }) {
  // What this phone had before tonight's result: only the phone knows that for guests.
  const [had] = useState(localAchievements);
  const mine = (unlocked ?? [])
    .filter((u) => u.playerId === mineId)
    .map((u) => ({ def: ACHIEVEMENT_BY_ID[u.achievementId], note: u.note === 'guest' && had[u.achievementId] ? ('again' as const) : u.note }))
    // "Finish your first game, again" is not news.
    .filter((a) => !(a.note === 'again' && a.def?.game === 'pack'))
    .filter((a): a is { def: AchievementDef; note: UnlockedAchievement['note'] } => !!a.def);
  // A popup over the results for a few seconds (tap to close), plus the same list left inline on the page.
  const [popup, setPopup] = useState(true);
  const guestIds = mine.filter((a) => a.note === 'guest').map((a) => a.def.id).join(',');
  useEffect(() => {
    if (guestIds) saveLocal(guestIds.split(','));
  }, [guestIds]);
  useEffect(() => {
    const t = setTimeout(() => setPopup(false), 7000);
    return () => clearTimeout(t);
  }, []);
  if (!mine.length) return null;
  const list = (
    <>
      <div className="ach-unlocked-head">🏆 Achievement{mine.length > 1 ? 's' : ''} earned!</div>
      {mine.map(({ def: a, note }) => (
        <div key={a.id} className="ach-pill">
          <span className="ach-icon" aria-hidden>{a.icon}</span>
          <div>
            <b>{a.title}</b>
            <small>{a.desc}</small>
            {REWARD_OF[a.id] && note !== 'again' && <small className="ach-prize">New to wear: {REWARD_OF[a.id].name}</small>}
            {note === 'again' && <small className="ach-note">Already unlocked, earned again</small>}
            {note === 'guest' && <small className="ach-note">Saved on this phone</small>}
          </div>
        </div>
      ))}
    </>
  );
  return (
    <>
      <div className="ach-unlocked" role="status">{list}</div>
      {popup && (
        <div className="ach-unlocked ach-popup" onClick={() => setPopup(false)}>
          {list}
        </div>
      )}
    </>
  );
}

/** End-of-game stats card on a phone. Signed-in accounts save stats & personal bests on the server; guests save nothing. */
export function GameStats({
  gameId,
  rows,
  rank,
  of,
  score,
  account,
}: {
  gameId: GameId;
  rows: StatRow[];
  rank: number;
  of: number;
  score: number;
  account?: AccountView | null;
}) {
  const [open, setOpen] = useState(false);
  if (!account) return <GuestStats gameId={gameId} rows={rows} rank={rank} of={of} score={score} />;
  const head = headOf(rows);
  const past = (account?.history ?? [])
    .slice(1)
    .filter((e) => e.game === gameId)
    .map((e) => e.rows.find((r) => r.label === head?.label)?.value)
    .filter((v): v is number => typeof v === 'number');
  const pb =
    !!account &&
    head &&
    typeof head.value === 'number' &&
    past.length > 0 &&
    (head.lower ? head.value < Math.min(...past) : head.value > Math.max(...past));

  return (
    <div className="gs">
      <div className="gs-head">
        <b>{rank > 0 ? `#${rank}` : 'Free play'}</b>
        <span>
          {rank > 0 ? `of ${of}` : ''}
          {rank === 1 && of > 1 ? ' · winner' : ''}
          {pb ? ` · new best ${head!.label.toLowerCase()}!` : ''}
        </span>
      </div>
      <dl>
        {rows.map((r, i) => (
          <div key={r.label} style={{ animationDelay: `${0.08 * i + 0.15}s` }}>
            <dt>{r.label}</dt>
            <dd>{typeof r.value === 'number' ? r.value.toLocaleString() : r.value}</dd>
          </div>
        ))}
      </dl>
      <>
          <button className="btn ghost small gs-btn" onClick={() => setOpen(!open)}>
            {open ? 'Hide stats & achievements' : `Trophies & history (${Object.keys(account.achievements).length}/${onShow(account.achievements).length})`}
          </button>
          {open && <AccountPanel account={account} focusGame={gameId} />}
      </>
    </div>
  );
}

/** The achievements on show: ones from games off the lobby shelf only appear once earned. */
const onShow = (has: Record<string, unknown>) => ACHIEVEMENTS.filter((a) => has[a.id] || a.game === 'pack' || !GAMES.find((g) => g.id === a.game)?.hidden);
/** Browseable achievements & match history panel for the lobby or results screen. */
export function AccountPanel({ account, focusGame }: { account: AccountView | null; focusGame: GameId }) {
  const [tab, setTab] = useState<'this' | 'all' | 'history'>('this');
  const unlocked = account?.achievements ?? localAchievements();
  const unlockedCount = Object.keys(unlocked).length;
  const shown = onShow(unlocked);
  const list = tab === 'this' ? ACHIEVEMENTS.filter((a) => a.game === focusGame || a.game === 'pack') : shown;
  const history = account?.history ?? [];

  return (
    <div className="ach-panel">
      <div className="ach-summary">
        {account ? (
          <>
            <b>{account.name}</b>
            <span>
              {account.gamesPlayed} game{account.gamesPlayed === 1 ? '' : 's'} · {account.wins} win{account.wins === 1 ? '' : 's'} · 🏆 {unlockedCount}/{shown.length}
            </span>
          </>
        ) : (
          <span>Guest: achievements save on this phone. The host can open a group profile to save everyone’s.</span>
        )}
      </div>
      <div className="gs-toggle">
        <button className={`btn small ${tab === 'this' ? '' : 'ghost'}`} onClick={() => setTab('this')}>
          {gameName(focusGame)}
        </button>
        <button className={`btn small ${tab === 'all' ? '' : 'ghost'}`} onClick={() => setTab('all')}>
          All ({unlockedCount}/{shown.length})
        </button>
        {account && (
          <button className={`btn small ${tab === 'history' ? '' : 'ghost'}`} onClick={() => setTab('history')}>
            History ({history.length})
          </button>
        )}
      </div>

      {tab === 'history' && account ? (
        <ol className="gs-hist">
          {history.length === 0 && <li className="gs-sum">No finished games saved yet.</li>}
          {history.map((h, i) => {
            const head = headOf(h.rows);
            return (
              <li key={i}>
                <span>{new Date(h.at).toLocaleDateString()}</span> <b>{gameName(h.game)} </b>
                {h.rank > 0 ? `#${h.rank}/${h.of} · ${h.score.toLocaleString()} pts` : 'Free play'}
                {head ? ` · ${head.label.toLowerCase()} ${head.value}` : ''}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="ach-list">
          {list.map((a) => {
            const hit = unlocked[a.id];
            const tag = a.game === 'pack' ? 'Pack' : GAMES.find((g) => g.id === a.game)?.title ?? a.game;
            return (
              <div key={a.id} className={`ach-card ${hit ? 'earned' : 'locked'}`}>
                <span className="ach-icon" aria-hidden>{a.icon}</span>
                <div className="ach-body">
                  <div className="ach-title-row">
                    <b>{a.title}</b>
                    {tab === 'all' && <em className="ach-game-tag">{tag}</em>}
                  </div>
                  <small>{achievementText(a, !!hit)}</small>
                  {REWARD_OF[a.id] && <small className={`ach-prize tier${a.tier}`}>{'★'.repeat(a.tier)} {REWARD_OF[a.id].name}</small>}
                  {hit && <small className="ach-date">Unlocked {new Date(hit.at).toLocaleDateString()}</small>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** End-of-game stats card on a phone, for any game, with one history for every game kept on this device only.
 *  The first numeric row is the "headline" stat tracked for a personal best. */
export type HistEntry = { at: number; game: string; rank: number; of: number; score: number; rows: StatRow[]; title?: string | null };
const KEY = 'party-stats-history';
const MAX = 200;

function read(k: string): any[] {
  try {
    const v = JSON.parse(localStorage.getItem(k) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Histories used to be kept per game (`<game>-stats-history`, and Plot Hole's `ph-stats-history`). Fold them in once. */
function migrate() {
  if (localStorage.getItem(KEY + '-merged')) return;
  const all: HistEntry[] = read(KEY);
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || k === KEY || !k.endsWith('-stats-history')) continue;
    const game = k.slice(0, -'-stats-history'.length);
    if (game === 'ph')
      for (const e of read(k)) all.push({ at: e.at, game: 'plothand', rank: e.rank, of: e.of, score: e.pts, title: e.title, rows: [{ label: 'Story points', value: e.pts }, { label: 'Words added', value: e.words }] });
    else for (const e of read(k)) all.push({ ...e, game });
  }
  all.sort((a, b) => b.at - a.at);
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
    localStorage.setItem(KEY + '-merged', '1');
  } catch {}
}

export function loadHistory(): HistEntry[] {
  try {
    migrate();
  } catch {}
  return read(KEY);
}

/** Saves a result once (the same numbers for the same game within 10 minutes = the same result re-rendered). */
export function saveHistory(e: HistEntry): HistEntry[] {
  const h = loadHistory();
  const sig = (x: HistEntry) => x.game + JSON.stringify(x.rows) + x.score + (x.rank === 0 ? 'unranked' : '') + (x.title ?? '');
  if (h.some((x) => sig(x) === sig(e) && e.at - x.at < 600000)) return h;
  const next = [e, ...h].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}


/** "My history" button and list, with an All games / This game toggle. */
export function HistoryList({ gameId, hist, setHist }: { gameId: string; hist: HistEntry[]; setHist: (h: HistEntry[]) => void }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const list = all ? hist : hist.filter((e) => e.game === gameId);
  const wins = list.filter((e) => e.rank === 1).length;
  return (
    <>
      <button className="btn ghost small gs-btn" onClick={() => setOpen(!open)}>
        {open ? 'Hide history' : `My history (${hist.filter((e) => e.game === gameId).length})`}
      </button>
      {open && (
        <div className="gs-hist-box">
          <div className="gs-toggle">
            <button className={`btn small ${all ? 'ghost' : ''}`} onClick={() => setAll(false)}>
              This game
            </button>
            <button className={`btn small ${all ? '' : 'ghost'}`} onClick={() => setAll(true)}>
              All games
            </button>
          </div>
          <ol className="gs-hist">
            <li className="gs-sum">
              {list.length} game{list.length === 1 ? '' : 's'} · {wins} win{wins === 1 ? '' : 's'}
            </li>
            {list.map((h, i) => {
              const head = headOf(h.rows);
              return (
                <li key={i}>
                  <span>{new Date(h.at).toLocaleDateString()}</span> {all && <b>{gameName(h.game)} </b>}
                  {h.title ? `“${h.title}” ` : ''}{h.rank > 0 ? `#${h.rank}/${h.of} · ${h.score.toLocaleString()} pts` : 'Free play'}
                  {head ? ` · ${head.label.toLowerCase()} ${head.value}` : ''}
                </li>
              );
            })}
            {list.length > 0 && (
              <li className="gs-sum">
                <button
                  className="btn ghost small gs-btn"
                  onClick={() => {
                    const keep = all ? [] : hist.filter((e) => e.game !== gameId);
                    try {
                      localStorage.setItem(KEY, JSON.stringify(keep));
                    } catch {}
                    setHist(keep);
                  }}
                >
                  {all ? 'Clear all history' : 'Clear this game’s history'}
                </button>
              </li>
            )}
          </ol>
        </div>
      )}
    </>
  );
}

function GuestStats({ gameId, rows, rank, of, score }: { gameId: string; rows: StatRow[]; rank: number; of: number; score: number }) {
  const [hist, setHist] = useState<HistEntry[]>(loadHistory);
  const sig = JSON.stringify(rows) + score + (rank === 0 ? 'unranked' : '');
  useEffect(() => setHist(saveHistory({ at: Date.now(), game: gameId, rank, of, score, rows })), [gameId, sig]);
  const head = headOf(rows);
  const mine = hist.filter((e) => e.game === gameId);
  const past = mine.slice(1).map((e) => e.rows.find((r) => r.label === head?.label)?.value).filter((v): v is number => typeof v === 'number');
  const pb = head && typeof head.value === 'number' && past.length > 0 && (head.lower ? head.value < Math.min(...past) : head.value > Math.max(...past));
  return (
    <div className="gs">
      <div className="gs-head">
        <b>{rank > 0 ? `#${rank}` : 'Free play'}</b>
        <span>
          {rank > 0 ? `of ${of}` : ''}
          {rank === 1 ? ' · winner' : ''}
          {pb ? ` · new best ${head!.label.toLowerCase()}!` : ''}
        </span>
      </div>
      <dl>
        {rows.map((r, i) => (
          <div key={r.label} style={{ animationDelay: `${0.08 * i + 0.15}s` }}>
            <dt>{r.label}</dt>
            <dd>{typeof r.value === 'number' ? r.value.toLocaleString() : r.value}</dd>
          </div>
        ))}
      </dl>
      <HistoryList gameId={gameId} hist={hist} setHist={setHist} />
    </div>
  );
}
