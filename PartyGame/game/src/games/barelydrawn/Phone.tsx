// Barely Drawn phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, TextEntry, Waiting, usePlayers, useSend } from '../../ui/common';
import { DrawingPad, DrawingView } from '../../ui/drawing';
import type { GameViewProps } from '../index';

const TIER_NAME: Record<number, string> = { 100: 'Easy', 150: 'Medium', 200: 'Hard' };

export function BarelyDrawnPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();

  switch (v.phase) {
    case 'pick':
    case 'livePick':
      if (v.waitingFor) {
        const names = (v.waitingForAll ?? [v.waitingFor]).map((a: string) => get(a)?.name ?? 'Someone');
        return <LookAtTV text={`${names.join(' & ')} ${names.length > 1 ? 'are' : 'is'} picking prompts…`} sub={names.length > 1 ? 'Two drawings at once. Guess both!' : 'You guess next.'} />;
      }
      if (v.picked) return <Waiting text={`You'll draw “${v.picked}”.`} sub={v.partner ? `${get(v.partner)?.name} draws at the same time.` : 'Waiting for everyone to pick…'} />;
      return (
        <div className="phone-task">
          <p className="phone-label">Pick a prompt to draw</p>
          {v.partner && <p className="hint">You and {get(v.partner)?.name} draw at the same time. Be quick!</p>}
          <ChoiceList
            options={(v.offers ?? []).map((o: any) => ({ value: String(o.tier), label: o.text, sub: `${TIER_NAME[o.value]} · ${o.value}` }))}
            onPick={(t) => send('pick', { tier: Number(t) })}
            disabled={busy}
          />
          <ErrorText error={error} />
        </div>
      );
    case 'draw':
      if (v.done) return <Waiting text="Submitted!" sub="Waiting for the other artists…" />;
      return <Pad v={v} onDone={() => send('done')} />;
    case 'liveDraw':
      if (v.artist) return <Artist v={v} onDone={() => send('done')} onApprove={(player) => send('approve', { player })} get={get} drawing={!v.done} />;
      return <Guesser v={v} send={send} busy={busy} error={error} />;
    case 'guess':
    case 'liveGuess':
      if (v.artist) return <Artist v={v} onApprove={(player) => send('approve', { player })} get={get} />;
      return <Guesser v={v} send={send} busy={busy} error={error} />;
    case 'reveal':
      if (v.artist) return <LookAtTV text={v.points ? `Your drawing earned ${v.points} points!` : 'Nobody got your drawing.'} sub={`It was “${v.prompt}”.`} />;
      return <LookAtTV text={v.got ? `You got it! +${v.points}` : `It was “${v.prompt}”.`} />;
    case 'board':
      return <Board v={v} send={send} busy={busy} error={error} />;
    case 'lineup':
      if (v.submitted) return <Waiting text="Locked in!" />;
      return <Lineup v={v} get={get} busy={busy} error={error} onSubmit={(key) => send('match', { key })} />;
    default:
      return <LookAtTV />;
  }
}

function Pad({ v, onDone }: { v: any; onDone: () => void }) {
  return (
    <DrawingPad
      eraseOnly
      fixedWidth={1}
      colors={v.colors}
      padId={v.pad}
      inkMax={v.inkMax}
      colorCost={v.colorCost}
      oneLine={v.twist === 'oneline'}
      blind={v.twist === 'blind'}
      prompt={
        <>
          Draw: <span className="bd-prompt">{v.prompt}</span> <small>({v.value})</small>
          {v.twist && <small className="bd-twist">{v.twist === 'blind' ? 'You can’t see your lines. Trust yourself!' : 'One line only: it ends when your finger lifts.'}</small>}
        </>
      }
      onDone={onDone}
      doneLabel="I'm done"
    />
  );
}

