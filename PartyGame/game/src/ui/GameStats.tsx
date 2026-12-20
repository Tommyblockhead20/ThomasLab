import { useEffect, useState } from 'react';
import { GAME_BY_ID } from '../../shared/games';
import type { GameId, StatRow } from '../../shared/types';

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
  const sig = (x: HistEntry) => x.game + JSON.stringify(x.rows) + x.score + (x.title ?? '');
  if (h.some((x) => sig(x) === sig(e) && e.at - x.at < 600000)) return h;
  const next = [e, ...h].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  return next;
}

const headOf = (rows: StatRow[]) => rows.find((r) => typeof r.value === 'number');
const gameName = (id: string) => GAME_BY_ID[id as GameId]?.title ?? id;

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
                  {h.title ? `“${h.title}” ` : ''}#{h.rank}/{h.of} · {h.score.toLocaleString()} pts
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

export function GameStats({ gameId, rows, rank, of, score }: { gameId: string; rows: StatRow[]; rank: number; of: number; score: number }) {
  const [hist, setHist] = useState<HistEntry[]>(loadHistory);
  const sig = JSON.stringify(rows) + score;
  useEffect(() => setHist(saveHistory({ at: Date.now(), game: gameId, rank, of, score, rows })), [gameId, sig]);
  const head = headOf(rows);
  const mine = hist.filter((e) => e.game === gameId);
  const past = mine.slice(1).map((e) => e.rows.find((r) => r.label === head?.label)?.value).filter((v): v is number => typeof v === 'number');
  const pb = head && typeof head.value === 'number' && past.length > 0 && (head.lower ? head.value < Math.min(...past) : head.value > Math.max(...past));
  return (
    <div className="gs">
      <div className="gs-head">
        <b>#{rank}</b>
        <span>
          of {of}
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
