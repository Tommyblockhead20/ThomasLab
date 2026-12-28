// Plotpourri phone controller: word tiles (no typing needed), minigames, read-aloud choice and voting.
// Previous typed-input version: backups/2026-12-15-playtest/plothand-Phone.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { countOne } from '../../../shared/text';
import { checkTurn, tokenize, forms, isFree, FUNCTION_WORDS, POS_LABEL, MAX_TURN_WORDS } from '../../../shared/plothand-words';
import { serverNow } from '../../net';
import { ErrorText, LookAtTV, Waiting, useNow, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { HURRY_MS, TurnClock } from './TurnClock';
import { HistoryList, loadHistory, saveHistory, type HistEntry } from '../../ui/GameStats';

type Send = (t: string, d?: unknown) => Promise<boolean>;

export function PlotHandPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();

  switch (v.phase) {
    case 'custom':
      return (
        <div className="phone-task">
          {v.prompt && <p className="phone-label">Story: {v.prompt}</p>}
          {v.team && <p className="hint">Team: {v.team.map((id: string) => get(id)?.name).join(', ')}</p>}
          {v.custom ? (
            <p className="ph-note">
              Your plot word: <b className="ph-card custom">{v.custom}</b>
            </p>
          ) : (
            <CustomWord send={send} busy={busy} />
          )}
          <ReadToggle v={v} send={send} busy={busy} />
          <Hand hand={v.hand} custom={v.custom} left={v.customLeft} />
          <ErrorText error={error} />
          <Minigames v={v} send={send} busy={busy} />
        </div>
      );
    case 'write':
      if (v.offTurn)
        return (
          <div className="phone-task ph-write">
            <p className="phone-label">
              Breather <span className="hint">· turn {v.turn}/{v.turns}</span>
            </p>
            <p className="ph-note">{v.nextIn > 0 ? `You write again in ${v.nextIn} turn${v.nextIn === 1 ? '' : 's'}.` : 'You are done writing this round.'}</p>
            <Hand hand={v.hand} custom={v.custom} left={v.customLeft} />
            <ErrorText error={error} />
            <Minigames v={v} send={send} busy={busy} />
          </div>
        );
      return <Write v={{ ...v, me: snap.you?.id }} send={send} busy={busy} error={error} get={get} />;
    case 'vote':
      if (v.voted)
        return (
          <div className="phone-task">
            <Waiting text="Vote counted!" />
            <Minigames v={v} send={send} busy={busy} />
          </div>
        );
      return <Vote v={v} send={send} busy={busy} error={error} />;
    case 'read':
      if (v.reading)
        return (
          <div className="phone-task">
            <p className="phone-label">Read “{v.title}” out loud!</p>
            <div className="ph-story ph-script">{v.text}</div>
            <button className="btn" disabled={busy} onClick={() => send('readdone')}>
              Done reading
            </button>
            <ErrorText error={error} />
          </div>
        );
      return (
        <div className="phone-task">
          <LookAtTV text="Story time!" />
          <ReadToggle v={v} send={send} busy={busy} />
        </div>
      );
    case 'score':
    case 'results':
      return (
        <div className="phone-task">
          <LookAtTV text={v.free ? 'Free play: just enjoy the stories' : v.delta ? `+${v.delta} points` : v.phase === 'score' ? 'Counting words…' : 'Results on the TV'} />
          {v.phase === 'results' && v.stats && !v.free && <StoryStats s={v.stats} />}
          <ReadToggle v={v} send={send} busy={busy} />
          <Minigames v={v} send={send} busy={busy} />
        </div>
      );
    default:
      return <LookAtTV />;
  }
}