function Artist({ v, onDone, onApprove, get, drawing = false }: { v: any; onDone?: () => void; onApprove: (player: string) => void; get: ReturnType<typeof usePlayers>; drawing?: boolean }) {
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const wrong: { player: string; text: string }[] = v.wrong ?? [];
  return (
    <div className="phone-task">
      {drawing ? <Pad v={v} onDone={onDone!} /> : <p className="phone-label">Everyone is guessing your “{v.prompt}”</p>}
      <p className="hint">{v.correct?.length ?? 0} got it so far.</p>
      {wrong.length > 0 && (
        <div className="bd-approve">
          <p className="phone-label">Close enough? Tap to accept a guess.</p>
          {wrong
            .slice()
            .reverse()
            .map((w, i) => (
              <button
                key={`${w.player}-${w.text}-${i}`}
                className="choice"
                disabled={approved.has(w.player) || v.correct?.includes(w.player)}
                onClick={() => {
                  setApproved(new Set(approved).add(w.player));
                  onApprove(w.player);
                }}
              >
                <span>“{w.text}”</span>
                <small>{get(w.player)?.name}</small>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

function Guesser({ v, send, busy, error }: { v: any; send: (t: string, d?: unknown) => Promise<boolean>; busy: boolean; error: string | null }) {
  if (v.correct) return <Waiting text={v.approved ? `The artist accepted your guess! +${v.points}` : `Got it! +${v.points}`} sub="Waiting for the others…" />;
  if (!v.canGuess) return <LookAtTV text="You'll guess the next one." />;
  if (v.triesLeft != null && v.triesLeft <= 0) return <LookAtTV text="Out of guesses." sub="The artist might still accept one of them." />;
  const pads: any[] = v.pads ?? [];
  const live = v.phase === 'liveDraw';
  return (
    <div className="phone-task">
      {pads.length > 1 ? (
        <div className="bd-duo">
          {pads.map((p) => (
            <div key={p.pad} className={`bd-duo-one ${p.correct ? 'got' : ''}`}>
              <span className="bd-letter">{p.label}</span>
              <DrawingView id={p.pad} live={live} className="bd-phone-view" />
              <small>{p.correct ? `Got it! +${p.points}` : TIER_NAME[p.value]}</small>
            </div>
          ))}
        </div>
      ) : (
        v.pad && <DrawingView id={v.pad} live={live} className="bd-phone-view" />
      )}
      <p className="phone-label">{pads.length > 1 ? 'Guess either one. A guess counts for whichever it matches.' : `What is it? (${TIER_NAME[v.value]})`}</p>
      <TextEntry key={v.wrong?.length ?? 0} onSubmit={(t) => send('guess', { text: t })} placeholder="Your guess" max={40} busy={busy} label="Guess" clearOnSend />
      <ErrorText error={error} />
      {v.wrong?.length > 0 && (
        <p className="hint">
          Not it: {v.wrong.slice(-5).join(', ')}{v.triesLeft != null && ` · ${v.triesLeft} ${v.triesLeft === 1 ? 'try' : 'tries'} left`}
        </p>
      )}
    </div>
  );
}

function Lineup({ v, get, busy, error, onSubmit }: { v: any; get: ReturnType<typeof usePlayers>; busy: boolean; error: string | null; onSubmit: (key: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [at, setAt] = useState(v.label);
  if (at !== v.label) {
    setAt(v.label);
    setSel(null);
  }
  if (v.mine) return <Waiting text={`Drawing ${v.label} is yours. Watch them squirm.`} />;
  if (v.picked) return <Waiting text={`Locked in: “${v.picked}”. Waiting for the next drawing…`} />;
  return (
    <div className="phone-task">
      <p className="phone-label">
        Drawing {v.label} ({v.n} of {v.total}) by {get(v.artist)?.name ?? '?'}: what is it?
      </p>
      <div className="pf-choices">
        {v.options.map((o: any) => (
          <button key={o.value} className={`choice ${sel === o.value ? 'on' : ''}`} onClick={() => setSel(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      <ErrorText error={error} />
      <button className="btn big" disabled={!sel || busy} onClick={() => sel && onSubmit(sel)}>
        Lock in
      </button>
    </div>
  );
}

function Board({ v, send, busy, error }: { v: any; send: (t: string, d?: unknown) => Promise<boolean>; busy: boolean; error: string | null }) {
  const [sel, setSel] = useState<string | null>(null);
  if (v.locked) return <Waiting text="Locked in!" sub="Waiting for the rest of the room…" />;
  const assigned: Record<string, string> = v.assigned ?? {};
  const label = (key: string) => v.options.find((o: any) => o.value === key)?.label;
  const used = new Set(Object.values(assigned));
  const theirs = (v.drawings as any[]).filter((d) => !d.mine);
  const current = sel ?? theirs.find((d) => !assigned[d.label])?.label ?? null;
  return (
    <div className="phone-task">
      <p className="phone-label">Tap a drawing, then tap its prompt.</p>
      <div className="bd-board-phone">
        {(v.drawings as any[]).map((d) => (
          <button
            key={d.label}
            className={`bd-board-tile ${current === d.label ? 'on' : ''} ${assigned[d.label] ? 'set' : ''}`}
            disabled={d.mine}
            onClick={() => setSel(d.label)}
          >
            <span className="bd-letter">{d.label}</span>
            <DrawingView id={d.pad} />
            <small>{d.mine ? 'yours' : assigned[d.label] ? label(assigned[d.label]) : '?'}</small>
          </button>
        ))}
      </div>
      {current && (
        <div className="pf-choices">
          {v.options.map((o: any) => (
            <button
              key={o.value}
              className={`choice ${assigned[current] === o.value ? 'on' : ''} ${used.has(o.value) && assigned[current] !== o.value ? 'dim' : ''}`}
              disabled={busy}
              onClick={async () => {
                const off = assigned[current] === o.value;
                if (await send('match', { label: current, key: off ? null : o.value })) {
                  if (!off) setSel(theirs.find((d) => d.label !== current && !assigned[d.label])?.label ?? current);
                }
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      <ErrorText error={error} />
      <button className="btn big" disabled={busy} onClick={() => send('lock')}>
        Lock in ({Object.keys(assigned).length}/{theirs.length})
      </button>
    </div>
  );
}