/** "I'll read my stories" vs "let the TV read them". Saved for the whole game. */
function ReadToggle({ v, send, busy }: { v: any; send: Send; busy: boolean }) {
  if (v.readSelf == null) return null;
  return (
    <div className="ph-readtoggle" role="radiogroup" aria-label="Who reads your stories out">
      {([[false, '🔊 TV reads'], [true, '🗣️ I read']] as const).map(([self, label]) => (
        <button key={label} role="radio" aria-checked={v.readSelf === self} className={v.readSelf === self ? 'on' : ''} disabled={busy} onClick={() => v.readSelf !== self && send('readpref', { self })}>{label}</button>
      ))}
    </div>
  );
}

function CustomWord({ send, busy }: { send: Send; busy: boolean }) {
  const [w, setW] = useState('');
  return (
    <form
      className="ph-custom"
      onSubmit={(e) => {
        e.preventDefault();
        if (w.trim()) void send('custom', { word: w.trim() });
      }}
    >
      <label className="phone-label">Your plot word</label>
      <div className="row">
        <input value={w} onChange={(e) => setW(e.target.value.replace(/[^a-zA-Z]/g, ''))} maxLength={14} placeholder="e.g. pickle" autoFocus />
        <button className="btn" disabled={busy || w.length < 2}>
          Lock in
        </button>
      </div>
    </form>
  );
}

function Hand({ hand = [], custom, left }: { hand?: { word: string; pos: string }[]; custom?: string | null; left?: number | null }) {
  return (
    <div className="ph-hand">
      {custom && (
        <span className={`ph-card custom${left === 0 ? ' used' : ''}`}>
          {custom} <small>{left == null ? '∞' : `×${left}`}</small>
        </span>
      )}
      {hand.map((c, i) => (
        <span key={c.word + i} className={`ph-card pos-${c.pos}`} title={POS_LABEL[c.pos as 'n']}>
          {c.word}
        </span>
      ))}
    </div>
  );
}

// ---------- tile picker ----------

/** Free words, roughly most-used first; the rest of the free list follows alphabetically. */
const COMMON = `the a and to go into of in is it you that he she was for on are with as I his they at be this have from or one had by but not what all were we
when your can there an which their if do will each about how up out them then many some so these would other into has more her two like him could no first
been who now my over did down only may after where most through back much before also around another three must because does even here why again off away
still should never under last us something nothing always our me very just too any those both between while without against during every really maybe almost
don't it's I'm can't didn't that's won't let's you're isn't I'll wasn't there's he's she's we're they're doesn't couldn't wouldn't
oh hey wow well yes okay please`.split(/\s+/);
const FREE_LIST: string[] = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of [...COMMON, ...[...FUNCTION_WORDS].sort()]) {
    const k = w.toLowerCase();
    if (!seen.has(k) && isFree(w)) {
      seen.add(k);
      out.push(k === 'i' || k.startsWith("i'") ? 'I' + w.slice(1) : w);
    }
  }
  return out;
})();
const PUNCT = ['.', ',', '!', '?', '"'];
const GLUE = new Set(['.', ',', '!', '?', ':', ';', '…']);

/** Joins picked tiles into a sentence fragment with natural spacing and capitals. */
function build(toks: string[]): string {
  let out = '';
  let quoteOpen = false;
  let noSpace = false;
  let cap = false;
  for (const t of toks) {
    if (GLUE.has(t)) {
      out += t;
      if (t !== ',' && t !== ':') cap = true;
      noSpace = false;
    } else if (t === '"') {
      if (quoteOpen) out += '"';
      else {
        out += (out ? ' ' : '') + '"';
        noSpace = true;
      }
      quoteOpen = !quoteOpen;
    } else if (t === '—') {
      out += ' —';
      noSpace = false;
    } else {
      let w = t;
      if (cap || w === 'i' || /^i'/.test(w)) w = w[0].toUpperCase() + w.slice(1);
      out += (out && !noSpace ? ' ' : '') + w;
      noSpace = false;
      cap = false;
    }
  }
  return out;
}

function Tile({ word, className, onTap, onLong, disabled }: { word: string; className: string; onTap: () => void; onLong?: () => void; disabled?: boolean }) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onPointerDown={() => {
        fired.current = false;
        if (onLong)
          timer.current = window.setTimeout(() => {
            fired.current = true;
            onLong();
          }, 450);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!fired.current) onTap();
        fired.current = false;
      }}
    >
      {word}
      {onLong && !disabled && <i className="ph-more" role="button" aria-label={`Other forms of ${word}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onLong(); }}>⋯</i>}
    </button>
  );
}

function Write({ v, send, busy, error, get }: { v: any; send: Send; busy: boolean; error: string | null; get: ReturnType<typeof usePlayers> }) {
  const [toks, setToks] = useState<string[]>(v.demo ?? []); // `demo`: the sample line on the TV's tour
  const [formsOf, setFormsOf] = useState<{ word: string; pos: string } | null>(null);
  const [typing, setTyping] = useState('');
  const teams = v.mode === 'teams';
  // Team mode: you can draft while a teammate has the turn, and a turn that passed you by keeps your draft.
  const canWrite = teams || !v.submitted;
  const canAdd = teams ? v.myTurn : !v.submitted;
  const plot = v.customLeft === 0 ? null : v.custom;
  const text = build(toks);
  const check = useMemo(() => (text.trim() ? checkTurn(text.trim(), v.hand ?? [], plot, v.turnCards) : null), [text, v.hand, plot, v.turnCards]);
  useEffect(() => {
    if (!teams) setToks(v.demo ?? []);
  }, [v.turn, teams]);

  const add = (w: string) => setToks((t) => (t.length >= MAX_TURN_WORDS + 8 ? t : [...t, w]));
  const kindOf = (t: string) => (/[A-Za-z]/.test(t) ? tokenize(t, v.hand ?? [], plot)[0]?.kind ?? 'bad' : 'punct');
  // Which cards the line uses so far. Once that's all of them, the rest of the hand waits for next turn.
  const used = new Set(tokenize(text, v.hand ?? [], plot).flatMap((t) => (t.kind === 'custom' ? ['plot'] : t.kind === 'card' ? [`card:${t.card}`] : [])));
  const full = used.size >= v.turnCards;
  const mark = (key: string) => (used.has(key) ? ' picked' : full ? ' waiting' : '');
  // A turn that ran out, rather than one you finished: say so, and that the draft is still there.
  const [ranOut, setRanOut] = useState(false);
  const mine = useRef(!!v.myTurn), ended = useRef(false);
  useEffect(() => {
    if (!teams) return;
    if (mine.current && !v.myTurn) setRanOut(!ended.current);
    if (v.myTurn) setRanOut(false);
    mine.current = !!v.myTurn;
    ended.current = false;
  }, [v.myTurn, teams]);
  // A buzz as the last seconds start.
  useEffect(() => {
    if (!v.myTurn || !v.turnEnds) return;
    const wait = v.turnEnds - serverNow() - HURRY_MS;
    if (wait <= 0) return;
    const t = setTimeout(() => navigator.vibrate?.([60, 60, 60]), wait);
    return () => clearTimeout(t);
  }, [v.myTurn, v.turnEnds]);
  const finish = async (type: 'play' | 'pass') => {
    ended.current = true;
    if (await send(type, type === 'play' ? { text: text.trim() } : undefined)) {
      if (type === 'play') setToks([]);
    } else ended.current = false;
  };
  // The type box doubles as a search: one word so far filters the free words like a folder ("an" → an, and,
  // another…); once a second word starts, the full list comes back. Typed words that can't be played turn red.
  const typedToks = typing.match(/[A-Za-z'’-]+|[.,!?"]/g) ?? [];
  const words = typing.trim().split(/\s+/).filter(Boolean);
  const prefix = words.length === 1 && !/\s$/.test(typing) ? words[0].toLowerCase().replace(/[^a-z'’-]/g, '') : '';
  const shownFree = prefix ? FREE_LIST.filter((w) => w.toLowerCase().startsWith(prefix)) : FREE_LIST;
  const canStart = (p: string) =>
    FREE_LIST.some((w) => w.toLowerCase().startsWith(p)) ||
    (v.hand ?? []).some((c: any) => c.word.toLowerCase().startsWith(p)) ||
    (!!plot && plot.toLowerCase().startsWith(p));
  const typedBad = typedToks.filter((t, i) => {
    if (!/[A-Za-z]/.test(t)) return false;
    if (tokenize(t, v.hand ?? [], plot)[0]?.kind !== 'bad') return false;
    // The word still being typed is only wrong once nothing playable starts with it.
    const last = i === typedToks.length - 1 && !/[\s.,!?"]$/.test(typing);
    return !(last && canStart(t.toLowerCase()));
  });
  const formList = formsOf ? [...forms(formsOf.word, formsOf.pos as 'n')].sort((a, b) => a.length - b.length) : [];
  if (formsOf && formsOf.pos === 'n') formList.push(`${formsOf.word}'s`);

  return (
    <div className="phone-task ph-write">
      <p className="phone-label">
        {v.title}
        {!teams && <span className="hint"> · turn {v.turn}/{v.turns}</span>}
      </p>
      {teams && (
        <TurnClock key={v.turnEnds} className={v.myTurn ? 'mine' : ''} ends={v.turnEnds} total={v.turnMs}
          label={v.myTurn ? 'Your turn' : `${get(v.turnPlayer)?.name ?? 'A teammate'} is writing${v.next === v.me ? '. You’re next!' : ''}`} />
      )}
      <div className="ph-story">
        {teams ? (
          <span>{v.text || <i className="hint">Nothing yet. Start it off!</i>}</span>
        ) : v.fresh ? (
          <i className="hint">A blank page. You write the first words.</i>
        ) : (
          <>
            {v.previous && <span className="ph-prev">{v.previous} </span>}
            <span>{v.current}</span>
            {v.own && <em className="ph-own"> (your secret story)</em>}
          </>
        )}
      </div>
      {canWrite ? (
        <>
          {teams && !v.myTurn && ranOut && <p className="ph-note"><b>Time ran out.</b> Your draft is saved.</p>}
          {/* the line being built: tap a tile in it to remove it */}
          <div className="ph-line" aria-live="polite">
            {toks.length === 0 && <i className="hint">Tap a card, then small words to join it up.</i>}
            {toks.map((t, i) => (
              <button key={i} type="button" className={`ph-tok ${kindOf(t)}`} onClick={() => setToks((x) => x.filter((_, j) => j !== i))}>
                {t}
              </button>
            ))}
          </div>
          <p className="ph-pips">
            {Array.from({ length: v.turnCards }, (_, i) => <i key={i} className={i < used.size ? 'on' : ''} />)}
            {used.size} of {v.turnCards} card{v.turnCards === 1 ? '' : 's'}
          </p>
          {check && !check.ok && <p className="hint ph-why">{check.error}</p>}
          <div className="row ph-actions">
            <button className="btn" disabled={busy || !check?.ok || !canAdd} onClick={() => void finish('play')}>
              {canAdd ? 'Add to story' : 'Wait for your turn'}
            </button>
            <button className="btn ghost small" disabled={!toks.length} onClick={() => setToks((x) => x.slice(0, -1))} aria-label="Remove last word">
              ⌫
            </button>
            <button className="btn ghost small" disabled={!toks.length} onClick={() => setToks([])}>
              Clear
            </button>
          </div>
          <div className="ph-punct">
            {PUNCT.map((p) => (
              <button key={p} type="button" className="ph-tok punct" onClick={() => add(p)}>
                {p}
              </button>
            ))}
          </div>

          <p className="ph-section">Your words</p>
          <div className="ph-tiles">
            {v.custom && (
              <Tile
                word={`${v.custom} ${v.customLeft == null ? '∞' : `×${v.customLeft}`}`}
                className={`ph-card custom${plot ? mark('plot') : ' used'}`}
                disabled={!plot || (full && !used.has('plot'))}
                onTap={() => add(v.custom)}
                onLong={() => setFormsOf({ word: v.custom, pos: 'any' })}
              />
            )}
            {(v.hand ?? []).map((c: any, i: number) => (
              <Tile key={c.word + i} word={c.word} className={`ph-card pos-${c.pos}${mark(`card:${c.word}`)}`} disabled={full && !used.has(`card:${c.word}`)} onTap={() => add(c.word)} onLong={() => setFormsOf(c)} />
            ))}
          </div>
          {formsOf && (
            <div className="ph-forms" role="dialog">
              <p className="hint">Forms of “{formsOf.word}”</p>
              <div className="ph-tiles">
                {formList.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="ph-tok card"
                    onClick={() => {
                      add(f);
                      setFormsOf(null);
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button className="btn ghost small" onClick={() => setFormsOf(null)}>
                Close
              </button>
            </div>
          )}

          <form
            className="row ph-typeword"
            onSubmit={(e) => {
              e.preventDefault();
              if (typedBad.length) return;
              for (const w of typedToks) add(w);
              setTyping('');
            }}
          >
            <input
              className={typedBad.length ? 'ph-bad' : ''}
              value={typing}
              onChange={(e) => setTyping(e.target.value)}
              placeholder="Type or search…"
              autoCapitalize="off"
              autoComplete="off"
              maxLength={80}
            />
            <button className="btn ghost small" disabled={!typedToks.length || typedBad.length > 0}>
              +
            </button>
          </form>
          {typedBad.length > 0 && (
            <div className="ph-tiles ph-badwords">
              {typedBad.map((w, i) => (
                <span key={w + i} className="ph-tok bad">
                  {w}
                </span>
              ))}
            </div>
          )}
          <div className="ph-free">
            {shownFree.map((w) => (
              <button
                key={w}
                type="button"
                className="ph-tok free"
                onClick={() => {
                  add(w);
                  if (prefix) setTyping('');
                }}
              >
                {w}
              </button>
            ))}
          </div>

          {canAdd && (
            <button className="btn ghost small" onClick={() => void finish('pass')} disabled={busy}>
              Pass this turn
            </button>
          )}
        </>
      ) : (
        <p className="ph-note">Added!</p>
      )}
      <ErrorText error={error} />
      {!canWrite && <Hand hand={v.hand} custom={v.custom} left={v.customLeft} />}
      <Minigames v={v} send={send} busy={busy} />
    </div>
  );
}

// ---------- minigames (untimed; a started puzzle survives turn and phase changes) ----------

function Minigames({ v, send, busy }: { v: any; send: Send; busy: boolean }) {
  const now = useNow();
  if (v.puzzle) return <Puzzle p={v.puzzle} send={send} busy={busy} />;
  if (v.choice)
    return (
      <div className="ph-mini">
        <p className="phone-label">Solved! Pick a word</p>
        <div className="ph-offers">
          {v.choice.map((c: any) => (
            <button key={c.word} className="ph-offer" disabled={busy} onClick={() => send('pick', { word: c.word })}>
              <span className={`ph-card pos-${c.pos}`}>{c.word}</span>
            </button>
          ))}
        </div>
      </div>
    );
  if (!v.offers) return null;
  const wait = Math.ceil(((v.randomAt ?? 0) - now) / 1000);
  return (
    <div className="ph-mini">
      <p className="phone-label">Win a word</p>
      {v.feedback && (
        <p key={v.feedback.n} className={`ph-feedback ${v.feedback.ok ? 'ok' : 'bad'}`}>
          {v.feedback.text}
        </p>
      )}
      {v.owesTurn && <p className="ph-feedback">Add your words to the story first.</p>}
      <div className="ph-offers">
        {v.offers.map((o: any) => (
          <button key={o.slot} className="ph-offer" disabled={busy || v.owesTurn} onClick={() => send('mg', { slot: o.slot })}>
            <span className={`ph-card pos-${o.pos} mystery`}>{o.pick ? 'Pick 1 of 3' : `? ${POS_LABEL[o.pos as 'n'] ?? 'word'}`}</span>
            <small>{o.label}</small>
          </button>
        ))}
      </div>
      <button className="btn ghost small" disabled={busy || wait > 0} onClick={() => send('random')}>
        {wait > 0 ? `Random word in ${wait}s` : 'Take a random word'}
      </button>
    </div>
  );
}

function Puzzle({ p, send, busy }: { p: any; send: Send; busy: boolean }) {
  const now = useNow();
  const [ans, setAns] = useState('');
  const [taps, setTaps] = useState<number[]>([]);
  const answer = (a: unknown) => void send('mga', { answer: a });
  const d = p.data;
  const typed = (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        answer(ans);
      }}
    >
      <input value={ans} onChange={(e) => setAns(e.target.value)} inputMode={p.kind === 'math' ? 'numeric' : 'text'} autoCapitalize="off" autoComplete="off" />
      <button className="btn" disabled={busy || !ans}>
        Go
      </button>
    </form>
  );
  let body;
  switch (p.kind) {
    case 'anagram':
    case 'build':
      body = (
        <>
          <div className="ph-letters">{d.letters}</div>
          {typed}
        </>
      );
      break;
    case 'missing':
      body = (
        <>
          <div className="ph-letters">{d.shown}</div>
          {typed}
        </>
      );
      break;
    case 'math':
      body = (
        <>
          <div className="ph-letters">{d.question} = ?</div>
          {typed}
        </>
      );
      break;
    case 'search':
      body = (
        <>
          <div className="ph-grid" style={{ gridTemplateColumns: `repeat(${d.size}, 1fr)` }}>
            {d.grid.map((ch: string, i: number) => (
              <span key={i}>{ch}</span>
            ))}
          </div>
          {typed}
        </>
      );
      break;
    case 'odd':
      body = (
        <div className="ph-options">
          {d.options.map((o: string, i: number) => (
            <button key={i} className="choice" disabled={busy} onClick={() => answer(i)}>
              {o}
            </button>
          ))}
        </div>
      );
      break;
    case 'pattern':
      body = (
        <>
          <div className="ph-letters">{d.seq.join(' ')} ?</div>
          <div className="ph-options">
            {d.options.map((o: string, i: number) => (
              <button key={i} className="choice" disabled={busy} onClick={() => answer(i)}>
                {o}
              </button>
            ))}
          </div>
        </>
      );
      break;
    case 'memory': {
      // The one timed bit: the pattern flashes briefly (that is the puzzle). Answering has no clock.
      const showing = now - p.started < d.showMs;
      body = (
        <div className="ph-memory" style={{ gridTemplateColumns: `repeat(${d.size}, 1fr)` }}>
          {Array.from({ length: d.size * d.size }, (_, i) => (
            <button
              key={i}
              className={`ph-tile ${showing && d.cells.includes(i) ? 'lit' : ''} ${taps.includes(i) ? 'tapped' : ''}`}
              disabled={showing || busy}
              onClick={() => {
                const next = taps.includes(i) ? taps.filter((x) => x !== i) : [...taps, i];
                setTaps(next);
                if (next.length === d.count) answer(next);
              }}
            />
          ))}
        </div>
      );
      break;
    }
  }
  return (
    <div className="ph-puzzle">
      <p className="phone-label">{p.prompt}</p>
      {body}
      <button className="btn ghost small" onClick={() => send('mgx')}>
        Give up
      </button>
    </div>
  );
}

function Vote({ v, send, busy, error }: { v: any; send: Send; busy: boolean; error: string | null }) {
  const [liked, setLiked] = useState<string[]>([]);
  const [sens, setSens] = useState<string[]>([]);
  if (v.kind === 'stars') {
    const s = v.stories?.[0];
    return (
      <div className="phone-task">
        <p className="phone-label">Rate “{s?.title}”</p>
        <div className="ph-stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className="choice" disabled={busy} onClick={() => send('vote', { stars: n })}>
              {'★'.repeat(n)}
            </button>
          ))}
        </div>
        <ErrorText error={error} />
      </div>
    );
  }
  return (
    <div className="phone-task">
      <p className="phone-label">Every story you liked</p>
      <div className="ph-options">
        {(v.stories ?? []).map((s: any) => (
          <button key={s.id} className={`choice ${liked.includes(s.id) ? 'picked' : ''}`} aria-pressed={liked.includes(s.id)} onClick={() => setLiked((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))}>
            <b>{liked.includes(s.id) ? '❤️ ' : ''}{s.title}</b>
          </button>
        ))}
      </div>
      {v.kind === 'sentences' && v.sentences?.length > 0 && (
        <>
          <p className="phone-label">Funniest sentences (up to 3)</p>
          <div className="ph-sentences">
            {v.sentences.map((s: any) => (
              <button
                key={s.id}
                className={`ph-sentence ${sens.includes(s.id) ? 'picked' : ''}`}
                disabled={s.own}
                onClick={() => setSens((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : x.length >= 3 ? [...x.slice(1), s.id] : [...x, s.id]))}
              >
                {s.text}{s.own && <small> · Your line</small>}
              </button>
            ))}
          </div>
        </>
      )}
      <button className="btn big dock" disabled={busy || !liked.length} onClick={() => send('vote', { stories: liked, sentences: sens })}>
        {liked.length > 1 ? `Vote for ${liked.length}` : liked.length ? 'Vote' : 'Pick at least one'}
      </button>
      <ErrorText error={error} />
    </div>
  );
}

// ---- End-of-story stats on the phone, saved into the shared all-games history (this device only) ----
function StoryStats({ s }: { s: any }) {
  const [hist, setHist] = useState<HistEntry[]>(loadHistory);
  useEffect(
    () => setHist(saveHistory({ at: Date.now(), game: 'plothand', title: s.title, rank: s.rank, of: s.of, score: s.pts, rows: [{ label: 'Story points', value: s.pts }, { label: 'Words added', value: s.words }] })),
    [s.title, s.pts, s.words],
  );
  const mine = hist.filter((e) => e.game === 'plothand');
  const best = mine.reduce((a, b) => Math.max(a, b.score), 0);
  const t = s.team;
  const rows: [string, string | number][] = [
    ['Words you added', s.words],
    ['Cards played', s.cards],
    ['Turns taken', s.turns],
    ['Minigames solved', s.solved],
    ['Words won from games', s.earned],
  ];
  return (
    <div className="ph-stats">
      <div className="ph-stats-head">
        <b>{s.pts > 0 ? `+${s.pts}` : '0'}</b>
        <span>
          {s.rank === 1 ? '👑 ' : ''}#{s.rank} of {s.of}
          {s.pts > 0 && s.pts >= best && mine.length > 1 ? ' · personal best!' : ''}
        </span>
      </div>
      {t && (
        <p className="ph-stats-team">
          {s.title ? `“${s.title}”: ` : ''}
          {t.words != null ? `${countOne(`${t.words} words`)} × ${t.kind === 'stars' ? `${t.stars}★` : `${t.votes}/${t.eligible} votes`} = ${t.pts}` : `${countOne(`${t.votes} votes`)} = ${t.pts}`}
        </p>
      )}
      <dl>
        {rows.map(([k, val]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
      </dl>
      {s.longest && <p className="ph-stats-line">Your longest line: “{s.longest}”</p>}
      {s.sentences?.length > 0 && <p className="ph-stats-line">⭐ Crowd favorite: “{s.sentences[0]}”</p>}
      <HistoryList gameId="plothand" hist={hist} setHist={setHist} />
    </div>
  );
}
